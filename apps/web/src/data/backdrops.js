// 20 Ready-Made AI Wedding & Event Studio Backdrops
// Zero-cost, offline-resilient, 300-DPI print-ready presets with ambient color-harmony metadata.

export const BACKDROP_CATEGORIES = [
  { id: 'all', label: { en: 'All (20)', ta: 'அனைத்தும் (20)', hi: 'सभी (20)' } },
  { id: 'royal', label: { en: 'Royal & Heritage', ta: 'அரண்மனை', hi: 'शाही महल' } },
  { id: 'floral', label: { en: 'Floral & Mandap', ta: 'மலர் மண்டபம்', hi: 'फूल मंडप' } },
  { id: 'luxury', label: { en: 'Luxury Reception', ta: 'வரவேற்பு மேடை', hi: 'लक्ज़री स्टेज' } },
  { id: 'outdoor', label: { en: 'Destination', ta: 'இயற்கை வெளி', hi: 'डेस्टिनेशन' } },
  { id: 'party', label: { en: 'Sangeet & Studio', ta: 'சங்கீத் & ஸ்டுடியோ', hi: 'संगीत & स्टूडियो' } },
];

export const READY_BACKDROPS = [
  // 1-4: Royal & Heritage
  {
    id: 'royal-tanjore-palace',
    category: 'royal',
    name: { en: 'Tanjore Golden Palace', ta: 'தஞ்சை தங்க அரண்மனை', hi: 'तंजावुर स्वर्ण महल' },
    palette: ['#1a0b05', '#5c2808', '#d97706', '#fde047'],
    floorColor: '#241107',
    ambientTint: 'rgba(245, 158, 11, 0.08)',
    motif: 'arches',
    bokehColor: '#fcd34d',
    imageUrl: '/backdrops/royal-tanjore-palace.jpg',
  },
  {
    id: 'royal-mysore-darbar',
    category: 'royal',
    name: { en: 'Mysore Royal Darbar', ta: 'மைசூர் தர்பார் மண்டபம்', hi: 'मैसूर शाही दरबार' },
    palette: ['#1f0712', '#6b1229', '#c2410c', '#fbbf24'],
    floorColor: '#270a15',
    ambientTint: 'rgba(251, 146, 60, 0.08)',
    motif: 'arches',
    bokehColor: '#fde68a',
    imageUrl: '/backdrops/royal-mysore-darbar.jpg',
  },
  {
    id: 'royal-temple-sunrise',
    category: 'royal',
    name: { en: 'Temple Gopuram Sunrise', ta: 'கோவில் கோபுர உதயம்', hi: 'मंदिर गोपुरम सूर्योदय' },
    palette: ['#1e1026', '#7c2d12', '#ea580c', '#fef08a'],
    floorColor: '#291711',
    ambientTint: 'rgba(234, 88, 12, 0.08)',
    motif: 'temple',
    bokehColor: '#fed7aa',
    imageUrl: '/backdrops/royal-temple-sunrise.jpg',
  },
  {
    id: 'royal-chettinad-courtyard',
    category: 'royal',
    name: { en: 'Chettinad Teak Courtyard', ta: 'செட்டிநாடு அரண்மனை முற்றம்', hi: 'चेट्टीनाड हेरिटेज आंगन' },
    palette: ['#140c08', '#451a03', '#b45309', '#fcd34d'],
    floorColor: '#1f120b',
    ambientTint: 'rgba(217, 119, 6, 0.07)',
    motif: 'pillars',
    bokehColor: '#fbbf24',
    imageUrl: '/backdrops/royal-chettinad-courtyard.jpg',
  },

  // 5-8: Floral & Mandap
  {
    id: 'floral-marigold-mandap',
    category: 'floral',
    name: { en: 'Marigold & Jasmine Mandap', ta: 'சாமந்தி மல்லிகை மண்டபம்', hi: 'गेंदा और चमेली मंडप' },
    palette: ['#2b0f04', '#9a3412', '#f59e0b', '#fef9c3'],
    floorColor: '#361507',
    ambientTint: 'rgba(250, 204, 21, 0.08)',
    motif: 'garlands',
    bokehColor: '#fef08a',
    imageUrl: '/backdrops/floral-marigold-mandap.jpg',
  },
  {
    id: 'floral-pastel-rose-arch',
    category: 'floral',
    name: { en: 'Pastel Blush Rose Arch', ta: 'ரோஜா மலர் வளைவு', hi: 'गुलाबी गुलाब मेहराब' },
    palette: ['#261019', '#831843', '#f472b6', '#fce7f3'],
    floorColor: '#2d1520',
    ambientTint: 'rgba(244, 114, 182, 0.07)',
    motif: 'floralArch',
    bokehColor: '#fbcfe8',
    imageUrl: '/backdrops/floral-pastel-rose-arch.jpg',
  },
  {
    id: 'floral-red-lotus-stage',
    category: 'floral',
    name: { en: 'Crimson Lotus Wedding Stage', ta: 'செந்தாமரை திருமண மேடை', hi: 'कमल विवाह मंच' },
    palette: ['#22060b', '#881337', '#e11d48', '#fde047'],
    floorColor: '#290910',
    ambientTint: 'rgba(225, 29, 72, 0.07)',
    motif: 'floralArch',
    bokehColor: '#fda4af',
    imageUrl: '/backdrops/floral-red-lotus-stage.jpg',
  },
  {
    id: 'floral-ivory-orchid-canopy',
    category: 'floral',
    name: { en: 'Ivory Orchid & Crystal Canopy', ta: 'வெண்மலர் பந்தல்', hi: 'आइवरी ऑर्किड मंडप' },
    palette: ['#171a1c', '#334155', '#cbd5e1', '#fef3c7'],
    floorColor: '#1e2226',
    ambientTint: 'rgba(254, 243, 199, 0.06)',
    motif: 'garlands',
    bokehColor: '#fef9c3',
    imageUrl: '/backdrops/floral-ivory-orchid-canopy.jpg',
  },

  // 9-12: Luxury Reception
  {
    id: 'luxury-chandelier-ballroom',
    category: 'luxury',
    name: { en: 'Crystal Chandelier Ballroom', ta: 'கிரிஸ்டல் வரவேற்பு அரங்கம்', hi: 'क्रिस्टल झूमर बॉलरूम' },
    palette: ['#090b10', '#1e293b', '#b45309', '#fef08a'],
    floorColor: '#11151f',
    ambientTint: 'rgba(253, 224, 71, 0.07)',
    motif: 'chandelier',
    bokehColor: '#fef08a',
    imageUrl: '/backdrops/luxury-chandelier-ballroom.jpg',
  },
  {
    id: 'luxury-black-gold-deco',
    category: 'luxury',
    name: { en: 'Obsidian & Gold Art Deco', ta: 'கருப்பு தங்க வரவேற்பு மேடை', hi: 'ब्लैक एंड गोल्ड स्टेज' },
    palette: ['#060608', '#18181b', '#d97706', '#fde047'],
    floorColor: '#0e0e12',
    ambientTint: 'rgba(245, 158, 11, 0.07)',
    motif: 'artDeco',
    bokehColor: '#fbbf24',
    imageUrl: '/backdrops/luxury-black-gold-deco.jpg',
  },
  {
    id: 'luxury-emerald-velvet',
    category: 'luxury',
    name: { en: 'Emerald Velvet Royal Stage', ta: 'மரகத வெல்வெட் மேடை', hi: 'एमराल्ड वेलवेट रॉयल स्टेज' },
    palette: ['#031510', '#064e3b', '#059669', '#fcd34d'],
    floorColor: '#051d16',
    ambientTint: 'rgba(16, 185, 129, 0.06)',
    motif: 'pillars',
    bokehColor: '#fde68a',
    imageUrl: '/backdrops/luxury-emerald-velvet.jpg',
  },
  {
    id: 'luxury-candlelight-aisle',
    category: 'luxury',
    name: { en: 'Golden Candlelight Aisle', ta: 'தங்க மெழுகுவர்த்தி அரங்கம்', hi: 'स्वर्ण कैंडललाइट स्टेज' },
    palette: ['#120a04', '#3b1d06', '#d97706', '#fef9c3'],
    floorColor: '#1a0f06',
    ambientTint: 'rgba(251, 191, 36, 0.08)',
    motif: 'chandelier',
    bokehColor: '#fde047',
    imageUrl: '/backdrops/luxury-candlelight-aisle.jpg',
  },

  // 13-16: Destination & Outdoor
  {
    id: 'outdoor-golden-beach-sunset',
    category: 'outdoor',
    name: { en: 'Golden Hour Beach Mandap', ta: 'கடற்கரை மாலை சூரிய அஸ்தமனம்', hi: 'गोल्डन बीच सनसेट' },
    palette: ['#17152b', '#9a3412', '#f97316', '#fde047'],
    floorColor: '#3b281c',
    ambientTint: 'rgba(249, 115, 22, 0.08)',
    motif: 'horizon',
    bokehColor: '#fed7aa',
    imageUrl: '/backdrops/outdoor-golden-beach-sunset.jpg',
  },
  {
    id: 'outdoor-udaipur-lake-palace',
    category: 'outdoor',
    name: { en: 'Udaipur Lake Palace Twilight', ta: 'உதய்பூர் ஏரி அரண்மனை', hi: 'उदयपुर लेक पैलेस' },
    palette: ['#0c192c', '#1e3a8a', '#d97706', '#fde68a'],
    floorColor: '#101e33',
    ambientTint: 'rgba(59, 130, 246, 0.06)',
    motif: 'arches',
    bokehColor: '#fde047',
    imageUrl: '/backdrops/outdoor-udaipur-lake-palace.jpg',
  },
  {
    id: 'outdoor-misty-hill-garden',
    category: 'outdoor',
    name: { en: 'Misty Ooty Rose Garden', ta: 'ஊட்டி பனிமலை பூந்தோட்டம்', hi: 'मिस्टी हिल गार्डन' },
    palette: ['#0a1f1c', '#115e59', '#5eead4', '#fef9c3'],
    floorColor: '#0e2923',
    ambientTint: 'rgba(45, 212, 191, 0.05)',
    motif: 'horizon',
    bokehColor: '#ccfbf1',
    imageUrl: '/backdrops/outdoor-misty-hill-garden.jpg',
  },
  {
    id: 'outdoor-starry-fairy-woods',
    category: 'outdoor',
    name: { en: 'Starry Fairy-Light Garden', ta: 'நட்சத்திர மின்விளக்கு தோட்டம்', hi: 'स्टारी फेयरी-लाइट गार्डन' },
    palette: ['#050814', '#1e1b4b', '#6366f1', '#fef08a'],
    floorColor: '#0a0f1d',
    ambientTint: 'rgba(129, 140, 248, 0.06)',
    motif: 'fairyLights',
    bokehColor: '#fef08a',
    imageUrl: '/backdrops/outdoor-starry-fairy-woods.jpg',
  },

  // 17-20: Sangeet & Modern Studio
  {
    id: 'party-neon-sangeet-lounge',
    category: 'party',
    name: { en: 'Neon Sangeet DJ Stage', ta: 'நியான் சங்கீத் மேடை', hi: 'नियॉन संगीत स्टेज' },
    palette: ['#090418', '#4c1d95', '#ec4899', '#38bdf8'],
    floorColor: '#120829',
    ambientTint: 'rgba(236, 72, 153, 0.07)',
    motif: 'neon',
    bokehColor: '#f472b6',
    imageUrl: '/backdrops/party-neon-sangeet-lounge.jpg',
  },
  {
    id: 'party-agam-signature-gold',
    category: 'party',
    name: { en: 'AGAM Signature Gold Portrait', ta: 'அகம் பிரத்யேக தங்க ஸ்டுடியோ', hi: 'AGAM सिग्नेचर गोल्ड स्टूडियो' },
    palette: ['#09090b', '#272015', '#b45309', '#f59e0b'],
    floorColor: '#121110',
    ambientTint: 'rgba(245, 158, 11, 0.06)',
    motif: 'studio',
    bokehColor: '#fbbf24',
    imageUrl: '/backdrops/party-agam-signature-gold.jpg',
  },
  {
    id: 'party-fireworks-terrace',
    category: 'party',
    name: { en: 'Celebration Fireworks Sky', ta: 'வாணவேடிக்கை கொண்டாட்டம்', hi: 'आतिशबाज़ी सेलिब्रेशन' },
    palette: ['#040711', '#172554', '#f59e0b', '#fde047'],
    floorColor: '#0a0f1c',
    ambientTint: 'rgba(251, 191, 36, 0.07)',
    motif: 'fireworks',
    bokehColor: '#fde047',
    imageUrl: '/backdrops/party-fireworks-terrace.jpg',
  },
  {
    id: 'party-minimal-marble-luxe',
    category: 'party',
    name: { en: 'White & Gold Luxury Marble', ta: 'வெள்ளை தங்க மார்பிள் ஸ்டுடியோ', hi: 'व्हाइट गोल्ड मार्बल स्टूडियो' },
    palette: ['#1e2024', '#475569', '#e2e8f0', '#f59e0b'],
    floorColor: '#333842',
    ambientTint: 'rgba(248, 250, 252, 0.05)',
    motif: 'artDeco',
    bokehColor: '#fde68a',
    imageUrl: '/backdrops/party-minimal-marble-luxe.jpg',
  },
];

export const CUSTOM_STYLE_CHIPS = [
  { id: 'Royal Palace', label: { en: 'Royal Palace', ta: 'அரண்மனை', hi: 'शाही महल' } },
  { id: 'Floral Mandap', label: { en: 'Floral Mandap', ta: 'மலர் மண்டபம்', hi: 'फूल मंडप' } },
  { id: 'Luxury Reception', label: { en: 'Luxury Stage', ta: 'வரவேற்பு மேடை', hi: 'लक्ज़री स्टेज' } },
  { id: 'Outdoor Destination', label: { en: 'Destination', ta: 'இயற்கை வெளி', hi: 'डेस्टिनेशन' } },
  { id: 'Neon Sangeet', label: { en: 'Neon Sangeet', ta: 'நியான் சங்கீத்', hi: 'नियॉन संगीत' } },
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
 * Used both for instant thumbnail previews and as a zero-fail high-res backdrop source
 * whenever static /backdrops/*.jpg assets are not present.
 */
export function renderPresetBackdropToCanvas(preset, width = 1800, height = 1200) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(preset.id);
  const [c0, c1, c2, c3] = preset.palette;
  const minDim = Math.min(width, height);
  // Focal center positioned right behind subject's head & shoulders (no harsh floor cut line!)
  const focalY = Math.round(height * 0.44);
  const stageBaseY = Math.round(height * 0.88);

  // 1. Seamless continuous multi-stop photographic studio backdrop gradient (zero hard horizon line!)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, c0);
  bgGrad.addColorStop(0.38, c1);
  bgGrad.addColorStop(0.68, c2);
  bgGrad.addColorStop(0.88, preset.floorColor || c1);
  bgGrad.addColorStop(1, c0);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Warm/rich studio key-light halo behind subject head & torso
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

  // 3. Soft-focus Depth-of-Field Architectural & Floral Stage Elements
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
      // Shorter in the center so garlands frame around the subject's face nicely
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
    // Soft glowing studio floral halo & layered petal bokeh clouds (no harsh dots!)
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
  } else if (preset.motif === 'neon') {
    // Framed directly behind head & shoulders at focalY with rich neon bloom
    ctx.shadowColor = c2;
    ctx.shadowBlur = minDim * 0.045;
    ctx.strokeStyle = c3;
    ctx.lineWidth = Math.max(5, minDim * 0.006);
    ctx.beginPath();
    ctx.arc(width * 0.5, focalY, minDim * 0.31, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = c2;
    ctx.lineWidth = Math.max(4, minDim * 0.0045);
    ctx.beginPath();
    ctx.arc(width * 0.5, focalY, minDim * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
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

  // 4. Rich 85mm f/1.4 Optical Depth-of-Field Bokeh Orbs across full scene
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

  // 5. Smooth photographic studio vignette (no sharp lines anywhere)
  const vig = ctx.createRadialGradient(
    width * 0.5,
    focalY,
    minDim * 0.3,
    width * 0.5,
    height * 0.52,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.52)');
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
