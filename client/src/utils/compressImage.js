/**
 * Automatically resizes and compresses large image files in the browser
 * before uploading so files over 5MB never fail to upload.
 */
export async function compressImageFile(file, options = {}) {
  const {
    maxWidth = 1600,
    maxHeight = 1600,
    targetMaxBytes = 2 * 1024 * 1024, // 2MB target for fast uploads
    initialQuality = 0.82,
  } = options;

  // Skip non-image files or animated GIFs
  if (!file || !file.type.startsWith('image/') || file.type === 'image/gif') {
    return file;
  }

  // Already small enough (< 1MB) — let server-side sharp handle final WebP optimization
  if (file.size <= 1024 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = async () => {
      URL.revokeObjectURL(objectUrl);

      let { width, height } = img;
      const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      const outputType = 'image/webp';
      const toBlob = (q) =>
        new Promise((res) => canvas.toBlob((blob) => res(blob), outputType, q));

      let quality = initialQuality;
      let blob = await toBlob(quality);

      // Step down quality if still above targetMaxBytes
      while (blob && blob.size > targetMaxBytes && quality > 0.3) {
        quality -= 0.15;
        blob = await toBlob(quality);
      }

      if (!blob) {
        resolve(file);
        return;
      }

      const baseName = file.name.replace(/\.[^.]+$/, '');
      const compressedFile = new File([blob], `${baseName}.webp`, {
        type: blob.type || outputType,
        lastModified: Date.now(),
      });

      // Only use compressed version if it's actually smaller
      resolve(compressedFile.size < file.size ? compressedFile : file);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}
