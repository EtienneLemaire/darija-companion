"""Build src/assets/voice/voice.onnx, the speech model of « Écoute et répète ». See README.md.

    python scripts/voice-model/train.py <mswc_dir> <noise_dir> <out.onnx>

mswc_dir: *.wav of the Multilingual Spoken Words Corpus, Arabic, train split (`<word>_common_voice_ar_<clip>.wav`)
noise_dir: *.wav of background noises (Arabic Speech Commands Dataset, `background_noise/`)
"""
import collections, glob, os, random, re, sys
import librosa, numpy as np, scipy.linalg, soundfile as sf, torch
from numba import njit
from scipy.signal import butter, sosfilt
from transformers import WhisperFeatureExtractor, WhisperModel

MODEL, LAYERS, DIM, RATE, PAD, MAX_S = 'openai/whisper-tiny', 3, 64, 16000, 3200, 16
WORDS, PER_WORD, PAIRS = 450, 6, 2500


class Encoder(torch.nn.Module):
    """Mono 16 kHz wave (1, N) → Whisper layers 2 and 3 side by side, times `project`: one vector per 20 ms."""

    def __init__(self, project=None):
        super().__init__()
        enc = WhisperModel.from_pretrained(MODEL, attn_implementation='eager').encoder
        n = 400
        angle = 2 * np.pi / n * np.arange(201)[:, None] * np.arange(n)[None]
        window = np.hanning(n + 1)[:-1]
        dft = np.r_[np.cos(angle) * window, np.sin(angle) * window]
        self.register_buffer('dft', torch.tensor(dft, dtype=torch.float32)[:, None])
        mel = np.asarray(WhisperFeatureExtractor.from_pretrained(MODEL).mel_filters).T
        self.register_buffer('mel', torch.tensor(mel, dtype=torch.float32))
        self.conv1, self.conv2, self.layers = enc.conv1, enc.conv2, torch.nn.ModuleList(enc.layers[:LAYERS])
        self.register_buffer('pos', enc.embed_positions.weight[: MAX_S * 50].detach().clone())
        self.register_buffer('project', None if project is None else torch.tensor(project, dtype=torch.float32))

    def forward(self, wave):
        x = torch.nn.functional.pad(wave[:, None], (200, 200), mode='reflect')
        f = torch.nn.functional.conv1d(x, self.dft, stride=160)[:, :, :-1]
        m = torch.clamp(torch.matmul(self.mel, f[:, :201] ** 2 + f[:, 201:] ** 2), min=1e-10).log() * 0.4342944819
        m = (torch.maximum(m, m.max() - 8) + 4) / 4
        gelu = torch.nn.functional.gelu
        h = gelu(self.conv2(gelu(self.conv1(m)))).transpose(1, 2)
        h = h + self.pos[: h.shape[1]]
        out = []
        for layer in self.layers:
            r = layer(h, None)
            h = r[0] if isinstance(r, tuple) else r
            out.append(h)
        h = torch.cat(out[1:], 2)
        return h if self.project is None else h @ self.project


def read(path):
    x, rate = sf.read(path, dtype='float32', always_2d=True)
    x = x.mean(1)
    return x if rate == RATE else librosa.resample(x, orig_sr=rate, target_sr=RATE)


def degrade(x, noises, rng, phone=butter(4, [250, 3600], 'band', fs=RATE, output='sos')):
    """What must not matter: speed, a phone's bandwidth, background noise."""
    if rng.rand() < 0.6:
        x = librosa.effects.time_stretch(x, rate=float(rng.uniform(0.65, 1.4)))
    if rng.rand() < 0.3:
        x = sosfilt(phone, x).astype('f4')
    if rng.rand() < 0.7:
        n = noises[rng.randint(len(noises))]
        n = np.resize(n[rng.randint(max(1, len(n) - len(x))) :], len(x))
        x = x + n * np.sqrt((x**2).mean() / ((n**2).mean() + 1e-12) / 10 ** (rng.uniform(5, 25) / 10))
    return x


@njit(cache=True)
def path(d):
    n, m = d.shape
    acc = np.full((n + 1, m + 1), np.inf)
    acc[0, 0] = 0
    step = np.zeros((n, m), np.uint8)
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            a, b, c = acc[i - 1, j - 1], acc[i - 1, j], acc[i, j - 1]
            best = min(a, b, c)
            step[i - 1, j - 1] = 0 if best == a else 1 if best == b else 2
            acc[i, j] = best + d[i - 1, j - 1]
    out, i, j = [(n - 1, m - 1)], n - 1, m - 1
    while i or j:
        s = step[i, j]
        i, j = i - (s != 2), j - (s != 1)
        out.append((i, j))
    return np.array(out)


def learn_projection(features, words):
    """LDA without phonetic labels: align different people saying the same word; the directions in which
    aligned frames differ (voice, mic, noise, speed) are shrunk, those that tell sounds apart are kept."""
    feats = [f - f.mean(0) for f in features]
    by_word = collections.defaultdict(list)
    for i, w in enumerate(words):
        by_word[w].append(i)
    pairs = [(a, b) for v in by_word.values() for k, a in enumerate(v) for b in v[k + 1 :]]
    random.Random(0).shuffle(pairs)
    total = np.cov(np.concatenate([f[::2] for f in feats]).T)
    w, v = np.linalg.eigh(total)
    project = v[:, -DIM:] / np.sqrt(w[-DIM:] + 1e-3 * w[-1])
    for _ in range(2):
        unit = [(lambda z: z / np.linalg.norm(z, axis=1, keepdims=True))(f @ project) for f in feats]
        diffs = []
        for a, b in pairs[:PAIRS]:
            p = path((1 - unit[a] @ unit[b].T).astype('f8'))
            diffs.append(feats[a][p[:, 0]] - feats[b][p[:, 1]])
        diffs = np.concatenate(diffs)
        within = diffs.T @ diffs / len(diffs) / 2
        within = 0.9 * within + 0.1 * np.trace(within) / len(within) * np.eye(len(within))
        e, v = scipy.linalg.eigh(total, within)
        e, v = e[::-1][:DIM], v[:, ::-1][:, :DIM]
        project = v * np.sqrt(np.maximum(0, 1 - 1 / np.maximum(1.0001, e)))
    return project


def main(mswc, noise_dir, out):
    rng, pick = np.random.RandomState(0), random.Random(5)
    clips = collections.defaultdict(list)
    for f in sorted(glob.glob(f'{mswc}/**/*.wav', recursive=True)):
        m = re.match(r'(.+)_common_voice_ar_(\d+)\.wav', os.path.basename(f))
        if m:
            clips[m[1]].append(f)
    chosen = [w for w in clips if len(clips[w]) >= 4 and len(w) >= 3]
    pick.shuffle(chosen)
    files = [(w, f) for w in chosen[:WORDS] for f in pick.sample(clips[w], min(PER_WORD, len(clips[w])))]
    noises = [read(f)[: RATE * 20] for f in sorted(glob.glob(f'{noise_dir}/*.wav'))[::2]]  # the others: tests

    encoder, features, words = Encoder().eval(), [], []
    for altered in (False, True):
        for w, f in files:
            x = read(f)
            x = degrade(x, noises, rng) if altered else x
            x = np.pad(x * (0.891 / np.abs(x).max()), PAD).astype('f4')
            with torch.no_grad():
                features.append(encoder(torch.tensor(x)[None])[0, 10:-10].numpy())
            words.append(w)

    from onnxruntime.quantization import QuantType, quantize_dynamic

    full = out + '.full'
    torch.onnx.export(
        Encoder(learn_projection(features, words)).eval(), (torch.randn(1, 32000),), full,
        input_names=['wave'], output_names=['feat'],
        dynamic_axes={'wave': {1: 'n'}, 'feat': {1: 't'}}, opset_version=17, dynamo=False,
    )
    quantize_dynamic(full, out, weight_type=QuantType.QInt8, op_types_to_quantize=['MatMul'], per_channel=True)
    os.remove(full)
    print(out, os.path.getsize(out) // 1000, 'kB')


if __name__ == '__main__':
    main(*sys.argv[1:])
