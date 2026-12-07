// lib/dashboard/menu/sniffImageType.ts
//
// Browser-side: what an image file really is, read from its first bytes.
//
// The browser's File.type comes from the file name, not the contents. A
// picture saved from a website is often a WebP or JPEG with a ".png" name;
// the server reads the real bytes and used to reject that pair as "File type
// mismatch". Re-labelling the file with its real type before upload means
// the storage content type and the server check agree.

export type SniffedImageType = 'image/jpeg' | 'image/png' | 'image/webp';

export async function sniffImageType(file: Blob): Promise<SniffedImageType | null> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (head.length < 12) return null;
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'image/jpeg';
  if (
    head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47 &&
    head[4] === 0x0d && head[5] === 0x0a && head[6] === 0x1a && head[7] === 0x0a
  ) {
    return 'image/png';
  }
  const ascii = (from: number, to: number) => String.fromCharCode(...head.slice(from, to));
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** The same file, labelled with its real image type (or null if it isn't JPEG/PNG/WebP). */
export async function withRealImageType(file: File): Promise<File | null> {
  const real = await sniffImageType(file);
  if (!real) return null;
  if (real === file.type) return file;
  return new File([file], file.name, { type: real, lastModified: file.lastModified });
}
