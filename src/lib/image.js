// Shrinks a photo in the browser before upload: longest side 900px, JPEG. Phone photos are 3 to 8 MB; this makes them ~100 KB.
export async function compressImage(file, max = 900, quality = 0.82) {
  if (!file || !/^image\//.test(file.type)) throw new Error('Choose a photo (JPG or PNG).');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('Could not read that photo.');
  if (blob.size > 1000000) throw new Error('That photo is too large even after shrinking. Try another one.');
  return blob;
}
