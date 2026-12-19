import { preload, removeBackground } from '@imgly/background-removal';

function getWorkerConfig(onProgress) {
  return {
    model: 'isnet_quint8',
    device: 'cpu',
    proxyToWorker: false, // Already running inside our dedicated Web Worker!
    output: {
      format: 'image/png',
      quality: 1,
    },
    ...(onProgress
      ? {
          progress: (key, current, total) => {
            onProgress({ key, current, total });
          },
        }
      : {}),
  };
}

self.onmessage = async (event) => {
  const { id, type, blob } = event.data || {};

  if (type === 'preload') {
    try {
      await preload(getWorkerConfig());
      self.postMessage({ id, type: 'preload-done', ok: true });
    } catch (err) {
      self.postMessage({ id, type: 'preload-done', ok: false, error: err?.message || 'Preload failed' });
    }
    return;
  }

  if (type === 'segment') {
    try {
      const maskBlob = await removeBackground(
        blob,
        getWorkerConfig(({ key, current, total }) => {
          self.postMessage({ id, type: 'progress', key, current, total });
        })
      );
      self.postMessage({ id, type: 'result', ok: true, maskBlob });
    } catch (err) {
      self.postMessage({
        id,
        type: 'result',
        ok: false,
        error: err?.message || 'Worker background removal failed.',
      });
    }
  }
};
