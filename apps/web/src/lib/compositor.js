import { renderPresetBackdropToCanvas } from '../data/backdrops';

const MAX_SUPABASE_BYTES = 2.85 * 1024 * 1024; // Comfortably under 3 MB hard DB limit

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image layer.'));
    img.src = src;
  });
}

/**
 * Computes exact 300-DPI canvas target dimensions from print preset / custom mm.
 * Standard 4x6" at 300 DPI = 1800 x 1200 px (landscape) or 1200 x 1800 px (portrait).
 */
export function getPrintCanvasDimensions(event = {}) {
  const preset = event?.print_preset || '4x6_landscape';
  if (preset === '4x6_portrait') {
    return { width: 1200, height: 1800, orientation: 'portrait' };
  }
  if (preset === '2x6_strip') {
    // Individual frame inside a 2x6 strip is 4:3 landscape; printEngine tiles 2-3 frames on the strip
    return { width: 1500, height: 1125, orientation: 'landscape' };
  }
  if (preset === 'custom') {
    const wMm = Number(event?.print_width_mm) || 152.4;
    const hMm = Number(event?.print_height_mm) || 101.6;
    let pxW = Math.round((wMm / 25.4) * 300);
    let pxH = Math.round((hMm / 25.4) * 300);
    const maxEdge = 2200;
    if (Math.max(pxW, pxH) > maxEdge) {
      const scale = maxEdge / Math.max(pxW, pxH);
      pxW = Math.round(pxW * scale);
      pxH = Math.round(pxH * scale);
    }
    return {
      width: Math.max(600, pxW),
      height: Math.max(600, pxH),
      orientation: pxH > pxW ? 'portrait' : 'landscape',
    };
  }
  return { width: 1800, height: 1200, orientation: 'landscape' };
}

function drawCover(ctx, source, targetW, targetH) {
  const srcW = source.naturalWidth || source.width;
  const srcH = source.naturalHeight || source.height;
  const scale = Math.max(targetW / srcW, targetH / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const dx = (targetW - drawW) / 2;
  const dy = (targetH - drawH) / 2;
  ctx.drawImage(source, dx, dy, drawW, drawH);
}

/**
 * Finds the tight bounding box of non-transparent subject pixels so solo/couple/group
 * framing places people accurately on the floor regardless of camera empty headroom.
 */
function measureSubjectBounds(cutoutImg) {
  const sampleW = 320;
  const srcW = cutoutImg.naturalWidth || cutoutImg.width;
  const srcH = cutoutImg.naturalHeight || cutoutImg.height;
  const sampleH = Math.max(1, Math.round((srcH / srcW) * sampleW));

  const c = document.createElement('canvas');
  c.width = sampleW;
  c.height = sampleH;
  const ctx = c.getContext('2d');
  ctx.drawImage(cutoutImg, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  let minX = sampleW;
  let minY = sampleH;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  for (let y = 0; y < sampleH; y += 1) {
    for (let x = 0; x < sampleW; x += 1) {
      const alpha = data[(y * sampleW + x) * 4 + 3];
      if (alpha > 28) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!found) {
    return { sx: 0, sy: 0, sw: srcW, sh: srcH };
  }

  const scaleX = srcW / sampleW;
  const scaleY = srcH / sampleH;
  const padX = Math.round(srcW * 0.015);
  const padTop = Math.round(srcH * 0.015);

  const sx = Math.max(0, Math.floor(minX * scaleX) - padX);
  const sy = Math.max(0, Math.floor(minY * scaleY) - padTop);
  const ex = Math.min(srcW, Math.ceil((maxX + 1) * scaleX) + padX);
  const ey = Math.min(srcH, Math.ceil((maxY + 1) * scaleY));

  return {
    sx,
    sy,
    sw: Math.max(1, ex - sx),
    sh: Math.max(1, ey - sy),
  };
}

function drawAgamBrandingFrame(ctx, width, height, event, studioName) {
  const barH = Math.round(height * 0.068);
  const barY = height - barH;

  // Subtle gold inner hairline border
  const borderPad = Math.round(Math.min(width, height) * 0.022);
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
  ctx.lineWidth = Math.max(2, Math.round(width * 0.0015));
  ctx.strokeRect(
    borderPad,
    borderPad,
    width - borderPad * 2,
    height - barH - borderPad * 1.35
  );

  // Luxury obsidian bottom footer bar
  const barGrad = ctx.createLinearGradient(0, barY - barH * 0.35, 0, height);
  barGrad.addColorStop(0, 'rgba(9, 9, 11, 0)');
  barGrad.addColorStop(0.28, 'rgba(9, 9, 11, 0.86)');
  barGrad.addColorStop(1, 'rgba(9, 9, 11, 0.96)');
  ctx.fillStyle = barGrad;
  ctx.fillRect(0, barY - barH * 0.35, width, barH * 1.35);

  // Gold separator line
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
  ctx.lineWidth = Math.max(1.5, width * 0.0012);
  ctx.beginPath();
  ctx.moveTo(borderPad, barY);
  ctx.lineTo(width - borderPad, barY);
  ctx.stroke();

  // Event Title & Date on Left
  const titleFontPx = Math.round(barH * 0.38);
  const subFontPx = Math.round(barH * 0.24);
  ctx.fillStyle = '#FAFAFA';
  ctx.font = `700 ${titleFontPx}px system-ui, -apple-system, Segoe UI, sans-serif`;
  ctx.textBaseline = 'middle';
  const eventLabel = event?.title || 'Wedding Celebration';
  ctx.fillText(eventLabel, borderPad, barY + barH * 0.52);

  // AGAM Wedding Studio Signature on Right
  const brandRight = (studioName || 'AGAM WEDDING STUDIO').toUpperCase();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#F59E0B';
  ctx.font = `800 ${subFontPx}px system-ui, -apple-system, Segoe UI, sans-serif`;
  const dateSuffix = event?.event_date ? `${event.event_date}  ·  ` : '';
  ctx.fillText(`${dateSuffix}${brandRight}`, width - borderPad, barY + barH * 0.54);
  ctx.restore();
}

async function canvasToMax3MbJpeg(canvas) {
  for (const quality of [0.92, 0.86, 0.78, 0.7, 0.6]) {
    // eslint-disable-next-line no-await-in-loop
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size <= MAX_SUPABASE_BYTES) {
      return blob;
    }
  }
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.52));
}

/**
 * Composites the 100% face-preserved transparent subject cutout onto either:
 * - One of the 20 ready-made studio presets, OR
 * - A custom AI-generated backdrop dataUrl.
 */
export async function compositeStudioPortrait({
  cutoutDataUrl,
  backdropPreset,
  customBackdropDataUrl,
  groupType = 'solo',
  event = {},
  studioName = 'AGAM WEDDING STUDIO',
}) {
  const { width, height } = getPrintCanvasDimensions(event);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Draw Background Layer
  if (customBackdropDataUrl) {
    const bgImg = await loadImage(customBackdropDataUrl);
    drawCover(ctx, bgImg, width, height);
  } else if (backdropPreset) {
    const presetCanvas = renderPresetBackdropToCanvas(backdropPreset, width, height);
    ctx.drawImage(presetCanvas, 0, 0, width, height);
  } else {
    ctx.fillStyle = '#111113';
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Load Face-Preserved Foreground Cutout & Measure Tight Subject Bounds
  const cutoutImg = await loadImage(cutoutDataUrl);
  const { sx, sy, sw, sh } = measureSubjectBounds(cutoutImg);

  // Framing rules tailored by Step 4 selection (Solo / Couple / Group)
  const showBranding = event?.branding_overlay !== false;
  const bottomFooterReserve = showBranding ? Math.round(height * 0.055) : 0;
  const availableH = height - bottomFooterReserve;

  const heightRatio = groupType === 'solo' ? 0.87 : groupType === 'couple' ? 0.85 : 0.82;
  const maxWidthRatio = groupType === 'group' ? 0.94 : groupType === 'couple' ? 0.88 : 0.78;

  const scale = Math.min((availableH * heightRatio) / sh, (width * maxWidthRatio) / sw);
  const destW = Math.round(sw * scale);
  const destH = Math.round(sh * scale);
  const destX = Math.round((width - destW) / 2);
  const destY = availableH - destH;

  // 3. Grounding Contact Shadow behind subjects so portrait sits naturally in the scene
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(
    width / 2,
    availableH - destH * 0.04,
    destW * 0.06,
    width / 2,
    availableH - destH * 0.02,
    destW * 0.54
  );
  shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(destX - destW * 0.15, availableH - destH * 0.16, destW * 1.3, destH * 0.22);
  ctx.restore();

  // 4. Draw 100% Unmodified Foreground Subject Pixels (Zero Face Alteration)
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
  ctx.shadowBlur = Math.round(width * 0.012);
  ctx.shadowOffsetY = Math.round(height * 0.004);
  ctx.drawImage(cutoutImg, sx, sy, sw, sh, destX, destY, destW, destH);
  ctx.restore();

  // 5. Subtle Edge Rim-Light Warmth Harmony (6% soft-light tint, preserves natural skin & faces)
  const ambientTint = backdropPreset?.ambientTint || 'rgba(245, 158, 11, 0.05)';
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = ambientTint;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // 6. Optional AGAM & Event Luxury Print Frame Overlay
  if (showBranding) {
    drawAgamBrandingFrame(ctx, width, height, event, studioName);
  }

  const blob = await canvasToMax3MbJpeg(canvas);
  const previewUrl = canvas.toDataURL('image/jpeg', 0.9);

  return {
    blob,
    previewUrl,
    width,
    height,
  };
}
