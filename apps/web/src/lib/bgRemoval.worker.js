import { AutoModel, AutoProcessor, RawImage, env } from '@huggingface/transformers';

// Fetch directly from Hugging Face CDN and cache in browser Cache Storage (never probe /models/* on Vercel)
env.allowLocalModels = false;
env.allowRemoteModels = true;

const MODEL_ID = 'briaai/RMBG-1.4';

let enginePromise = null;
let activeDevice = 'wasm';
let webgpuDisabled = false;

async function canUseWebGPU() {
  if (webgpuDisabled) return false;
  try {
    if (typeof navigator === 'undefined' || !navigator.gpu) return false;
    const adapter = await navigator.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

function buildProcessor() {
  return AutoProcessor.from_pretrained(MODEL_ID, {
    config: {
      do_normalize: true,
      do_pad: false,
      do_rescale: true,
      do_resize: true,
      image_mean: [0.5, 0.5, 0.5],
      feature_extractor_type: 'ImageFeatureExtractor',
      image_std: [1, 1, 1],
      resample: 2,
      rescale_factor: 0.00392156862745098,
      size: { width: 1024, height: 1024 },
    },
  });
}

function buildModel(device, onProgress) {
  return AutoModel.from_pretrained(MODEL_ID, {
    config: { model_type: 'custom' },
    dtype: device === 'webgpu' ? 'fp32' : 'q8',
    device,
    progress_callback: (info) => {
      if (onProgress && info?.status === 'progress' && Number.isFinite(info?.progress)) {
        onProgress({ pct: info.progress });
      }
    },
  });
}

function loadBriaEngine(onProgress, forceWasm = false) {
  if (enginePromise && !(forceWasm && activeDevice === 'webgpu')) return enginePromise;

  enginePromise = (async () => {
    const preferWebGpu = !forceWasm && (await canUseWebGPU());
    const processorPromise = buildProcessor();

    if (preferWebGpu) {
      try {
        const [model, processor] = await Promise.all([
          buildModel('webgpu', onProgress),
          processorPromise,
        ]);
        activeDevice = 'webgpu';
        return { model, processor, device: 'webgpu' };
      } catch {
        // Fall back transparently to reliable WASM q8 engine
        webgpuDisabled = true;
      }
    }

    const [model, processor] = await Promise.all([
      buildModel('wasm', onProgress),
      processorPromise,
    ]);
    activeDevice = 'wasm';
    return { model, processor, device: 'wasm' };
  })().catch((err) => {
    // Allow retry if initial network fetch was interrupted
    enginePromise = null;
    throw err;
  });

  return enginePromise;
}

self.onmessage = async (event) => {
  const { id, type, blob } = event.data || {};

  if (type === 'preload') {
    try {
      await loadBriaEngine();
      self.postMessage({ id, type: 'preload-done', ok: true });
    } catch (err) {
      self.postMessage({
        id,
        type: 'preload-done',
        ok: false,
        error: err?.message || 'RMBG-1.4 preload failed',
      });
    }
    return;
  }

  if (type === 'segment') {
    const runInference = async (forceWasm = false) => {
      const { model, processor, device } = await loadBriaEngine(({ pct }) => {
        self.postMessage({ id, type: 'progress', pct });
      }, forceWasm);

      const image = await RawImage.fromBlob(blob);
      const { pixel_values } = await processor(image);
      const outputs = await model({ input: pixel_values });

      const outTensor = outputs.output || Object.values(outputs)[0];
      if (!outTensor?.data) {
        throw new Error('RMBG-1.4 returned empty segmentation tensor.');
      }

      const dims = outTensor.dims || [1, 1, 1024, 1024];
      const maskH = dims[dims.length - 2] || 1024;
      const maskW = dims[dims.length - 1] || 1024;
      const pixelCount = maskW * maskH;
      const raw = outTensor.data;

      // Official BRIA min-max matte normalization across [0..1]
      let minVal = Infinity;
      let maxVal = -Infinity;
      for (let i = 0; i < pixelCount; i += 1) {
        const v = raw[i];
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
      const range = maxVal - minVal;

      return { raw, minVal, maxVal, range, maskW, maskH, pixelCount, device };
    };

    try {
      let result;
      try {
        result = await runInference(false);
        // Guard against WebGPU returning a flat/empty mask on certain drivers
        if (result.device === 'webgpu' && result.range < 1e-5) {
          webgpuDisabled = true;
          enginePromise = null;
          result = await runInference(true);
        }
      } catch (firstErr) {
        if (activeDevice === 'webgpu' && !webgpuDisabled) {
          webgpuDisabled = true;
          enginePromise = null;
          result = await runInference(true);
        } else {
          throw firstErr;
        }
      }

      const { raw, minVal, range, maskW, maskH, pixelCount } = result;

      const rgba = new Uint8ClampedArray(pixelCount * 4);
      if (range < 1e-5) {
        for (let i = 0; i < pixelCount; i += 1) {
          const o = i * 4;
          rgba[o] = 255;
          rgba[o + 1] = 255;
          rgba[o + 2] = 255;
          rgba[o + 3] = 255;
        }
      } else {
        // Portrait-tuned alpha curve:
        // <= 0.11 -> 0   (strips faint background chair/wall residue)
        // >= 0.58 -> 255 (100% solid opaque faces, clothing & arms)
        // 0.11..0.58 -> smooth Hermite feathering for natural hair strands & saree edges
        const LOW = 0.11;
        const HIGH = 0.58;
        const SPAN = HIGH - LOW;

        for (let i = 0; i < pixelCount; i += 1) {
          const norm = (raw[i] - minVal) / range;
          let alpha = 0;
          if (norm >= HIGH) {
            alpha = 255;
          } else if (norm > LOW) {
            const t = (norm - LOW) / SPAN;
            alpha = Math.round(t * t * (3 - 2 * t) * 255);
          }
          const o = i * 4;
          rgba[o] = 255;
          rgba[o + 1] = 255;
          rgba[o + 2] = 255;
          rgba[o + 3] = alpha;
        }
      }

      self.postMessage(
        {
          id,
          type: 'result',
          ok: true,
          maskBuffer: rgba.buffer,
          maskW,
          maskH,
        },
        [rgba.buffer]
      );
    } catch (err) {
      self.postMessage({
        id,
        type: 'result',
        ok: false,
        error: err?.message || 'BRIA RMBG-1.4 background removal failed.',
      });
    }
  }
};
