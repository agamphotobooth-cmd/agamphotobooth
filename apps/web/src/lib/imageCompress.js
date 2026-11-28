const TARGET_MAX_BYTES = 2.6 * 1024 * 1024; // Keep safely below 3 MB server limit
const HARD_MAX_BYTES = 3 * 1024 * 1024;

/**
 * Compresses large JPEGs/PNGs/WebPs in-browser so uploads stay fast and <= 3 MB.
 */
export async function preparePhotoForUpload(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error(`${file.name} is not a supported image.`);
  }

  if (file.size <= TARGET_MAX_BYTES && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  const maxDim = 2400;
  let { width, height } = bitmap;

  if (width > maxDim || height > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  for (const quality of [0.88, 0.78, 0.68]) {
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality)
    );
    if (blob && blob.size <= HARD_MAX_BYTES) {
      return new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), {
        type: 'image/jpeg',
      });
    }
  }

  throw new Error(`${file.name} exceeds the 3 MB max limit even after compression.`);
}
