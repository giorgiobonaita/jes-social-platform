// Comprime e ridimensiona un'immagine lato client prima dell'upload.
// Le foto da smartphone sono spesso >2MB: qui vengono riportate a un lato massimo
// e riencodate in JPEG, riducendo drasticamente il peso mantenendo qualità visiva.
// È sicuro chiamarlo su qualsiasi file: se non è un'immagine (o è una GIF animata,
// o qualcosa va storto) ritorna il file originale invariato.

interface CompressOptions {
  maxDimension?: number; // lato lungo massimo in px
  quality?: number;      // 0..1 qualità JPEG
}

export async function compressImage(file: File, opts: CompressOptions = {}): Promise<File> {
  const { maxDimension = 1600, quality = 0.82 } = opts;

  if (typeof window === 'undefined' || typeof document === 'undefined') return file;
  if (!file.type.startsWith('image/')) return file;      // video/altro: non toccare
  if (file.type === 'image/gif') return file;            // GIF: preserva l'animazione

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) { bitmap.close?.(); return file; }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();

    const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;    // se non aiuta, tieni l'originale

    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return file;
  }
}
