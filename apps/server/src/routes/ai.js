import crypto from 'node:crypto';
import express from 'express';

const ALLOWED_STYLES = new Set([
  'Royal Palace',
  'Floral Mandap',
  'Luxury Reception',
  'Outdoor Destination',
  'Neon Sangeet',
  'Classic Studio',
]);

export function buildBackdropPrompt(userPrompt, style = '') {
  const cleanUser = userPrompt.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 260);
  const styleClause = style && ALLOWED_STYLES.has(style) ? `${style} aesthetic, ` : '';
  return (
    `Empty luxury wedding & event photography backdrop: ${styleClause}${cleanUser}. ` +
    'Wide-angle architectural background with visible ground floor plane in foreground for guests to stand naturally, ' +
    'soft optical depth-of-field bokeh, cinematic warm lighting, rich photorealistic decor, ' +
    'strictly empty scene with NO people, NO humans, NO faces, NO silhouettes, NO text, NO watermarks.'
  );
}

async function fetchUrlAsDataUrl(url, timeoutMs = 22000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'image/jpeg,image/png,image/webp,image/*,*/*',
        'User-Agent': 'AGAM-Studio-Booth/1.0',
      },
    });
    if (!res.ok) {
      throw new Error(`Image provider returned HTTP ${res.status}`);
    }
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      throw new Error('Provider did not return an image.');
    }
    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    if (buf.length < 1024) {
      throw new Error('Generated backdrop image was empty.');
    }
    return `data:${contentType.split(';')[0]};base64,${buf.toString('base64')}`;
  } finally {
    clearTimeout(timer);
  }
}

async function generateWithGemini(fullPrompt, orientation, apiKey) {
  const aspectRatio = orientation === 'portrait' ? '3:4' : '4:3';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      instances: [{ prompt: fullPrompt }],
      parameters: {
        sampleCount: 1,
        aspectRatio,
        personGeneration: 'dont_allow',
      },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini Imagen failed (${res.status})`);
  }
  const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
  const mime = data?.predictions?.[0]?.mimeType || 'image/png';
  if (!b64) {
    throw new Error('Gemini Imagen returned no image bytes.');
  }
  return `data:${mime};base64,${b64}`;
}

async function generateWithFal(fullPrompt, orientation, falKey) {
  const imageSize = orientation === 'portrait' ? 'portrait_4_3' : 'landscape_4_3';
  const res = await fetch('https://fal.run/fal-ai/flux/schnell', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Key ${falKey}`,
    },
    body: JSON.stringify({
      prompt: fullPrompt,
      image_size: imageSize,
      num_inference_steps: 4,
      num_images: 1,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.detail || `Fal Flux failed (${res.status})`);
  }
  const imgUrl = data?.images?.[0]?.url;
  if (!imgUrl) {
    throw new Error('Fal Flux returned no image URL.');
  }
  return fetchUrlAsDataUrl(imgUrl);
}

async function generateWithFreePollinations(fullPrompt, orientation) {
  const width = orientation === 'portrait' ? 960 : 1280;
  const height = orientation === 'portrait' ? 1280 : 960;
  const seed = crypto.randomInt(1000, 999999);
  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(fullPrompt)}` +
    `?width=${width}&height=${height}&seed=${seed}&model=flux&nologo=true`;
  return fetchUrlAsDataUrl(url, 25000);
}

async function removeBgCloud(imageBase64) {
  const cleanB64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');

  if (process.env.REMOVE_BG_API_KEY) {
    const res = await fetch('https://api.remove.bg/v1.0/removebg', {
      method: 'POST',
      headers: {
        'X-Api-Key': process.env.REMOVE_BG_API_KEY,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        image_file_b64: cleanB64,
        size: 'auto',
        format: 'png',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.data?.result_b64) {
      throw new Error(data?.errors?.[0]?.title || `remove.bg failed (${res.status})`);
    }
    return `data:image/png;base64,${data.data.result_b64}`;
  }

  if (process.env.FAL_KEY) {
    const dataUri = imageBase64.startsWith('data:')
      ? imageBase64
      : `data:image/jpeg;base64,${cleanB64}`;
    const res = await fetch('https://fal.run/fal-ai/birefnet/v2', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Key ${process.env.FAL_KEY}`,
      },
      body: JSON.stringify({
        image_url: dataUri,
        model: 'General Use (Heavy)',
        operating_resolution: '1024x1024',
        output_format: 'png',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.image?.url) {
      throw new Error(data?.detail || `Fal BiRefNet failed (${res.status})`);
    }
    return fetchUrlAsDataUrl(data.image.url, 20000);
  }

  return null;
}

export function createAiRouter(requireAuth, fetchOverride) {
  const router = express.Router();

  router.get('/', requireAuth, (_req, res) => {
    const hasCloudBg = Boolean(process.env.REMOVE_BG_API_KEY || process.env.FAL_KEY);
    const backdropProvider = process.env.GEMINI_API_KEY
      ? 'gemini'
      : process.env.FAL_KEY
      ? 'fal'
      : 'pollinations_free';

    return res.json({
      capabilities: {
        bgRemovalMode: hasCloudBg ? 'cloud' : 'browser',
        backdropProvider,
        zeroCostReady: true,
      },
    });
  });

  router.post('/', requireAuth, async (req, res) => {
    const action = typeof req.body?.action === 'string' ? req.body.action.trim() : '';

    if (action === 'generate-backdrop') {
      const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      const style = typeof req.body?.style === 'string' ? req.body.style.trim() : '';
      const orientation = req.body?.orientation === 'portrait' ? 'portrait' : 'landscape';

      if (!rawPrompt || rawPrompt.length < 3 || rawPrompt.length > 260) {
        return res.status(400).json({
          error: 'Backdrop description must be between 3 and 260 characters.',
        });
      }

      const fullPrompt = buildBackdropPrompt(rawPrompt, style);

      try {
        if (typeof fetchOverride === 'function') {
          const mocked = await fetchOverride({ action, prompt: rawPrompt, fullPrompt, style, orientation });
          return res.json(mocked);
        }

        if (process.env.GEMINI_API_KEY) {
          try {
            const dataUrl = await generateWithGemini(fullPrompt, orientation, process.env.GEMINI_API_KEY);
            return res.json({ dataUrl, provider: 'gemini', prompt: rawPrompt });
          } catch (geminiErr) {
            console.warn('[AI Backdrop] Gemini fallback to next provider:', geminiErr.message);
          }
        }

        if (process.env.FAL_KEY) {
          try {
            const dataUrl = await generateWithFal(fullPrompt, orientation, process.env.FAL_KEY);
            return res.json({ dataUrl, provider: 'fal', prompt: rawPrompt });
          } catch (falErr) {
            console.warn('[AI Backdrop] Fal fallback to free Pollinations:', falErr.message);
          }
        }

        const dataUrl = await generateWithFreePollinations(fullPrompt, orientation);
        return res.json({ dataUrl, provider: 'pollinations_free', prompt: rawPrompt });
      } catch (err) {
        return res.status(502).json({
          error: `Custom AI backdrop generation is temporarily busy (${err.message}). Please try again or pick a ready-made backdrop.`,
        });
      }
    }

    if (action === 'remove-bg') {
      const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
      if (!imageBase64 || imageBase64.length < 32) {
        return res.status(400).json({ error: 'imageBase64 is required.' });
      }
      if (imageBase64.length > 9 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image payload exceeds maximum size.' });
      }

      try {
        if (typeof fetchOverride === 'function') {
          const mocked = await fetchOverride({ action, imageBase64 });
          return res.json(mocked);
        }

        const cloudDataUrl = await removeBgCloud(imageBase64);
        if (!cloudDataUrl) {
          return res.json({ mode: 'browser' });
        }
        return res.json({ mode: 'cloud', dataUrl: cloudDataUrl });
      } catch (err) {
        // Gracefully instruct client to fall back to free in-browser ONNX AI
        console.warn('[AI RemoveBG] Cloud failed, falling back to browser ONNX:', err.message);
        return res.json({ mode: 'browser', fallbackReason: err.message });
      }
    }

    return res.status(400).json({
      error: 'Invalid action. Expected "generate-backdrop" or "remove-bg".',
    });
  });

  return router;
}
