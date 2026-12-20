export const PRINT_PRESET_OPTIONS = [
  {
    id: '4x6_landscape',
    label: '4×6" Postcard (Landscape)',
    widthMm: 152.4,
    heightMm: 101.6,
  },
  {
    id: '4x6_portrait',
    label: '4×6" Portrait (Vertical)',
    widthMm: 101.6,
    heightMm: 152.4,
  },
  {
    id: '2x6_strip',
    label: '2×6" Classic Photo Strip',
    widthMm: 50.8,
    heightMm: 152.4,
  },
  {
    id: 'custom',
    label: 'Custom Size (mm / inches)',
    widthMm: null,
    heightMm: null,
  },
];

const CUSTOM_SIZES_STORAGE_KEY = 'agam_custom_print_sizes_v1';

export function loadCustomPrintSizes() {
  try {
    const raw = localStorage.getItem(CUSTOM_SIZES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.label === 'string' &&
        Number.isFinite(Number(item.widthMm)) &&
        Number.isFinite(Number(item.heightMm))
    );
  } catch {
    return [];
  }
}

export function saveCustomPrintSize({ label, widthMm, heightMm }) {
  const w = Number(Number(widthMm).toFixed(1));
  const h = Number(Number(heightMm).toFixed(1));
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 30 || w > 600 || h < 30 || h > 600) {
    throw new Error('Width and height must be between 30 and 600 mm.');
  }

  const trimmedLabel = (label || '').trim();
  const displayLabel =
    trimmedLabel ||
    `${(w / 25.4).toFixed(1)}" × ${(h / 25.4).toFixed(1)}" (${w}×${h} mm)`;

  const existing = loadCustomPrintSizes();
  const duplicateIdx = existing.findIndex(
    (s) => Math.abs(s.widthMm - w) < 0.2 && Math.abs(s.heightMm - h) < 0.2
  );

  let savedItem;
  let nextList;
  if (duplicateIdx >= 0) {
    savedItem = { ...existing[duplicateIdx], label: displayLabel, widthMm: w, heightMm: h };
    nextList = existing.map((item, idx) => (idx === duplicateIdx ? savedItem : item));
  } else {
    savedItem = {
      id: `saved_${Date.now()}`,
      label: displayLabel,
      widthMm: w,
      heightMm: h,
    };
    nextList = [...existing, savedItem];
  }

  try {
    localStorage.setItem(CUSTOM_SIZES_STORAGE_KEY, JSON.stringify(nextList));
  } catch {
    // Ignore storage quota errors
  }

  return { item: savedItem, list: nextList };
}

export function deleteCustomPrintSize(id) {
  const nextList = loadCustomPrintSizes().filter((item) => item.id !== id);
  try {
    localStorage.setItem(CUSTOM_SIZES_STORAGE_KEY, JSON.stringify(nextList));
  } catch {
    // Ignore storage quota errors
  }
  return nextList;
}

export function findMatchingCustomSize(widthMm, heightMm, customSizes = []) {
  const w = Number(widthMm);
  const h = Number(heightMm);
  if (!Number.isFinite(w) || !Number.isFinite(h)) return null;
  return (
    customSizes.find((s) => Math.abs(s.widthMm - w) < 0.2 && Math.abs(s.heightMm - h) < 0.2) ||
    null
  );
}

export function resolvePrintSizeMm(event = {}) {
  const preset = event?.print_preset || '4x6_landscape';
  const found = PRINT_PRESET_OPTIONS.find((p) => p.id === preset);
  if (found && found.widthMm && found.heightMm) {
    return { preset, widthMm: found.widthMm, heightMm: found.heightMm };
  }
  return {
    preset: 'custom',
    widthMm: Number(event?.print_width_mm) || 152.4,
    heightMm: Number(event?.print_height_mm) || 101.6,
  };
}

/**
 * Triggers exact borderless 300-DPI printing for 4x6", 2x6" strip, or custom physical dimensions.
 * Compatible with thermal dye-sub printers (DNP, Canon SELPHY, Epson, Citizen) and silent
 * kiosk printing when Chrome/Edge is launched with `--kiosk-printing`.
 */
export function printBoothPhoto({ imageSrc, event = {}, copies = 1, fitMode = 'cover' }) {
  return new Promise((resolve) => {
    const { preset, widthMm, heightMm } = resolvePrintSizeMm(event);
    const safeCopies = Math.min(999, Math.max(1, Math.floor(Number(copies) || 1)));
    const safeFit = fitMode === 'contain' ? 'contain' : 'cover';

    const existing = document.getElementById('agam-kiosk-print-frame');
    if (existing) existing.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'agam-kiosk-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const pagesHtml = Array.from({ length: safeCopies })
      .map(() => {
        if (preset === '2x6_strip') {
          return `
            <div class="sheet strip-sheet">
              <img src="${imageSrc}" alt="" />
              <img src="${imageSrc}" alt="" />
              <div class="strip-brand">${(event?.title || 'AGAM STUDIO').replace(/[<>&"]/g, '')}</div>
            </div>
          `;
        }
        return `
          <div class="sheet">
            <img src="${imageSrc}" alt="" />
          </div>
        `;
      })
      .join('');

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>AGAM Photo Print</title>
  <style>
    @page {
      size: ${widthMm}mm ${heightMm}mm;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    html, body {
      width: ${widthMm}mm;
      background: #000;
    }
    .sheet {
      width: ${widthMm}mm;
      height: ${heightMm}mm;
      overflow: hidden;
      page-break-after: always;
      break-after: page;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #09090b;
    }
    .sheet:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .sheet img {
      width: 100%;
      height: 100%;
      object-fit: ${safeFit};
      display: block;
    }
    .strip-sheet {
      flex-direction: column;
      justify-content: space-between;
      padding: 3mm;
      gap: 2.5mm;
    }
    .strip-sheet img {
      width: 100%;
      height: 44%;
      border-radius: 1.2mm;
    }
    .strip-brand {
      color: #f59e0b;
      font: 700 8pt system-ui, sans-serif;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      text-align: center;
      padding-bottom: 1mm;
    }
  </style>
</head>
<body>${pagesHtml}</body>
</html>`);
    doc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } finally {
        setTimeout(() => {
          resolve();
        }, 600);
      }
    };

    const imgs = Array.from(doc.images || []);
    if (imgs.length === 0) {
      triggerPrint();
      return;
    }

    let loaded = 0;
    const onImgDone = () => {
      loaded += 1;
      if (loaded >= imgs.length) {
        setTimeout(triggerPrint, 120);
      }
    };
    imgs.forEach((img) => {
      if (img.complete) onImgDone();
      else {
        img.onload = onImgDone;
        img.onerror = onImgDone;
      }
    });
  });
}
