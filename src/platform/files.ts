import { bytesToBase64 } from '../domain/base64';
import { isMobile, runtime } from './runtime';

/** How `shareTextFile` will hand the file over here (Réglages help text). */
export function fileExportMode(): 'share' | 'download' {
  if (runtime() === 'apk') return 'share';
  return isMobile() && typeof navigator.canShare === 'function' && typeof File === 'function'
    ? 'share'
    : 'download';
}

function canShareFile(file: File): boolean {
  try {
    return isMobile() && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/**
 * Hand a text file to the user (PWA_PLAN.md §7).
 * - APK: written to the app's cache dir with @capacitor/filesystem, then opened in the share
 *   sheet with @capacitor/share (Drive, Files, email…).
 * - Phone browser / installed web app: Web Share with a File (iOS "Enregistrer dans Fichiers").
 * - Otherwise (desktop, no Web Share): a regular download.
 * Returns false if the user dismissed the share sheet.
 */
export async function shareTextFile(
  fileName: string,
  content: string,
  mime = 'application/json',
): Promise<boolean> {
  if (runtime() === 'apk') {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ]);
    const { uri } = await Filesystem.writeFile({
      path: fileName,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    try {
      await Share.share({ title: fileName, dialogTitle: 'Enregistrer la sauvegarde', files: [uri] });
      return true;
    } catch (e) {
      // Closing the share sheet rejects with "Share canceled".
      if (e instanceof Error && /cancel/i.test(e.message)) return false;
      throw e;
    }
  }
  const file = typeof File === 'function' ? new File([content], fileName, { type: mime }) : null;
  if (file && canShareFile(file)) {
    try {
      await navigator.share({ files: [file], title: fileName });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
      // NotAllowedError (the tap's user activation expired during the export) and the like:
      // fall back to a download.
    }
  }
  download(fileName, content, mime);
  return true;
}

/**
 * Hand several binary files over at once, like `shareTextFile` (dev alphabet studio). Falls back
 * to one download per file where the share sheet can't take them.
 */
export async function shareBinaryFiles(
  files: readonly { name: string; data: ArrayBuffer; mime: string }[],
): Promise<boolean> {
  if (runtime() === 'apk') {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ]);
    const uris = await Promise.all(
      files.map(async (f) => {
        const { uri } = await Filesystem.writeFile({
          path: f.name,
          data: bytesToBase64(f.data),
          directory: Directory.Cache,
        });
        return uri;
      }),
    );
    try {
      await Share.share({ title: 'Fichiers audio', dialogTitle: 'Envoyer les fichiers', files: uris });
      return true;
    } catch (e) {
      if (e instanceof Error && /cancel/i.test(e.message)) return false;
      throw e;
    }
  }
  const asFiles = files.map((f) => new File([f.data], f.name, { type: f.mime }));
  let shareable = false;
  try {
    shareable = isMobile() && typeof navigator.canShare === 'function' && navigator.canShare({ files: asFiles });
  } catch {
    /* not shareable */
  }
  if (shareable) {
    try {
      await navigator.share({ files: asFiles });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
    }
  }
  for (const f of files) {
    download(f.name, f.data, f.mime);
    await new Promise((r) => setTimeout(r, 300));
  }
  return true;
}

function download(fileName: string, content: string | ArrayBuffer, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Read a file picked with <input type="file"> (the Android file picker inside the WebView). */
export function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error('Lecture impossible'));
    r.readAsText(file);
  });
}
