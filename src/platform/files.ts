import { isNative } from './native';

/**
 * Hand a text file to the user.
 * - Android: written to the app's cache dir with @capacitor/filesystem, then opened in the share
 *   sheet with @capacitor/share (Drive, Files, email…).
 * - Browser (dev): a regular download.
 * Returns false if the user dismissed the share sheet.
 */
export async function shareTextFile(
  fileName: string,
  content: string,
  mime = 'application/json',
): Promise<boolean> {
  if (isNative()) {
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
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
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
