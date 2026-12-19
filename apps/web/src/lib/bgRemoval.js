import { requestCloudBgRemoval } from './api';

let workerInstance = null;
let jobCounter = 0;
const pendingJobs = new Map();

function canUseDedicatedWorker() {
  return typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined';
}

function getOrCreateWorker() {
  if (workerInstance) return workerInstance;
  const worker = new Worker(new URL('./bgRemoval.worker.js', import.meta.url), {
    type: 'module',
  });

  worker.onmessage = (event) => {
    const { id, type, ok, maskBlob, error, current, total } = event.data || {};
    const entry = pendingJobs.get(id);
    if (!entry) return;

    if (type === 'progress') {
      if (total > 0 && entry.onProgress) {
        entry.onProgress(Math.min(82, 16 + Math.round((current / total) * 66)));
      }
      return;
    }

    if (type === 'preload-done' || type === 'result') {
      pendingJobs.delete(id);
      if (ok) entry.resolve(maskBlob);
      else entry.reject(new Error(error || 'Background worker failed.'));
    }
  };

  worker.onerror = (err) => {
    for (const [, entry] of pendingJobs.entries()) {
      entry.reject(new Error(err?.message || 'Background worker crashed.'));
    }
    pendingJobs.clear();
    workerInstance = null;
  };

  workerInstance = worker;
  return worker;
}

function runWorkerRequest(type, payload = {}, onProgress) {
  return new Promise((resolve, reject) => {
    const worker = getOrCreateWorker();
    const id = `job-${++jobCounter}`;
    pendingJobs.set(id, { resolve, reject, onProgress });
    worker.postMessage({ id, type, ...payload });
  });
}

let preloadStarted = false;

/**
 * Warms up the dedicated background worker & caches the quantized ONNX model on Step 1
 * with zero main-thread CPU impact.
 */
export function preloadBgRemovalEngine() {
  if (preloadStarted) return;
  preloadStarted = true;
  if (canUseDedicatedWorker()) {
    runWorkerRequest('preload').catch(() => {});
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode source image for background removal.'));
    img.src = src;
  });
}

async function prepareForSegmentation(sourceDataUrl, maxEdge = 1024) {
  const img = await loadImage(sourceDataUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.filter = 'brightness(1.08) contrast(1.06)';
  ctx.drawImage(img, 0, 0, w, h);
  ctx.filter = 'none';

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  return { blob, canvas, originalImg: img };
}

/**
 * Boosts soft foreground alpha probabilities to 100% solid opacity so arms, dark shirts,
 * and sarees never become see-through, with an empty-mask safety net.
 */
function solidifyAlphaMatte(maskImg) {
  const mw = maskImg.naturalWidth || maskImg.width;
  const mh = maskImg.naturalHeight || maskImg.height;
  const c = document.createElement('canvas');
  c.width = mw;
  c.height = mh;
  const ctx = c.getContext('2d');
  ctx.drawImage(maskImg, 0, 0, mw, mh);

  const imgData = ctx.getImageData(0, 0, mw, mh);
  const d = imgData.data;

  let maxAlpha = 0;
  for (let i = 3; i < d.length; i += 4) {
    if (d[i] > maxAlpha) maxAlpha = d[i];
  }

  if (maxAlpha < 10) {
    for (let i = 3; i < d.length; i += 4) {
      d[i] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return c;
  }

  const LOW = 18;
  const HIGH = 68;
  const SPAN = HIGH - LOW;
  const normFactor = 255 / maxAlpha;

  let opaquePixels = 0;
  for (let i = 3; i < d.length; i += 4) {
    const a = Math.min(255, d[i] * normFactor);
    if (a <= LOW) {
      d[i] = 0;
    } else if (a >= HIGH) {
      d[i] = 255;
      opaquePixels += 1;
    } else {
      const t = (a - LOW) / SPAN;
      const smooth = t * t * (3 - 2 * t);
      d[i] = Math.round(smooth * 255);
      if (d[i] > 128) opaquePixels += 1;
    }
  }

  const totalPixels = mw * mh;
  if (opaquePixels < totalPixels * 0.008) {
    for (let i = 3; i < d.length; i += 4) {
      d[i] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c;
}

async function applyMaskToFullResolutionOriginal(originalImg, maskSourceUrl) {
  const maskImg = await loadImage(maskSourceUrl);
  const solidifiedMask = solidifyAlphaMatte(maskImg);

  const fullW = originalImg.naturalWidth || originalImg.width;
  const fullH = originalImg.naturalHeight || originalImg.height;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = fullW;
  maskCanvas.height = fullH;
  const maskCtx = maskCanvas.getContext('2d');
  maskCtx.imageSmoothingEnabled = true;
  maskCtx.imageSmoothingQuality = 'high';
  maskCtx.filter = 'blur(0.9px)';
  maskCtx.drawImage(solidifiedMask, 0, 0, fullW, fullH);
  maskCtx.filter = 'none';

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

export async function removePhotoBackground(
  sourceDataUrl,
  { accessToken, cloudBgEnabled = false, onProgress } = {}
) {
  onProgress?.(6);
  const { blob, canvas, originalImg } = await prepareForSegmentation(sourceDataUrl, 1024);
  onProgress?.(14);

  if (cloudBgEnabled && accessToken) {
    try {
      const base64 = canvas.toDataURL('image/jpeg', 0.9);
      const cloudRes = await requestCloudBgRemoval(accessToken, base64);
      if (cloudRes?.mode === 'cloud' && cloudRes?.dataUrl) {
        onProgress?.(88);
        const hiResCutout = await applyMaskToFullResolutionOriginal(originalImg, cloudRes.dataUrl);
        onProgress?.(100);
        return hiResCutout;
      }
    } catch {
      // Fall through cleanly to dedicated Worker AI
    }
  }

  let maskBlob;
  if (canUseDedicatedWorker()) {
    try {
      maskBlob = await runWorkerRequest('segment', { blob }, onProgress);
    } catch {
      // Fallback to main-thread import only if Worker fails
      const imglyModule = await import('@imgly/background-removal');
      const removeBackground = imglyModule.removeBackground || imglyModule.default;
      maskBlob = await removeBackground(blob, {
        model: 'isnet_quint8',
        device: 'cpu',
        output: { format: 'image/png', quality: 1 },
      });
    }
  } else {
    const imglyModule = await import('@imgly/background-removal');
    const removeBackground = imglyModule.removeBackground || imglyModule.default;
    maskBlob = await removeBackground(blob, {
      model: 'isnet_quint8',
      device: 'cpu',
      output: { format: 'image/png', quality: 1 },
    });
  }

  onProgress?.(90);
  const tempUrl = URL.createObjectURL(maskBlob);
  try {
    const hiResCutout = await applyMaskToFullResolutionOriginal(originalImg, tempUrl);
    onProgress?.(100);
    return hiResCutout;
  } finally {
    URL.revokeObjectURL(tempUrl);
  }
}
