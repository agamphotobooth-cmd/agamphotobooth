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
 * Measures tight bounding box of the subject AND computes the horizontal center of the
 * upper head/shoulders region + whether the shot is a half-body / waist-up frame.
 * This ensures portraits on vertical 4x6 prints fill the frame properly and center on faces
 * rather than shrinking people down when elbows are raised!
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
      if (alpha > 80) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!found) {
    return {
      sx: 0,
      sy: 0,
      sw: srcW,
      sh: srcH,
      headCenterOffsetRatio: 0.5,
      isHalfBody: true,
    };
  }

  // Compute horizontal centroid of upper 45% of subject (head & shoulders)
  const headLimitY = minY + Math.max(4, Math.round((maxY - minY) * 0.45));
  let sumX = 0;
  let countX = 0;
  for (let y = minY; y <= headLimitY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      if (data[(y * sampleW + x) * 4 + 3] > 120) {
        sumX += x;
        countX += 1;
      }
    }
  }

  const scaleX = srcW / sampleW;
  const scaleY = srcH / sampleH;
  const padX = Math.round(srcW * 0.012);
  const padTop = Math.round(srcH * 0.012);

  const sx = Math.max(0, Math.floor(minX * scaleX) - padX);
  const sy = Math.max(0, Math.floor(minY * scaleY) - padTop);
  const ex = Math.min(srcW, Math.ceil((maxX + 1) * scaleX) + padX);
  const ey = Math.min(srcH, Math.ceil((maxY + 1) * scaleY));
  const sw = Math.max(1, ex - sx);
  const sh = Math.max(1, ey - sy);

  const avgHeadX = countX > 0 ? (sumX / countX) * scaleX : sx + sw / 2;
  const headCenterOffsetRatio = Math.min(0.75, Math.max(0.25, (avgHeadX - sx) / sw));
  const isHalfBody = maxY >= sampleH - 4;

  return {
    sx,
    sy,
    sw,
    sh,
    headCenterOffsetRatio,
    isHalfBody,
  };
}

function drawAgamBrandingFrame(ctx, width, height, event, studioName) {
  const barH = Math.round(height * 0.068);
  const barY = height - barH;
  const borderPad = Math.round(Math.min(width, height) * 0.024);

  ctx.save();
  // Luxury obsidian bottom footer bar
  const barGrad = ctx.createLinearGradient(0, barY - barH * 0.25, 0, height);
  barGrad.addColorStop(0, 'rgba(9, 9, 11, 0)');
  barGrad.addColorStop(0.25, 'rgba(9, 9, 11, 0.92)');
  barGrad.addColorStop(1, 'rgba(9, 9, 11, 0.98)');
  ctx.fillStyle = barGrad;
  ctx.fillRect(0, barY - barH * 0.25, width, barH * 1.25);

  // Fine gold outer frame & footer divider
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.48)';
  ctx.lineWidth = Math.max(2, Math.round(width * 0.0016));
  ctx.strokeRect(
    borderPad,
    borderPad,
    width - borderPad * 2,
    height - barH - borderPad * 1.25
  );

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
  ctx.lineWidth = Math.max(1.5, width * 0.0012);
  ctx.beginPath();
  ctx.moveTo(borderPad, barY);
  ctx.lineTo(width - borderPad, barY);
  ctx.stroke();

  // Event Title on Left
  const titleFontPx = Math.round(barH * 0.36);
  const subFontPx = Math.round(barH * 0.22);
  ctx.fillStyle = '#FAFAFA';
  ctx.font = `700 ${titleFontPx}px system-ui, -apple-system, Segoe UI, sans-serif`;
  ctx.textBaseline = 'middle';
  const eventLabel = (event?.title || 'Wedding Celebration').slice(0, 32);
  ctx.fillText(eventLabel, borderPad, barY + barH * 0.52);

  // AGAM Wedding Studio Signature on Right
  const brandRight = (studioName || 'AGAM WEDDING STUDIO').toUpperCase().slice(0, 26);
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

let cachedCutoutEntry = { src: '', img: null, bounds: null };

async function getCutoutWithBounds(cutoutDataUrl) {
  if (cachedCutoutEntry.src === cutoutDataUrl && cachedCutoutEntry.img && cachedCutoutEntry.bounds) {
    return cachedCutoutEntry;
  }
  const img = await loadImage(cutoutDataUrl);
  const bounds = measureSubjectBounds(img);
  cachedCutoutEntry = { src: cutoutDataUrl, img, bounds };
  return cachedCutoutEntry;
}

function drawCutoutSpotlightStage(ctx, width, height) {
  // Sleek dark obsidian studio stage with subtle checkerboard & warm spotlight so the guest
  // clearly sees their clean background-removed cutout before picking a backdrop!
  ctx.fillStyle = '#0c0c10';
  ctx.fillRect(0, 0, width, height);

  const tile = Math.max(18, Math.round(Math.min(width, height) * 0.032));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let y = 0; y < height; y += tile) {
    for (let x = (Math.floor(y / tile) % 2) * tile; x < width; x += tile * 2) {
      ctx.fillRect(x, y, tile, tile);
    }
  }

  const spot = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    width * 0.05,
    width * 0.5,
    height * 0.48,
    Math.max(width, height) * 0.55
  );
  spot.addColorStop(0, 'rgba(245, 158, 11, 0.20)');
  spot.addColorStop(0.55, 'rgba(245, 158, 11, 0.05)');
  spot.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, width, height);
}

export async function compositeStudioPortrait({
  cutoutDataUrl,
  backdropPreset,
  customBackdropDataUrl,
  cutoutOnly = false,
  previewOnly = false,
  groupType = 'solo',
  event = {},
  studioName = 'AGAM WEDDING STUDIO',
}) {
  const fullDims = getPrintCanvasDimensions(event);
  const scaleFactor = previewOnly ? 0.5 : 1;
  const width = Math.round(fullDims.width * scaleFactor);
  const height = Math.round(fullDims.height * scaleFactor);
  const isPortraitCanvas = fullDims.orientation === 'portrait';
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Draw Background Layer (or Transparent Cutout Studio Stage when cutoutOnly === true)
  if (cutoutOnly) {
    drawCutoutSpotlightStage(ctx, width, height);
  } else if (customBackdropDataUrl) {
    const bgImg = await loadImage(customBackdropDataUrl);
    drawCover(ctx, bgImg, width, height);
  } else if (backdropPreset) {
    const presetCanvas = renderPresetBackdropToCanvas(backdropPreset, width, height);
    ctx.drawImage(presetCanvas, 0, 0, width, height);
  } else {
    drawCutoutSpotlightStage(ctx, width, height);
  }

  // 2. Load Cached 100% Solid Face-Preserved Foreground Cutout & Compute Smart Portrait Framing
  const { img: cutoutImg, bounds } = await getCutoutWithBounds(cutoutDataUrl);
  const { sx, sy, sw, sh, headCenterOffsetRatio, isHalfBody } = bounds;

  const showBranding = event?.branding_overlay !== false;
  const bottomFooterReserve = showBranding ? Math.round(height * 0.062) : 0;
  const availableH = height - bottomFooterReserve;

  // Target natural studio portrait height (prevents shrinking wide-elbow half-body shots on vertical 4x6!)
  const targetHeightRatio =
    groupType === 'solo'
      ? isPortraitCanvas
        ? 0.72
        : 0.85
      : groupType === 'couple'
      ? isPortraitCanvas
        ? 0.68
        : 0.83
      : isPortraitCanvas
      ? 0.62
      : 0.8;

  // On vertical portrait cards, allow outer elbow bleed for solo/couple waist-up webcam shots
  // while keeping group shots fully inside horizontal bounds so nobody on the edge is cropped!
  const maxWidthRatio =
    groupType === 'group'
      ? 0.95
      : isPortraitCanvas && isHalfBody
      ? 1.32
      : isPortraitCanvas
      ? 0.96
      : 0.92;

  const scale = Math.min((availableH * targetHeightRatio) / sh, (width * maxWidthRatio) / sw);
  const destW = Math.round(sw * scale);
  const destH = Math.round(sh * scale);

  // Center on head/shoulders centroid for solo/couple, or bounding box center for groups
  let destX =
    groupType === 'group'
      ? Math.round((width - destW) / 2)
      : Math.round(width / 2 - destW * headCenterOffsetRatio);

  if (destW <= width) {
    destX = Math.max(0, Math.min(width - destW, destX));
  }

  // Anchor waist-up shots cleanly flush with the bottom border; full-body shots stand slightly above floor trim
  const destY = isHalfBody
    ? availableH - destH
    : availableH - destH - Math.round(height * 0.02);

  // 3. Soft Ambient Backdrop Depth Shadow behind Subject
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(
    width / 2,
    destY + destH * 0.55,
    destW * 0.08,
    width / 2,
    destY + destH * 0.55,
    Math.max(destW, destH) * 0.58
  );
  shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.38)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, 0, width, availableH);
  ctx.restore();

  // 4. Draw 100% Solid Opaque, Unmodified Subject Pixels (Zero Ghosting, Zero Face Alteration)
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = Math.round(width * 0.014);
  ctx.shadowOffsetY = Math.round(height * 0.004);
  ctx.drawImage(cutoutImg, sx, sy, sw, sh, destX, destY, destW, destH);
  ctx.restore();

  // 5. Optional AGAM & Event Luxury Print Frame Overlay (drawn cleanly at the bottom edge)
  if (showBranding && !cutoutOnly) {
    drawAgamBrandingFrame(ctx, width, height, event, studioName);
  }

  if (previewOnly) {
    return {
      blob: null,
      previewUrl: canvas.toDataURL('image/jpeg', 0.88),
      width,
      height,
    };
  }

  const blob = await canvasToMax3MbJpeg(canvas);
  const previewUrl = canvas.toDataURL('image/jpeg', 0.92);

  return {
    blob,
    previewUrl,
    width,
    height,
  };
}
