// 20 Trending 2026 Wedding & Portrait Studio Backdrops
// Zero-cost, offline-resilient, 300-DPI print-ready presets with ambient color-harmony metadata.

export const BACKDROP_CATEGORIES = [
  { id: 'all', label: { en: 'All (20)', ta: 'அனைத்தும் (20)', hi: 'सभी (20)' } },
  { id: 'editorial', label: { en: 'Editorial & Villa', ta: 'எடிட்டோரியல் & வில்லா', hi: 'एडिटोरियल & विला' } },
  { id: 'studio', label: { en: 'Fashion Studio', ta: 'ஃபேஷன் ஸ்டுடியோ', hi: 'फ़ैशन स्टूडियो' } },
  { id: 'floral', label: { en: 'Floral & Botanical', ta: 'மலர் & தாவரவியல்', hi: 'फ़्लोरल & बॉटैनिकल' } },
  { id: 'destination', label: { en: 'Destination', ta: 'டெஸ்டினேஷன்', hi: 'डेस्टिनेशन' } },
  { id: 'night', label: { en: 'Sangeet & Night', ta: 'சங்கீத் & இரவு', hi: 'संगीत & नाइट' } },
];

export const READY_BACKDROPS = [
  // 1-4: Editorial & Quiet Luxury
  {
    id: 'sunlit-limestone-villa',
    category: 'editorial',
    name: { en: 'Sunlit Limestone Villa', ta: 'சூரிய ஒளி சுண்ணாம்பு வில்லா', hi: 'सनलिट लाइमस्टोन विला' },
    palette: ['#8b7a66', '#c7b8a1', '#e8dfd1', '#f7f1e6'],
    floorColor: '#b9aa94',
    ambientTint: 'rgba(245, 232, 210, 0.08)',
    motif: 'arches',
    bokehColor: '#fef3c7',
    imageUrl: '/backdrops/sunlit-limestone-villa.jpg',
  },
  {
    id: 'parisian-haussmann-arch',
    category: 'editorial',
    name: { en: 'Parisian Haussmann Arch', ta: 'பாரிசியன் வளைவு சுவர்', hi: 'पेरिसियन हॉसमैन आर्च' },
    palette: ['#9a9186', '#cfc7bc', '#ece6dd', '#fbf9f5'],
    floorColor: '#bfb5a8',
    ambientTint: 'rgba(255, 248, 235, 0.06)',
    motif: 'arches',
    bokehColor: '#fef9c3',
    imageUrl: '/backdrops/parisian-haussmann-arch.jpg',
  },
  {
    id: 'minimalist-sculpted-plaster',
    category: 'editorial',
    name: { en: 'Minimalist Sculpted Plaster', ta: 'மினிமலிஸ்ட் பிளாஸ்டர் சுவர்', hi: 'मिनिमलिस्ट स्कल्प्टेड प्लास्टर' },
    palette: ['#7e6b5a', '#b6a390', '#dccfc0', '#f2e8dc'],
    floorColor: '#a89684',
    ambientTint: 'rgba(235, 215, 190, 0.07)',
    motif: 'artDeco',
    bokehColor: '#fde68a',
    imageUrl: '/backdrops/minimalist-sculpted-plaster.jpg',
  },
  {
    id: 'champagne-silk-drape',
    category: 'editorial',
    name: { en: 'Champagne Silk Drape', ta: 'ஷாம்பெயின் பட்டு திரை', hi: 'शैम्पेन सिल्क ड्रेप' },
    palette: ['#6e5c4a', '#b09a7e', '#dfd0b8', '#f9f1e2'],
    floorColor: '#9c866c',
    ambientTint: 'rgba(250, 230, 195, 0.08)',
    motif: 'pillars',
    bokehColor: '#fef3c7',
    imageUrl: '/backdrops/champagne-silk-drape.jpg',
  },

  // 5-8: High-Fashion Studio
  {
    id: 'velvet-mocha-cyclorama',
    category: 'studio',
    name: { en: 'Velvet Mocha Cyclorama', ta: 'வெல்வெட் மோகா ஸ்டுடியோ', hi: 'वेलवेट मोका साइक्लोरामा' },
    palette: ['#1e1410', '#402c22', '#6b4d3e', '#a9856f'],
    floorColor: '#2d1e17',
    ambientTint: 'rgba(180, 130, 95, 0.08)',
    motif: 'artDeco',
    bokehColor: '#d6b89c',
    imageUrl: '/backdrops/velvet-mocha-cyclorama.jpg',
  },
  {
    id: 'warm-sand-textured-canvas',
    category: 'studio',
    name: { en: 'Warm Sand Textured Canvas', ta: 'வார்ம் சாண்ட் கேன்வாஸ்', hi: 'वार्म सैंड टेक्सचर्ड कैनवस' },
    palette: ['#5d5044', '#8f7e6d', '#bfa995', '#e3d5c6'],
    floorColor: '#7c6b5b',
    ambientTint: 'rgba(214, 192, 168, 0.07)',
    motif: 'artDeco',
    bokehColor: '#f5e6d3',
    imageUrl: '/backdrops/warm-sand-textured-canvas.jpg',
  },
  {
    id: 'classic-bw-glamour',
    category: 'studio',
    name: { en: 'Classic Black & White Glamour', ta: 'கிளாசிக் பிளாக் & ஒயிட்', hi: 'क्लासिक ब्लैक एंड व्हाइट ग्लैमर' },
    palette: ['#111113', '#2d2d30', '#636369', '#d4d4d8'],
    floorColor: '#1f1f23',
    ambientTint: 'rgba(255, 255, 255, 0.04)',
    motif: 'artDeco',
    bokehColor: '#f4f4f5',
    imageUrl: '/backdrops/classic-bw-glamour.jpg',
  },
  {
    id: 'soft-pearl-grey-studio',
    category: 'studio',
    name: { en: 'Soft Pearl Grey Studio', ta: 'முத்து சாம்பல் ஸ்டுடியோ', hi: 'सॉफ्ट पर्ल ग्रे स्टूडियो' },
    palette: ['#71717a', '#a1a1aa', '#d4d4d8', '#f4f4f5'],
    floorColor: '#a1a1aa',
    ambientTint: 'rgba(244, 244, 245, 0.05)',
    motif: 'artDeco',
    bokehColor: '#ffffff',
    imageUrl: '/backdrops/soft-pearl-grey-studio.jpg',
  },

  // 9-12: Modern Floral & Botanical
  {
    id: 'white-babys-breath-cloud',
    category: 'floral',
    name: { en: "White Baby's Breath Cloud", ta: 'வெண்மலர் மேக வளைவு', hi: 'व्हाइट बेबीज़ ब्रेथ क्लाउड' },
    palette: ['#9e958a', '#d6cfc4', '#f2ede6', '#fffdf8'],
    floorColor: '#cfc7bc',
    ambientTint: 'rgba(255, 248, 225, 0.07)',
    motif: 'floralArch',
    bokehColor: '#fef9c3',
    imageUrl: '/backdrops/white-babys-breath-cloud.jpg',
  },
  {
    id: 'wisteria-tunnel-dream',
    category: 'floral',
    name: { en: 'Wisteria Tunnel Dream', ta: 'விஸ்டீரியா மலர் சுரங்கம்', hi: 'विस्टेरिया टनल ड्रीम' },
    palette: ['#3d314a', '#7c6596', '#cbb6df', '#f6f0fa'],
    floorColor: '#5c4b6e',
    ambientTint: 'rgba(216, 180, 254, 0.07)',
    motif: 'floralArch',
    bokehColor: '#f3e8ff',
    imageUrl: '/backdrops/wisteria-tunnel-dream.jpg',
  },
  {
    id: 'terracotta-pampas-boho',
    category: 'floral',
    name: { en: 'Terracotta & Pampas Boho', ta: 'டெரகோட்டா & பாம்பாஸ் போஹோ', hi: 'टेराकोटा और पाम्पास बोहो' },
    palette: ['#6d3d2e', '#a9674e', '#d6a584', '#f5e2cf'],
    floorColor: '#8d533f',
    ambientTint: 'rgba(234, 150, 105, 0.08)',
    motif: 'floralArch',
    bokehColor: '#fed7aa',
    imageUrl: '/backdrops/terracotta-pampas-boho.jpg',
  },
  {
    id: 'lush-conservatory-glasshouse',
    category: 'floral',
    name: { en: 'Lush Conservatory Glasshouse', ta: 'பசுமை கண்ணாடி தோட்டம்', hi: 'लश कंजर्वेटरी ग्लासहाउस' },
    palette: ['#1e3524', '#3f6a45', '#95b990', '#ecf5ea'],
    floorColor: '#2d4d34',
    ambientTint: 'rgba(187, 247, 208, 0.06)',
    motif: 'arches',
    bokehColor: '#fef9c3',
    imageUrl: '/backdrops/lush-conservatory-glasshouse.jpg',
  },

  // 13-16: Destination & Golden Hour
  {
    id: 'amalfi-coastal-terrace',
    category: 'destination',
    name: { en: 'Amalfi Coastal Terrace', ta: 'அமல்பி கடற்கரை மாடம்', hi: 'अमाल्फी कोस्टल टेरेस' },
    palette: ['#2e5f80', '#6da1c2', '#e4d5be', '#fff4da'],
    floorColor: '#b9aa94',
    ambientTint: 'rgba(253, 230, 138, 0.07)',
    motif: 'arches',
    bokehColor: '#fef3c7',
    imageUrl: '/backdrops/amalfi-coastal-terrace.jpg',
  },
  {
    id: 'jaipur-pink-sandstone',
    category: 'destination',
    name: { en: 'Jaipur Pink Sandstone', ta: 'ஜெய்ப்பூர் இளஞ்சிவப்பு அரண்மனை', hi: 'जयपुर पिंक सैंडस्टोन' },
    palette: ['#6e3535', '#b56e65', '#e4b3a8', '#f9ebe6'],
    floorColor: '#9c5851',
    ambientTint: 'rgba(244, 180, 168, 0.07)',
    motif: 'arches',
    bokehColor: '#fde68a',
    imageUrl: '/backdrops/jaipur-pink-sandstone.jpg',
  },
  {
    id: 'misty-pine-forest-meadow',
    category: 'destination',
    name: { en: 'Misty Pine Forest Meadow', ta: 'பனி மூடிய பைன் காடு', hi: 'मिस्टी पाइन फॉरेस्ट मीडो' },
    palette: ['#1d2e26', '#3d5746', '#7b997c', '#e6edd8'],
    floorColor: '#2d4436',
    ambientTint: 'rgba(254, 240, 138, 0.07)',
    motif: 'garlands',
    bokehColor: '#fef08a',
    imageUrl: '/backdrops/misty-pine-forest-meadow.jpg',
  },
  {
    id: 'rooftop-skyline-twilight',
    category: 'destination',
    name: { en: 'Rooftop Skyline Twilight', ta: 'ரூஃப்டாப் நகர அந்தி ஒளி', hi: 'रूफटॉप स्काइलाइन ट्विलाइट' },
    palette: ['#0f172a', '#243b55', '#85583f', '#f5c77e'],
    floorColor: '#1e293b',
    ambientTint: 'rgba(245, 180, 90, 0.08)',
    motif: 'fairyLights',
    bokehColor: '#fde68a',
    imageUrl: '/backdrops/rooftop-skyline-twilight.jpg',
  },

  // 17-20: Sangeet & Night Glamour
  {
    id: 'mirror-ball-champagne-lounge',
    category: 'night',
    name: { en: 'Mirror-Ball Champagne Lounge', ta: 'மிரர்-பால் ஷாம்பெயின் லவுஞ்ச்', hi: 'मिरर-बॉल शैम्पेन लाउंज' },
    palette: ['#120d09', '#332215', '#92682f', '#f7df9c'],
    floorColor: '#1c140e',
    ambientTint: 'rgba(250, 204, 21, 0.08)',
    motif: 'chandelier',
    bokehColor: '#fde68a',
    imageUrl: '/backdrops/mirror-ball-champagne-lounge.jpg',
  },
  {
    id: 'candlelit-glass-atrium',
    category: 'night',
    name: { en: 'Candlelit Glass Atrium', ta: 'மெழுகுவர்த்தி கண்ணாடி அரங்கம்', hi: 'कैंडललिट ग्लास एट्रियम' },
    palette: ['#0d0e12', '#26211c', '#9a5b1e', '#fde68a'],
    floorColor: '#1a1510',
    ambientTint: 'rgba(251, 191, 36, 0.09)',
    motif: 'fairyLights',
    bokehColor: '#fef08a',
    imageUrl: '/backdrops/candlelit-glass-atrium.jpg',
  },
  {
    id: 'velvet-emerald-curtain',
    category: 'night',
    name: { en: 'Velvet Emerald Curtain', ta: 'மரகத பச்சை வெல்வெட் திரை', hi: 'वेलवेट एमराल्ड कर्टन' },
    palette: ['#041f18', '#0c4a39', '#1e7a60', '#d4b26a'],
    floorColor: '#072d22',
    ambientTint: 'rgba(52, 211, 153, 0.06)',
    motif: 'pillars',
    bokehColor: '#fde68a',
    imageUrl: '/backdrops/velvet-emerald-curtain.jpg',
  },
  {
    id: 'starry-fairy-light-canopy',
    category: 'night',
    name: { en: 'Starry Fairy-Light Canopy', ta: 'நட்சத்திர ஒளி விதானம்', hi: 'स्टारी फ़ेयरी-लाइट कैनोपी' },
    palette: ['#0a0b10', '#2b1e11', '#925d1d', '#fef08a'],
    floorColor: '#17110a',
    ambientTint: 'rgba(250, 204, 21, 0.09)',
    motif: 'fairyLights',
    bokehColor: '#fde68a',
    imageUrl: '/backdrops/starry-fairy-light-canopy.jpg',
  },
];

export const CUSTOM_STYLE_CHIPS = [
  { id: 'Editorial Villa', label: { en: 'Editorial Villa', ta: 'எடிட்டோரியல் வில்லா', hi: 'एडिटोरियल विला' } },
  { id: 'Fashion Studio', label: { en: 'Fashion Studio', ta: 'ஃபேஷன் ஸ்டுடியோ', hi: 'फ़ैशन स्टूडियो' } },
  { id: 'Modern Floral', label: { en: 'Modern Floral', ta: 'நவீன மலர்', hi: 'मॉडर्न फ़्लोरल' } },
  { id: 'Destination', label: { en: 'Destination', ta: 'டெஸ்டினேஷன்', hi: 'डेस्टिनेशन' } },
  { id: 'Night Glamour', label: { en: 'Night Glamour', ta: 'இரவு கிளாமர்', hi: 'नाइट ग्लैमर' } },
];

// Deterministic PRNG so every preset renders consistent optical bokeh & decor at any DPI
function seededRandom(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Renders a crisp, print-grade (up to 300 DPI) studio backdrop directly onto a Canvas.
 * Used as a zero-fail high-res backdrop fallback whenever static /backdrops/*.jpg assets are not present.
 */
export function renderPresetBackdropToCanvas(preset, width = 1800, height = 1200) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(preset.id);
  const [c0, c1, c2, c3] = preset.palette;
  const minDim = Math.min(width, height);
  const focalY = Math.round(height * 0.44);
  const stageBaseY = Math.round(height * 0.88);

  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, c0);
  bgGrad.addColorStop(0.38, c1);
  bgGrad.addColorStop(0.68, c2);
  bgGrad.addColorStop(0.88, preset.floorColor || c1);
  bgGrad.addColorStop(1, c0);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const centerGlow = ctx.createRadialGradient(
    width * 0.5,
    focalY,
    minDim * 0.04,
    width * 0.5,
    focalY,
    Math.max(width, height) * 0.6
  );
  centerGlow.addColorStop(0, `${c3}66`);
  centerGlow.addColorStop(0.42, `${c2}44`);
  centerGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.filter = `blur(${Math.max(1.5, Math.round(minDim * 0.0025))}px)`;

  if (preset.motif === 'arches' || preset.motif === 'temple') {
    const archCount = 3;
    ctx.strokeStyle = `${c3}70`;
    ctx.lineWidth = Math.max(3, minDim * 0.0045);
    for (let i = 0; i < archCount; i += 1) {
      const cx = width * (0.18 + i * 0.32);
      const archW = i === 1 ? width * 0.44 : width * 0.25;
      const topY = i === 1 ? height * 0.1 : height * 0.2;
      ctx.beginPath();
      ctx.moveTo(cx - archW / 2, stageBaseY);
      ctx.lineTo(cx - archW / 2, topY + archW * 0.35);
      ctx.quadraticCurveTo(cx, topY - archW * 0.18, cx + archW / 2, topY + archW * 0.35);
      ctx.lineTo(cx + archW / 2, stageBaseY);
      ctx.stroke();
    }
  } else if (preset.motif === 'garlands' || preset.motif === 'fairyLights') {
    const strands = 16;
    for (let i = 0; i < strands; i += 1) {
      const x = (width / (strands + 1)) * (i + 1);
      const distFromCenter = Math.abs(i - (strands - 1) / 2) / (strands / 2);
      const len = height * (0.28 + distFromCenter * 0.42 + (i % 2) * 0.05);
      ctx.strokeStyle = `${c3}48`;
      ctx.lineWidth = Math.max(2, minDim * 0.0025);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, len);
      ctx.stroke();
      for (let y = height * 0.035; y < len; y += height * 0.042) {
        ctx.fillStyle = `${preset.bokehColor}bb`;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(3, minDim * 0.0055), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (preset.motif === 'floralArch') {
    const cx = width * 0.5;
    const cy = focalY * 1.08;
    const rx = width * 0.38;
    const ry = height * 0.36;
    for (let a = Math.PI * 0.85; a <= Math.PI * 2.15; a += 0.045) {
      const fx = cx + Math.cos(a) * rx + (rand() - 0.5) * minDim * 0.03;
      const fy = cy + Math.sin(a) * ry + (rand() - 0.5) * minDim * 0.03;
      const r = minDim * (0.045 + rand() * 0.045);
      const petalGrad = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
      const baseCol = rand() > 0.45 ? c2 : c3;
      petalGrad.addColorStop(0, `${baseCol}99`);
      petalGrad.addColorStop(0.55, `${baseCol}40`);
      petalGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = petalGrad;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (preset.motif === 'artDeco' || preset.motif === 'pillars') {
    ctx.strokeStyle = `${c3}4d`;
    ctx.lineWidth = Math.max(2, minDim * 0.003);
    const inset = minDim * 0.07;
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2.2);
    ctx.strokeRect(inset * 1.45, inset * 1.45, width - inset * 2.9, height - inset * 3.1);
  } else if (preset.motif === 'chandelier' || preset.motif === 'fireworks') {
    for (let k = 0; k < 5; k += 1) {
      const bx = width * (0.15 + k * 0.175);
      const by = height * (0.14 + (k % 2) * 0.08);
      const burstGrad = ctx.createRadialGradient(bx, by, 0, bx, by, minDim * 0.14);
      burstGrad.addColorStop(0, `${c3}aa`);
      burstGrad.addColorStop(0.4, `${c2}44`);
      burstGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = burstGrad;
      ctx.beginPath();
      ctx.arc(bx, by, minDim * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  const orbCount = 58;
  for (let i = 0; i < orbCount; i += 1) {
    const x = rand() * width;
    const y = rand() * (height * 0.92);
    const radius = minDim * (0.008 + rand() * 0.042);
    const alpha = 0.07 + rand() * 0.25;
    const orbGrad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    orbGrad.addColorStop(
      0,
      `${preset.bokehColor}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`
    );
    orbGrad.addColorStop(
      0.7,
      `${c3}${Math.round(alpha * 135).toString(16).padStart(2, '0')}`
    );
    orbGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const vig = ctx.createRadialGradient(
    width * 0.5,
    focalY,
    minDim * 0.3,
    width * 0.5,
    height * 0.52,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  return canvas;
}

const thumbCache = new Map();
export function getPresetThumbnailDataUrl(preset) {
  if (thumbCache.has(preset.id)) return thumbCache.get(preset.id);
  const canvas = renderPresetBackdropToCanvas(preset, 480, 320);
  const url = canvas.toDataURL('image/jpeg', 0.85);
  thumbCache.set(preset.id, url);
  return url;
}
