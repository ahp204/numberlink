import { getLevelData } from './puzzleGenerator';
import { PACK_DEFINITIONS, type Language, type LevelData } from './types';

export const MAX_WORKSHEET_PUZZLES = 12;

export interface WorksheetOptions {
  packIndex: number;
  startLevel: number; // 1-based level number
  count: number; // number of puzzles (1..12)
  includeAnswers: boolean;
  lang: Language;
}

export interface WorksheetPuzzleItem {
  levelNumber: number; // 1-based
  level: LevelData;
}

export interface WorksheetGridLayout {
  cols: 1 | 2 | 3;
  rows: number;
  svgSize: number;
  compact: boolean;
}

/**
 * Computes optimal A4 portrait grid columns/rows and SVG sizing for 1..12 puzzles per page.
 */
export function getWorksheetGridLayout(count: number): WorksheetGridLayout {
  const safeCount = Math.max(1, Math.min(MAX_WORKSHEET_PUZZLES, Math.floor(count)));
  if (safeCount <= 2) {
    return { cols: 1, rows: safeCount, svgSize: 360, compact: false };
  }
  if (safeCount <= 4) {
    return { cols: 2, rows: 2, svgSize: 290, compact: false };
  }
  if (safeCount <= 6) {
    return { cols: 2, rows: 3, svgSize: 225, compact: false };
  }
  if (safeCount <= 9) {
    return { cols: 3, rows: 3, svgSize: 190, compact: true };
  }
  return { cols: 3, rows: 4, svgSize: 162, compact: true };
}

/**
 * Collects the deterministic sequence of puzzles for a printable worksheet.
 */
export function buildWorksheetPuzzles(options: WorksheetOptions): WorksheetPuzzleItem[] {
  const pack = PACK_DEFINITIONS[options.packIndex] ?? PACK_DEFINITIONS[0];
  const safeStart = Math.max(1, Math.min(pack.totalLevels, Math.floor(options.startLevel)));
  const safeCount = Math.max(1, Math.min(MAX_WORKSHEET_PUZZLES, Math.floor(options.count)));
  const items: WorksheetPuzzleItem[] = [];

  for (let i = 0; i < safeCount; i++) {
    const levelNumber = safeStart + i;
    if (levelNumber > pack.totalLevels) break;
    items.push({
      levelNumber,
      level: getLevelData(pack.id, levelNumber - 1),
    });
  }
  return items;
}

/**
 * Renders a single puzzle grid as pure black-and-white SVG where each monster color
 * (0..colors-1) is replaced by a crisp bold numeral (1..colors) inside a circled marker.
 */
export function renderPuzzleBwSvg(
  level: LevelData,
  showSolution = false,
  pixelSize = 260,
): string {
  const { size, map, solution } = level;
  const margin = 8;
  const gridPx = pixelSize - margin * 2;
  const tile = gridPx / size;
  const circleR = tile * 0.34;
  const fontSize = Math.round(tile * 0.48);

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pixelSize} ${pixelSize}" width="${pixelSize}" height="${pixelSize}" role="img" aria-label="Level ${level.levelIndex + 1} ${size}x${size} grid">`,
  );

  // Pure white backing
  parts.push(`<rect x="0" y="0" width="${pixelSize}" height="${pixelSize}" fill="#ffffff" />`);

  // Grid cells & outer border
  parts.push(
    `<rect x="${margin}" y="${margin}" width="${gridPx}" height="${gridPx}" fill="#ffffff" stroke="#000000" stroke-width="2.4" />`,
  );

  for (let i = 1; i < size; i++) {
    const pos = (margin + i * tile).toFixed(2);
    parts.push(
      `<line x1="${pos}" y1="${margin}" x2="${pos}" y2="${margin + gridPx}" stroke="#000000" stroke-width="1.1" />`,
    );
    parts.push(
      `<line x1="${margin}" y1="${pos}" x2="${margin + gridPx}" y2="${pos}" stroke="#000000" stroke-width="1.1" />`,
    );
  }

  // Optional B&W solution paths (drawn in clean dark charcoal stroke under the number circles)
  if (showSolution && solution) {
    const strokeW = Math.max(3, tile * 0.16).toFixed(2);
    for (let c = 0; c < solution.length; c++) {
      const path = solution[c];
      if (!path || path.length < 2) continue;
      const pts = path
        .map((idx) => {
          const cx = (margin + ((idx % size) + 0.5) * tile).toFixed(2);
          const cy = (margin + (Math.floor(idx / size) + 0.5) * tile).toFixed(2);
          return `${cx},${cy}`;
        })
        .join(' ');
      parts.push(
        `<polyline points="${pts}" fill="none" stroke="#555555" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round" />`,
      );
    }
  }

  // Numbered monster endpoints (color index 0 -> 1, 1 -> 2, ...)
  for (let idx = 0; idx < map.length; idx++) {
    const color = map[idx];
    if (color === -1) continue;
    const numeral = color + 1;
    const cx = (margin + ((idx % size) + 0.5) * tile).toFixed(2);
    const cy = (margin + (Math.floor(idx / size) + 0.5) * tile).toFixed(2);

    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${circleR.toFixed(2)}" fill="#ffffff" stroke="#000000" stroke-width="2.2" />`,
    );
    parts.push(
      `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${fontSize}" fill="#000000">${numeral}</text>`,
    );
  }

  parts.push('</svg>');
  return parts.join('');
}

/**
 * Generates a complete, self-contained, A4 black-and-white printable HTML worksheet
 * with circled numbers (1..N), student name/date header, instructions, and optional Answer Key page.
 */
export function buildPrintableWorksheetHtml(options: WorksheetOptions): string {
  const pack = PACK_DEFINITIONS[options.packIndex] ?? PACK_DEFINITIONS[0];
  const puzzles = buildWorksheetPuzzles(options);
  const isZh = options.lang === 'zh';

  const title = isZh
    ? `Connection 數字連線益智學習單 — ${pack.name}`
    : `Connection Number-Link Worksheet — ${pack.name}`;
  const subtitle = isZh
    ? `規則：將相同數字連成一條連續路徑，線條不可交叉，並填滿棋盤上所有格子（數字 1 ~ ${pack.colors}）。`
    : `Rules: Connect each matching pair of numbers (1–${pack.colors}) with a continuous line. Lines cannot cross, and every cell must be filled.`;
  const nameLabel = isZh ? '姓名：___________________' : 'Name: ___________________';
  const dateLabel = isZh ? '日期：_______________' : 'Date: _______________';
  const scoreLabel = isZh ? '完成時間：___________' : 'Time: ___________';
  const printBtnLabel = isZh ? '列印 / 存成 PDF' : 'Print / Save as PDF';
  const answerTitle = isZh
    ? `參考解答 — ${pack.name}`
    : `Answer Key — ${pack.name}`;

  const layout = getWorksheetGridLayout(puzzles.length);
  const { cols, svgSize, compact } = layout;

  const renderCardGrid = (showSolution: boolean) =>
    puzzles
      .map((item) => {
        const heading = compact
          ? isZh
            ? `第 ${item.levelNumber} 關（${pack.size}×${pack.size}）`
            : `Lv.${item.levelNumber} (${pack.size}×${pack.size})`
          : isZh
            ? `第 ${item.levelNumber} 關（${pack.size}×${pack.size} · 數字 1–${pack.colors}）`
            : `Level ${item.levelNumber} (${pack.size}×${pack.size} · Numbers 1–${pack.colors})`;
        return `
          <div class="puzzle-card">
            <div class="puzzle-title">${heading}</div>
            <div class="puzzle-svg">${renderPuzzleBwSvg(item.level, showSolution, svgSize)}</div>
          </div>
        `;
      })
      .join('');

  const sheetClass = compact ? 'sheet compact' : 'sheet';
  const answerSection = options.includeAnswers
    ? `
      <section class="${sheetClass} page-break">
        <header class="sheet-header">
          <h1>${answerTitle}</h1>
          <p class="subtitle">${isZh ? '灰線為參考連線路徑，所有格子皆已填滿。' : 'Reference solution paths covering 100% of grid cells.'}</p>
        </header>
        <div class="grid cols-${cols}">
          ${renderCardGrid(true)}
        </div>
      </section>
    `
    : '';

  return `<!doctype html>
<html lang="${isZh ? 'zh-Hant' : 'en'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      background: #f5f5f5;
      color: #000000;
      font-family: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", Arial, sans-serif;
    }
    .toolbar {
      max-width: 210mm;
      margin: 0 auto 14px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .print-btn {
      background: #000000;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 10px 18px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    .sheet {
      max-width: 210mm;
      min-height: 274mm;
      margin: 0 auto 20px;
      padding: 12mm 11mm;
      background: #ffffff;
      border: 1px solid #d4d4d4;
    }
    .sheet-header {
      border-bottom: 2px solid #000000;
      padding-bottom: 10px;
      margin-bottom: 16px;
    }
    .sheet.compact .sheet-header {
      padding-bottom: 6px;
      margin-bottom: 10px;
    }
    .sheet-header h1 {
      margin: 0 0 6px;
      font-size: 20px;
      letter-spacing: 0.5px;
    }
    .sheet.compact .sheet-header h1 {
      margin: 0 0 4px;
      font-size: 17px;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-size: 13px;
      margin: 8px 0 6px;
    }
    .sheet.compact .meta-row {
      font-size: 12px;
      margin: 4px 0 4px;
    }
    .subtitle {
      margin: 4px 0 0;
      font-size: 12.5px;
      line-height: 1.5;
    }
    .sheet.compact .subtitle {
      font-size: 11px;
      line-height: 1.35;
    }
    .grid {
      display: grid;
      gap: 16px 14px;
      align-items: start;
      justify-items: center;
    }
    .sheet.compact .grid {
      gap: 10px 10px;
    }
    .grid.cols-1 { grid-template-columns: 1fr; }
    .grid.cols-2 { grid-template-columns: repeat(2, 1fr); }
    .grid.cols-3 { grid-template-columns: repeat(3, 1fr); }
    .puzzle-card {
      width: 100%;
      border: 1.5px solid #000000;
      border-radius: 8px;
      padding: 10px 10px 12px;
      text-align: center;
      break-inside: avoid;
    }
    .sheet.compact .puzzle-card {
      border-width: 1.2px;
      border-radius: 6px;
      padding: 6px 6px 8px;
    }
    .puzzle-title {
      font-size: 14px;
      font-weight: 700;
      margin-bottom: 8px;
    }
    .sheet.compact .puzzle-title {
      font-size: 12px;
      margin-bottom: 4px;
    }
    .puzzle-svg svg {
      max-width: 100%;
      height: auto;
      display: block;
      margin: 0 auto;
    }
    .page-break { page-break-before: always; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { border: none; margin: 0; padding: 0; min-height: auto; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="print-btn" onclick="window.print()">${printBtnLabel}</button>
  </div>
  <section class="${sheetClass}">
    <header class="sheet-header">
      <h1>${title}</h1>
      <div class="meta-row">
        <span>${nameLabel}</span>
        <span>${dateLabel}</span>
        <span>${scoreLabel}</span>
      </div>
      <p class="subtitle">${subtitle}</p>
    </header>
    <div class="grid cols-${cols}">
      ${renderCardGrid(false)}
    </div>
  </section>
  ${answerSection}
</body>
</html>`;
}

/**
 * Renders a high-resolution A4 portrait black-and-white Canvas PNG (1240 x 1754 @ ~150 DPI)
 * for direct download and printing.
 */
export function renderWorksheetToPngDataUrl(
  options: WorksheetOptions,
  showSolution = false,
): string {
  const pack = PACK_DEFINITIONS[options.packIndex] ?? PACK_DEFINITIONS[0];
  const puzzles = buildWorksheetPuzzles(options);
  const isZh = options.lang === 'zh';

  const W = 1240;
  const H = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Pure white A4 background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const layout = getWorksheetGridLayout(puzzles.length);
  const { cols, rows, compact } = layout;

  const marginX = compact ? 58 : 76;
  let y = compact ? 58 : 76;

  // Header title
  ctx.fillStyle = '#000000';
  ctx.font = compact
    ? 'bold 30px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", Arial, sans-serif'
    : 'bold 34px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const heading = showSolution
    ? isZh
      ? `Connection 學習單解答 — ${pack.name}`
      : `Connection Answer Key — ${pack.name}`
    : isZh
      ? `Connection 數字連線益智學習單 — ${pack.name}`
      : `Connection Number-Link Worksheet — ${pack.name}`;
  ctx.fillText(heading, marginX, y);
  y += compact ? 44 : 52;

  if (!showSolution) {
    ctx.font = compact
      ? '19px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", Arial, sans-serif'
      : '21px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", Arial, sans-serif';
    ctx.fillText(isZh ? '姓名：________________' : 'Name: ________________', marginX, y);
    ctx.fillText(isZh ? '日期：_____________' : 'Date: _____________', marginX + 410, y);
    ctx.fillText(isZh ? '時間：___________' : 'Time: ___________', marginX + 790, y);
    y += compact ? 32 : 38;
  }

  ctx.font = compact
    ? '17px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", Arial, sans-serif'
    : '19px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", Arial, sans-serif';
  const ruleLine = showSolution
    ? isZh
      ? '灰線標示參考連線路徑（所有格子皆已填滿）。'
      : 'Gray lines indicate reference solution paths covering every cell.'
    : isZh
      ? `規則：將相同數字（1 ~ ${pack.colors}）連成一線，不可交叉，並填滿所有格子。`
      : `Rules: Connect matching numbers (1–${pack.colors}) without crossing lines and fill every cell.`;
  ctx.fillText(ruleLine, marginX, y);
  y += compact ? 30 : 36;

  // Divider line
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(marginX, y);
  ctx.lineTo(W - marginX, y);
  ctx.stroke();
  y += compact ? 24 : 34;

  // Grid layout for puzzle cards (1x1, 1x2, 2x2, 2x3, 3x3, or 3x4)
  const gapX = compact ? 22 : 36;
  const gapY = compact ? 20 : 34;
  const bottomMargin = compact ? 52 : 64;
  const availW = W - marginX * 2;
  const availH = H - y - bottomMargin;
  const cardW = (availW - gapX * (cols - 1)) / cols;
  const cardH = (availH - gapY * (rows - 1)) / rows;

  puzzles.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx0 = marginX + col * (cardW + gapX);
    const cy0 = y + row * (cardH + gapY);

    // Card border
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = compact ? 1.8 : 2.2;
    ctx.strokeRect(cx0, cy0, cardW, cardH);

    // Puzzle label
    ctx.fillStyle = '#000000';
    ctx.font = compact
      ? 'bold 19px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", Arial, sans-serif'
      : 'bold 23px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const lvLabel = isZh
      ? `第 ${item.levelNumber} 關（${pack.size}×${pack.size}）`
      : `Level ${item.levelNumber} (${pack.size}×${pack.size})`;
    ctx.fillText(lvLabel, cx0 + cardW / 2, cy0 + (compact ? 11 : 16));

    // Square B&W puzzle grid centered inside card
    const padX = compact ? 24 : 44;
    const labelTop = compact ? 42 : 54;
    const padBottom = compact ? 14 : 18;
    const gridMax = Math.min(cardW - padX, cardH - labelTop - padBottom);
    const gx = cx0 + (cardW - gridMax) / 2;
    const gy = cy0 + labelTop + (cardH - labelTop - padBottom - gridMax) / 2;
    const { size, map, solution } = item.level;
    const tile = gridMax / size;

    // Outer thick grid box
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = compact ? 2.4 : 3;
    ctx.strokeRect(gx, gy, gridMax, gridMax);

    // Inner thin grid lines
    ctx.lineWidth = compact ? 1.1 : 1.4;
    ctx.beginPath();
    for (let k = 1; k < size; k++) {
      ctx.moveTo(gx + k * tile, gy);
      ctx.lineTo(gx + k * tile, gy + gridMax);
      ctx.moveTo(gx, gy + k * tile);
      ctx.lineTo(gx + gridMax, gy + k * tile);
    }
    ctx.stroke();

    // Optional B&W solution paths
    if (showSolution && solution) {
      ctx.save();
      ctx.strokeStyle = '#555555';
      ctx.lineWidth = Math.max(3, tile * 0.16);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let c = 0; c < solution.length; c++) {
        const path = solution[c];
        if (!path || path.length < 2) continue;
        ctx.beginPath();
        for (let k = 0; k < path.length; k++) {
          const idx = path[k];
          const px = gx + ((idx % size) + 0.5) * tile;
          const py = gy + (Math.floor(idx / size) + 0.5) * tile;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Circled numerals 1..colors
    const circleR = tile * 0.36;
    ctx.font = `bold ${Math.max(12, Math.round(tile * 0.49))}px Arial, Helvetica, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let idx = 0; idx < map.length; idx++) {
      const color = map[idx];
      if (color === -1) continue;
      const px = gx + ((idx % size) + 0.5) * tile;
      const py = gy + (Math.floor(idx / size) + 0.5) * tile;

      ctx.beginPath();
      ctx.arc(px, py, circleR, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = compact ? 2.0 : 2.6;
      ctx.strokeStyle = '#000000';
      ctx.stroke();

      ctx.fillStyle = '#000000';
      ctx.fillText(String(color + 1), px, py + 1);
    }
  });

  return canvas.toDataURL('image/png');
}

export function triggerBlobDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function triggerDataUrlDownload(filename: string, dataUrl: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
