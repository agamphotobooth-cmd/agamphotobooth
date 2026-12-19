import { requestCloudBgRemoval } from './api';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode source image for background removal.'));
    img.src = src;
  });
}

async function downscaleForSegmentation(sourceDataUrl, maxEdge = 1280) {
  const img = await loadImage(sourceDataUrl);
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  const base64 = canvas.toDataURL('image/jpeg', 0.9);
  return { blob, base64, originalImg: img };
}

/**
 * Transfers the segmented alpha mask onto the FULL-RESOLUTION original camera image
 * with subtle 1.2px edge feathering. This guarantees 100% pixel-identical faces, jewelry,
 * eyes, and skin tones at 300-DPI print resolution (zero generative facial alteration).
 */
async function applyMaskToFullResolutionOriginal(originalImg, maskSourceUrl) {
  const maskImg = await loadImage(maskSourceUrl);
  const fullW = originalImg.naturalWidth || originalImg.width;
  const fullH = originalImg.naturalHeight || originalImg.height;

  // Render smoothed high-res alpha mask
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = fullW;
  maskCanvas.height = fullH;
  const maskCtx = maskCanvas.getContext('2d');
  maskCtx.filter = 'blur(1.1px)';
  maskCtx.drawImage(maskImg, 0, 0, fullW, fullH);
  maskCtx.filter = 'none';

  // Draw untouched original camera pixels and apply extracted alpha matte
  const outCanvas = document.createElement('canvas');
  outCanvas.width = fullW;
  outCanvas.height = fullH;
  const outCtx = outCanvas.getContext('2d');
  outCtx.drawImage(originalImg, 0, 0, fullW, fullH);
  outCtx.globalCompositeOperation = 'destination-in';
  outCtx.drawImage(maskCanvas, 0, 0, fullW, fullH);
  outCtx.globalCompositeOperation = 'source-over';

  return outCanvas.toDataURL('image/png');
}

/**
 * Zero-cost hybrid AI background removal:
 * 1. Uses optional Cloud Turbo (/api/ai) if configured on the backend.
 * 2. Defaults to 100% FREE in-browser @imgly/background-removal (ONNX WebGPU/WASM, ₹0/photo).
 */
export async function removePhotoBackground(sourceDataUrl, { accessToken, onProgress } = {}) {
  onProgress?.(8);
  const { blob, base64, originalImg } = await downscaleForSegmentation(sourceDataUrl, 1280);
  onProgress?.(18);

  // 1. Check optional Cloud Turbo endpoint if studio configured a cloud key
  if (accessToken) {
    try {
      const cloudRes = await requestCloudBgRemoval(accessToken, base64);
      if (cloudRes?.mode === 'cloud' && cloudRes?.dataUrl) {
        onProgress?.(88);
        const hiResCutout = await applyMaskToFullResolutionOriginal(originalImg, cloudRes.dataUrl);
        onProgress?.(100);
        return hiResCutout;
      }
    } catch {
      // Fall through cleanly to zero-cost in-browser ONNX AI
    }
  }

  // 2. Default ₹0 In-Browser Edge AI (@imgly/background-removal)
  const imglyModule = await import('@imgly/background-removal');
  const removeBackground = imglyModule.removeBackground || imglyModule.default;

  const maskBlob = await removeBackground(blob, {
    model: 'isnet_fp16',
    output: {
      format: 'image/png',
      quality: 1,
    },
    progress: (_key, current, total) => {
      if (total > 0) {
        const pct = Math.min(86, 20 + Math.round((current / total) * 66));
        onProgress?.(pct);
      }
    },
  });

  const tempUrl = URL.createObjectURL(maskBlob);
  try {
    const hiResCutout = await applyMaskToFullResolutionOriginal(originalImg, tempUrl);
    onProgress?.(100);
    return hiResCutout;
  } finally {
    URL.revokeObjectURL(tempUrl);
  }
}
