export interface ResizedImageResult {
  base64Data: string;
  mimeType: 'image/jpeg';
  previewUrl: string;
  width: number;
  height: number;
}

/**
 * Resizes a captured worksheet photo so its longest side is at most maxDimension (default 1600px)
 * and compresses it as JPEG for fast multimodal Gemini ingestion.
 */
export async function resizeImageForGemini(
  file: File,
  maxDimension = 1600,
  quality = 0.85,
): Promise<ResizedImageResult> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  }).catch(async () => {
    // Fallback for browsers that ignore imageOrientation option
    return createImageBitmap(file);
  });

  try {
    const srcW = bitmap.width;
    const srcH = bitmap.height;
    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('이미지 리사이징 캔버스를 초기화할 수 없습니다.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const commaIdx = dataUrl.indexOf(',');
    const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

    return {
      base64Data,
      mimeType: 'image/jpeg',
      previewUrl: dataUrl,
      width,
      height,
    };
  } finally {
    bitmap.close();
  }
}

export async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}
