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
  const horizonY = Math.round(height * 0.74);

  // 1. Deep atmospheric radial & vertical sky/wall backdrop
  const wallGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  wallGrad.addColorStop(0, c0);
  wallGrad.addColorStop(0.55, c1);
  wallGrad.addColorStop(1, c2);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, horizonY);

  // Center warm studio key-light glow behind subjects
  const centerGlow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    width * 0.04,
    width * 0.5,
    height * 0.42,
    width * 0.62
  );
  centerGlow.addColorStop(0, `${c3}55`);
  centerGlow.addColorStop(0.45, `${c2}33`);
  centerGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, width, height);

  // 2. Ground floor plane with glossy stage reflection
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  floorGrad.addColorStop(0, preset.floorColor || c0);
  floorGrad.addColorStop(0.35, c0);
  floorGrad.addColorStop(1, '#040406');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Subtle floor specular highlight
  const floorSheen = ctx.createRadialGradient(
    width * 0.5,
    horizonY,
    width * 0.02,
    width * 0.5,
    horizonY + (height - horizonY) * 0.4,
    width * 0.48
  );
  floorSheen.addColorStop(0, `${c3}30`);
  floorSheen.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = floorSheen;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Horizon trim line
  ctx.strokeStyle = `${c3}44`;
  ctx.lineWidth = Math.max(2, width * 0.0018);
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(width, horizonY);
  ctx.stroke();

  // 3. Architectural / Wedding Stage Motifs
  ctx.save();
  if (preset.motif === 'arches' || preset.motif === 'temple') {
    const archCount = 3;
    ctx.strokeStyle = `${c3}66`;
    ctx.lineWidth = Math.max(3, width * 0.003);
    for (let i = 0; i < archCount; i += 1) {
      const cx = width * (0.2 + i * 0.3);
      const archW = i === 1 ? width * 0.34 : width * 0.22;
      const topY = i === 1 ? height * 0.12 : height * 0.2;
      ctx.beginPath();
      ctx.moveTo(cx - archW / 2, horizonY);
      ctx.lineTo(cx - archW / 2, topY + archW * 0.35);
      ctx.quadraticCurveTo(cx, topY - archW * 0.15, cx + archW / 2, topY + archW * 0.35);
      ctx.lineTo(cx + archW / 2, horizonY);
      ctx.stroke();
    }
  } else if (preset.motif === 'garlands' || preset.motif === 'fairyLights') {
    const strands = 14;
    for (let i = 0; i < strands; i += 1) {
      const x = (width / (strands + 1)) * (i + 1);
      const len = height * (0.35 + (i % 3) * 0.08);
      ctx.strokeStyle = `${c3}55`;
      ctx.lineWidth = Math.max(2, width * 0.002);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, len);
      ctx.stroke();
      for (let y = height * 0.04; y < len; y += height * 0.045) {
        ctx.fillStyle = `${preset.bokehColor}aa`;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(3, width * 0.004), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (preset.motif === 'floralArch') {
    const cx = width * 0.5;
    const cy = horizonY;
    const rx = width * 0.34;
    const ry = height * 0.56;
    for (let a = Math.PI; a <= Math.PI * 2; a += 0.07) {
      const fx = cx + Math.cos(a) * rx;
      const fy = cy + Math.sin(a) * ry;
      const r = width * (0.018 + rand() * 0.016);
      ctx.fillStyle = rand() > 0.4 ? `${c2}aa` : `${c3}bb`;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (preset.motif === 'artDeco' || preset.motif === 'pillars') {
    ctx.strokeStyle = `${c3}50`;
    ctx.lineWidth = Math.max(2, width * 0.0022);
    const inset = width * 0.06;
    ctx.strokeRect(inset, height * 0.08, width - inset * 2, horizonY - height * 0.08);
    ctx.strokeRect(inset * 1.4, height * 0.12, width - inset * 2.8, horizonY - height * 0.12);
  } else if (preset.motif === 'neon') {
    ctx.shadowColor = c2;
    ctx.shadowBlur = width * 0.025;
    ctx.strokeStyle = c3;
    ctx.lineWidth = Math.max(4, width * 0.004);
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.4, Math.min(width, height) * 0.27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = c2;
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.4, Math.min(width, height) * 0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.restore();

  // 4. Optical Depth-of-Field Bokeh Orbs (photographic lens aesthetic)
  const orbCount = 46;
  for (let i = 0; i < orbCount; i += 1) {
    const x = rand() * width;
    const y = rand() * (horizonY * 0.96);
    const radius = width * (0.006 + rand() * 0.032);
    const alpha = 0.08 + rand() * 0.28;
    const orbGrad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    orbGrad.addColorStop(0, `${preset.bokehColor}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`);
    orbGrad.addColorStop(0.7, `${c3}${Math.round(alpha * 140).toString(16).padStart(2, '0')}`);
    orbGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Soft studio edge vignette to draw focus to subjects
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    width * 0.28,
    width * 0.5,
    height * 0.5,
    width * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.48)');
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
