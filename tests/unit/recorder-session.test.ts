import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRecorder } from '../../src/platform/recorder';

/** A getUserMedia that resolves when told to, like a permission prompt the learner answers later. */
function stubMic() {
  const stop = vi.fn();
  let answer!: () => void;
  const getUserMedia = vi.fn(
    () =>
      new Promise<MediaStream>((resolve) => {
        answer = () => resolve({ getTracks: () => [{ stop }] } as unknown as MediaStream);
      }),
  );
  vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia } });
  vi.stubGlobal('MediaRecorder', class {});
  return { stop, answer: () => answer(), getUserMedia };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('recorder session (open / close)', () => {
  it('drops the stream when close() comes while the mic was still opening', async () => {
    const mic = stubMic();
    const rec = createRecorder();
    const opening = rec.open();
    rec.close(); // the learner left during the permission prompt
    mic.answer();
    await opening;
    expect(mic.stop).toHaveBeenCalledTimes(1);
  });

  it('keeps the stream until close() otherwise', async () => {
    const mic = stubMic();
    const rec = createRecorder();
    const opening = rec.open();
    mic.answer();
    await opening;
    expect(mic.stop).not.toHaveBeenCalled();
    rec.close();
    expect(mic.stop).toHaveBeenCalledTimes(1);
  });
});
