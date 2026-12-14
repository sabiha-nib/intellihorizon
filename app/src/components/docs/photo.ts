// Uniform team photos: the browser centre-crops any picture to a square and scales it to 256×256 before upload,
// so every member gets the same frame, aspect ratio and file size whatever was uploaded.
export const PHOTO_SIZE = 256;

export function cropSquare(w: number, h: number): { sx: number; sy: number; side: number } {
  const side = Math.min(w, h);
  return { sx: Math.round((w - side) / 2), sy: Math.round((h - side) / 2), side };
}

export async function resizePhoto(file: File): Promise<string> {
  if (!/^image\//.test(file.type)) throw new Error("not_image");
  if (file.size > 15 * 1024 * 1024) throw new Error("too_large");
  const bmp = await createImageBitmap(file);
  const { sx, sy, side } = cropSquare(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, sx, sy, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  bmp.close();
  const webp = canvas.toDataURL("image/webp", 0.85);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.85);
}
