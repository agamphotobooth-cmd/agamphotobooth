import { requestCloudBgRemoval } from './api';

let workerInstance = null;
let jobCounter = 0;
const pendingJobs = new Map();

// In-memory LRU cache of processed cutout object URLs (zero quality loss, instant reopen)
const MAX_CACHE_ENTRIES = 15;
const cutoutCache = new Map();

export function getCachedCutout(cacheKey) {
  if (!cacheKey || !cutoutCache.has(cacheKey)) return null;
  const url = cutoutCache.get(cacheKey);
  // Refresh LRU position
  cutoutCache.delete(cacheKey);
  cutoutCache.set(cacheKey, url);
  return url;
}

function setCachedCutout(cacheKey, url) {
  if (!cacheKey || !url) return;
  if (cutoutCache.has(cacheKey)) {
    cutoutCache.delete(cacheKey);
  }
  cutoutCache.set(cacheKey, url);
  if (cutoutCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = cutoutCache.keys().next().value;
    const oldestUrl = cutoutCache.get(oldestKey);
    cutoutCache.delete(oldestKey);
    if (oldestUrl && oldestUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(oldestUrl);
      } catch {
        // Ignore revoke failure
      }
    }
  }
}

function getOrCreateWorker() {
  if (workerInstance) return workerInstance;
  const worker = new Worker(new URL('./bgRemoval.worker.js', import.meta.url), {
    type: 'module',
  });

  worker.onmessage = (event) => {
    const { id, type, ok, maskBuffer, maskW, maskH, error, pct } = event.data || {};
    const entry = pendingJobs.get(id);
    if (!entry) return;

    if (type === 'progress') {
      if (Number.isFinite(pct) && entry.onProgress) {
        entry.onProgress(Math.min(82, 14 + Math.round(pct * 0.68)));
      }
      return;
    }

    if (type === 'preload-done') {
      pendingJobs.delete(id);
      if (ok) entry.resolve(true);
      else entry.reject(new Error(error || 'Preload failed.'));
      return;
    }

    if (type === 'result') {
      pendingJobs.delete(id);
      if (ok) entry.resolve({ maskBuffer, maskW, maskH });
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
 * Warms up the BRIA RMBG-1.4 background worker & caches the quantized ONNX model on Step 1
 * with zero main-thread CPU impact.
 */
export function preloadBgRemovalEngine() {
  if (preloadStarted) return;
  preloadStarted = true;
  if (typeof Worker !== 'undefined') {
    runWorkerRequest('preload').catch(() => {
      preloadStarted = false;
    });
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

async function prepareForSegmentation(sourceDataUrl, maxEdge = 1280) {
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
  ctx.drawImage(img, 0, 0, w, h);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94));
  return { blob, canvas, originalImg: img };
}

/**
 * Removes tiny disconnected background clutter islands (e.g., distant wall lamp or chair corner
 * specks) while preserving 100% of Solo, Couple, or Group subjects.
 */
function cleanStrayIslandsOnMask(maskCanvas) {
  const mw = maskCanvas.width;
  const mh = maskCanvas.height;
  const gridW = 256;
  const gridH = 256;

  const small = document.createElement('canvas');
  small.width = gridW;
  small.height = gridH;
  const sCtx = small.getContext('2d');
  sCtx.drawImage(maskCanvas, 0, 0, gridW, gridH);
  const sData = sCtx.getImageData(0, 0, gridW, gridH);
  const alphaArr = sData.data;

  const labels = new Int32Array(gridW * gridH);
  const compAreas = [0];
  let nextLabel = 1;
  const queue = new Int32Array(gridW * gridH);

  for (let idx = 0; idx < gridW * gridH; idx += 1) {
    if (labels[idx] === 0 && alphaArr[idx * 4 + 3] > 32) {
      const lbl = nextLabel++;
      let head = 0;
      let tail = 0;
      queue[tail++] = idx;
      labels[idx] = lbl;
      let area = 0;

      while (head < tail) {
        const cur = queue[head++];
        area += 1;
        const cx = cur % gridW;
        const cy = (cur - cx) / gridW;

        if (cx > 0) {
          const n = cur - 1;
          if (labels[n] === 0 && alphaArr[n * 4 + 3] > 32) {
            labels[n] = lbl;
            queue[tail++] = n;
          }
        }
        if (cx < gridW - 1) {
          const n = cur + 1;
          if (labels[n] === 0 && alphaArr[n * 4 + 3] > 32) {
            labels[n] = lbl;
            queue[tail++] = n;
          }
        }
        if (cy > 0) {
          const n = cur - gridW;
          if (labels[n] === 0 && alphaArr[n * 4 + 3] > 32) {
            labels[n] = lbl;
            queue[tail++] = n;
          }
        }
        if (cy < gridH - 1) {
          const n = cur + gridW;
          if (labels[n] === 0 && alphaArr[n * 4 + 3] > 32) {
            labels[n] = lbl;
            queue[tail++] = n;
          }
        }
      }
      compAreas[lbl] = area;
    }
  }

  let maxArea = 0;
  for (let l = 1; l < compAreas.length; l += 1) {
    if (compAreas[l] > maxArea) maxArea = compAreas[l];
  }

  // Keep any component >= 3% of the primary person's size (keeps every person, raised hand, or prop,
  // while erasing tiny stray background dust blobs!)
  if (maxArea > 120 && compAreas.length > 2) {
    const minKeepArea = Math.max(24, Math.round(maxArea * 0.03));
    let removedAny = false;
    for (let idx = 0; idx < gridW * gridH; idx += 1) {
      const lbl = labels[idx];
      if (lbl > 0 && compAreas[lbl] < minKeepArea) {
        alphaArr[idx * 4 + 3] = 0;
        removedAny = true;
      } else if (lbl > 0) {
        alphaArr[idx * 4 + 3] = 255;
      }
    }

    if (removedAny) {
      sCtx.putImageData(sData, 0, 0);
      const keepGate = document.createElement('canvas');
      keepGate.width = mw;
      keepGate.height = mh;
      const kCtx = keepGate.getContext('2d');
      kCtx.filter = 'blur(4px)';
      kCtx.drawImage(small, 0, 0, mw, mh);
      kCtx.filter = 'none';

      const mCtx = maskCanvas.getContext('2d');
      mCtx.globalCompositeOperation = 'destination-in';
      mCtx.drawImage(keepGate, 0, 0, mw, mh);
      mCtx.globalCompositeOperation = 'source-over';
    }
  }
}

const MAX_CUTOUT_EDGE = 2400; // Exceeds 300-DPI 4×6 (1800px) & 6×8 (2400px) while avoiding huge DSLR PNG lag

function canvasToFastObjectUrl(canvas) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(URL.createObjectURL(blob));
      } else {
        resolve(canvas.toDataURL('image/png'));
      }
    }, 'image/png');
  });
}

async function applyRawMaskBufferToOriginal(originalImg, maskBuffer, maskW, maskH) {
  const rawMaskCanvas = document.createElement('canvas');
  rawMaskCanvas.width = maskW;
  rawMaskCanvas.height = maskH;
  const rawCtx = rawMaskCanvas.getContext('2d');
  const imgData = new ImageData(new Uint8ClampedArray(maskBuffer), maskW, maskH);
  rawCtx.putImageData(imgData, 0, 0);

  // Strip disconnected tiny background room specks
  cleanStrayIslandsOnMask(rawMaskCanvas);

  const srcW = originalImg.naturalWidth || originalImg.width;
  const srcH = originalImg.naturalHeight || originalImg.height;
  const scale = Math.min(1, MAX_CUTOUT_EDGE / Math.max(srcW, srcH));
  const fullW = Math.max(1, Math.round(srcW * scale));
  const fullH = Math.max(1, Math.round(srcH * scale));

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = fullW;
  maskCanvas.height = fullH;
  const maskCtx = maskCanvas.getContext('2d');
  maskCtx.imageSmoothingEnabled = true;
  maskCtx.imageSmoothingQuality = 'high';
  maskCtx.filter = 'blur(0.8px)';
  maskCtx.drawImage(rawMaskCanvas, 0, 0, fullW, fullH);
  maskCtx.filter = 'none';

  const outCanvas = document.createElement('canvas');
  outCanvas.width = fullW;
  outCanvas.height = fullH;
  const outCtx = outCanvas.getContext('2d');
  outCtx.drawImage(originalImg, 0, 0, fullW, fullH);
  outCtx.globalCompositeOperation = 'destination-in';
  outCtx.drawImage(maskCanvas, 0, 0, fullW, fullH);
  outCtx.globalCompositeOperation = 'source-over';

  return canvasToFastObjectUrl(outCanvas);
}

async function applyCloudMaskUrlToOriginal(originalImg, maskSourceUrl) {
  const maskImg = await loadImage(maskSourceUrl);
  const srcW = originalImg.naturalWidth || originalImg.width;
  const srcH = originalImg.naturalHeight || originalImg.height;
  const scale = Math.min(1, MAX_CUTOUT_EDGE / Math.max(srcW, srcH));
  const fullW = Math.max(1, Math.round(srcW * scale));
  const fullH = Math.max(1, Math.round(srcH * scale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = fullW;
  outCanvas.height = fullH;
  const outCtx = outCanvas.getContext('2d');
  outCtx.drawImage(originalImg, 0, 0, fullW, fullH);
  outCtx.globalCompositeOperation = 'destination-in';
  outCtx.drawImage(maskImg, 0, 0, fullW, fullH);
  outCtx.globalCompositeOperation = 'source-over';

  return canvasToFastObjectUrl(outCanvas);
}

export async function removePhotoBackground(
  sourceDataUrl,
  { accessToken, cloudBgEnabled = false, cacheKey, onProgress } = {}
) {
  const resolvedKey = cacheKey || sourceDataUrl;
  const cachedUrl = getCachedCutout(resolvedKey);
  if (cachedUrl) {
    onProgress?.(100);
    return cachedUrl;
  }

  onProgress?.(6);
  const { blob, canvas, originalImg } = await prepareForSegmentation(sourceDataUrl, 1280);
  onProgress?.(14);

  if (cloudBgEnabled && accessToken) {
    try {
      const base64 = canvas.toDataURL('image/jpeg', 0.92);
      const cloudRes = await requestCloudBgRemoval(accessToken, base64);
      if (cloudRes?.mode === 'cloud' && cloudRes?.dataUrl) {
        onProgress?.(90);
        const hiResCutout = await applyCloudMaskUrlToOriginal(originalImg, cloudRes.dataUrl);
        setCachedCutout(resolvedKey, hiResCutout);
        onProgress?.(100);
        return hiResCutout;
      }
    } catch {
      // Fall through cleanly to BRIA RMBG-1.4 Worker
    }
  }

  const { maskBuffer, maskW, maskH } = await runWorkerRequest('segment', { blob }, onProgress);
  onProgress?.(92);

  const hiResCutout = await applyRawMaskBufferToOriginal(originalImg, maskBuffer, maskW, maskH);
  setCachedCutout(resolvedKey, hiResCutout);
  onProgress?.(100);
  return hiResCutout;
}
