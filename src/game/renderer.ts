import { MONSTER_COLORS } from './types';

export interface Snowflake {
  x: number;
  y: number;
  r: number;
  speed: number;
  angle: number;
  dAngle: number;
  alpha: number;
}

export interface MonsterAnimState {
  cellIndex: number;
  color: number;
  eyeScaleL: number;
  eyeScaleR: number;
  pupilX: number;
  pupilY: number;
  targetPupilX: number;
  targetPupilY: number;
  blinkTimer: number;
  blinkAmount: number; // 0 = open, 1 = closed
  glanceCooldown: number;
  appearDelay: number;
  appearProgress: number;
  celebrateTime: number; // -1 when idle, >= 0 during squash-stretch celebration
}

export function createSnowflakes(count: number): Snowflake[] {
  const flakes: Snowflake[] = [];
  for (let i = 0; i < count; i++) {
    flakes.push({
      x: Math.random(),
      y: Math.random(),
      r: 3 + Math.random() * 9,
      speed: 0.015 + Math.random() * 0.03,
      angle: Math.random() * Math.PI * 2,
      dAngle: (Math.random() - 0.5) * 1.4,
      alpha: 0.2 + Math.random() * 0.55,
    });
  }
  return flakes;
}

/**
 * Draws the dark rotating 16-ray starburst menu background matching MenuBG.
 */
export function drawMenuBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rotationRad: number,
): void {
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.3;
  const radius = Math.hypot(w, h) * 1.25;
  const rayCount = 16;
  const step = (Math.PI * 2) / rayCount;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotationRad);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';

  for (let i = 0; i < rayCount; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.35;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
    ctx.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws a pine tree silhouette on snowy hills for the Winter gameplay scene.
 */
function drawPineTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  tiltRad: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tiltRad);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;

  // Trunk
  ctx.fillRect(-3.5, -14, 7, 18);

  // 3 layered foliage tiers
  const tiers = [
    { topY: -78, botY: -46, halfW: 16 },
    { topY: -60, botY: -28, halfW: 22 },
    { topY: -42, botY: -10, halfW: 28 },
  ];
  for (const t of tiers) {
    ctx.beginPath();
    ctx.moveTo(0, t.topY);
    ctx.lineTo(t.halfW, t.botY);
    ctx.lineTo(-t.halfW, t.botY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

let winterCacheCanvas: HTMLCanvasElement | null = null;
let winterCacheW = 0;
let winterCacheH = 0;

/** Evaluates a quadratic Bezier curve at parameter t in [0, 1]. */
function quadPoint(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number,
): { x: number; y: number } {
  const mt = 1 - t;
  return {
    x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
  };
}

function renderStaticWinterBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Deep winter sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0, '#073678');
  skyGrad.addColorStop(0.55, '#1264bd');
  skyGrad.addColorStop(0.88, '#28a0e6');
  skyGrad.addColorStop(1, '#43d2f7');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  const baseScale = Math.min(w / 1440, h / 900);

  // Hill geometry definitions
  const leftHill = { x0: -w * 0.04, y0: h, cx: w * 0.12, cy: h * 0.02, x1: w * 0.34, y1: h };
  const rightHill = { x0: w * 0.68, y0: h, cx: w * 0.89, cy: h * 0.14, x1: w * 1.05, y1: h };
  const centerHill = { x0: w * 0.22, y0: h, cx: w * 0.48, cy: h * 0.32, x1: w * 0.78, y1: h };

  // Trees planted along the exact hill ridges (drawn behind the foreground snow crest so trunks root cleanly)
  const lt1 = quadPoint(leftHill.x0, leftHill.y0, leftHill.cx, leftHill.cy, leftHill.x1, leftHill.y1, 0.32);
  const lt2 = quadPoint(leftHill.x0, leftHill.y0, leftHill.cx, leftHill.cy, leftHill.x1, leftHill.y1, 0.44);
  const lt3 = quadPoint(leftHill.x0, leftHill.y0, leftHill.cx, leftHill.cy, leftHill.x1, leftHill.y1, 0.62);
  const lt4 = quadPoint(leftHill.x0, leftHill.y0, leftHill.cx, leftHill.cy, leftHill.x1, leftHill.y1, 0.72);
  drawPineTree(ctx, lt1.x, lt1.y + 12 * baseScale, 0.9 * baseScale, -0.26, '#0d3a57');
  drawPineTree(ctx, lt2.x, lt2.y + 10 * baseScale, 1.32 * baseScale, -0.14, '#0b3552');
  drawPineTree(ctx, lt3.x, lt3.y + 10 * baseScale, 1.12 * baseScale, 0.12, '#0d3e5e');
  drawPineTree(ctx, lt4.x, lt4.y + 12 * baseScale, 0.88 * baseScale, 0.2, '#0b3552');

  const rt1 = quadPoint(rightHill.x0, rightHill.y0, rightHill.cx, rightHill.cy, rightHill.x1, rightHill.y1, 0.36);
  const rt2 = quadPoint(rightHill.x0, rightHill.y0, rightHill.cx, rightHill.cy, rightHill.x1, rightHill.y1, 0.56);
  const rt3 = quadPoint(rightHill.x0, rightHill.y0, rightHill.cx, rightHill.cy, rightHill.x1, rightHill.y1, 0.72);
  drawPineTree(ctx, rt1.x, rt1.y + 12 * baseScale, 0.92 * baseScale, -0.18, '#0d3e5e');
  drawPineTree(ctx, rt2.x, rt2.y + 10 * baseScale, 1.24 * baseScale, 0.08, '#0b3552');
  drawPineTree(ctx, rt3.x, rt3.y + 12 * baseScale, 0.95 * baseScale, 0.22, '#0d3a57');

  // Center-back snowy mound (behind board)
  const centerHillGrad = ctx.createLinearGradient(0, h * 0.55, 0, h);
  centerHillGrad.addColorStop(0, '#c6c0dc');
  centerHillGrad.addColorStop(1, '#9f96bf');
  ctx.fillStyle = centerHillGrad;
  ctx.beginPath();
  ctx.moveTo(centerHill.x0, centerHill.y0);
  ctx.quadraticCurveTo(centerHill.cx, centerHill.cy, centerHill.x1, centerHill.y1);
  ctx.closePath();
  ctx.fill();

  // Left foreground snowy hill
  const leftHillGrad = ctx.createLinearGradient(0, h * 0.38, w * 0.28, h);
  leftHillGrad.addColorStop(0, '#f3eefc');
  leftHillGrad.addColorStop(0.55, '#dcd2ee');
  leftHillGrad.addColorStop(1, '#beb2d6');
  ctx.fillStyle = leftHillGrad;
  ctx.beginPath();
  ctx.moveTo(leftHill.x0, leftHill.y0);
  ctx.quadraticCurveTo(leftHill.cx, leftHill.cy, leftHill.x1, leftHill.y1);
  ctx.closePath();
  ctx.fill();

  // Right foreground snowy hill
  const rightHillGrad = ctx.createLinearGradient(w * 0.7, h * 0.42, w, h);
  rightHillGrad.addColorStop(0, '#f3eefc');
  rightHillGrad.addColorStop(0.55, '#dcd2ee');
  rightHillGrad.addColorStop(1, '#beb2d6');
  ctx.fillStyle = rightHillGrad;
  ctx.beginPath();
  ctx.moveTo(rightHill.x0, rightHill.y0);
  ctx.quadraticCurveTo(rightHill.cx, rightHill.cy, rightHill.x1, rightHill.y1);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws the winter snowy hill backdrop matching ref-level-1.png using a cached offscreen
 * layer so 60fps rendering stays super light on software Canvas2D.
 */
export function drawWinterBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  snowflakes: Snowflake[],
): void {
  const rw = Math.max(1, Math.round(w));
  const rh = Math.max(1, Math.round(h));

  if (!winterCacheCanvas || winterCacheW !== rw || winterCacheH !== rh) {
    winterCacheCanvas = document.createElement('canvas');
    winterCacheCanvas.width = rw;
    winterCacheCanvas.height = rh;
    winterCacheW = rw;
    winterCacheH = rh;
    const cacheCtx = winterCacheCanvas.getContext('2d');
    if (cacheCtx) {
      renderStaticWinterBackdrop(cacheCtx, rw, rh);
    }
  }

  ctx.drawImage(winterCacheCanvas, 0, 0, w, h);

  // Soft snow bokeh particles
  const baseScale = Math.max(0.65, Math.min(w / 1440, h / 900));
  for (let i = 0; i < snowflakes.length; i++) {
    const f = snowflakes[i];
    const px = f.x * w;
    const py = f.y * h;
    ctx.beginPath();
    ctx.arc(px, py, f.r * baseScale, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha.toFixed(2)})`;
    ctx.fill();
  }
}

/**
 * Draws the spiky fuzzy monster silhouette used both on the grid and inside the Connection logo.
 */
export function drawSpikyMonster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colorHex: string,
  eyeScaleL: number,
  eyeScaleR: number,
  pupilX: number,
  pupilY: number,
  blinkAmount: number,
  scaleX = 1,
  scaleY = 1,
): void {
  if (scaleX <= 0.01 || scaleY <= 0.01) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleX, scaleY);

  // 12-spike organic monster body
  const spikes = 12;
  const outerR = radius * 1.06;
  const innerR = radius * 0.81;

  ctx.beginPath();
  for (let i = 0; i < spikes; i++) {
    const aPeak = (i / spikes) * Math.PI * 2 - Math.PI / 2;
    const aValley = ((i + 0.5) / spikes) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(aPeak) * outerR;
    const py = Math.sin(aPeak) * outerR;
    const vx = Math.cos(aValley) * innerR;
    const vy = Math.sin(aValley) * innerR;

    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
    const midAngle = aPeak + (aValley - aPeak) * 0.55;
    ctx.quadraticCurveTo(
      Math.cos(midAngle) * (innerR * 0.97),
      Math.sin(midAngle) * (innerR * 0.97),
      vx,
      vy,
    );
  }
  ctx.closePath();

  ctx.fillStyle = colorHex;
  ctx.fill();

  ctx.lineWidth = Math.max(1.2, radius * 0.045);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.stroke();

  // Draw Left & Right expressive eyes
  const eyeOffsetX = radius * 0.34;
  const eyeOffsetY = -radius * 0.14;
  const baseEyeR = radius * 0.34;

  const eyes = [
    { ex: -eyeOffsetX, ey: eyeOffsetY, r: baseEyeR * eyeScaleL },
    { ex: eyeOffsetX, ey: eyeOffsetY, r: baseEyeR * eyeScaleR },
  ];

  const openFactor = Math.max(0.14, 1 - blinkAmount * 0.86);

  for (const eye of eyes) {
    ctx.save();
    ctx.translate(eye.ex, eye.ey);
    ctx.scale(1, openFactor);

    ctx.beginPath();
    ctx.arc(0, eye.r * 0.08, eye.r * 1.04, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, eye.r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, eye.r * 0.11);
    ctx.strokeStyle = '#1f2937';
    ctx.stroke();

    const maxOffset = eye.r * 0.42;
    const dotX = pupilX * maxOffset;
    const dotY = pupilY * maxOffset;
    const dotR = eye.r * 0.33;

    ctx.beginPath();
    ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
    ctx.fillStyle = '#111111';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(dotX - dotR * 0.28, dotY - dotR * 0.28, dotR * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws the iconic "Connection" logo with bold white letters, chunky blue outline,
 * two spiky lime-green monster 'o's, and the bright green U-pipe connecting them underneath.
 */
export function drawConnectionLogo(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  scale: number,
  scaleXMod: number,
  mouseOffsetX: number,
  mouseOffsetY: number,
): void {
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(scale * 1.12 * scaleXMod, scale * 1.12);

  const m1x = -205;
  const m2x = 220;
  const my = -6;
  const mRadius = 56;
  const pipeY = 90;

  // Connecting lime-green U-pipe underneath both green monsters
  ctx.save();
  ctx.strokeStyle = '#62cb04';
  ctx.lineWidth = 22;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  ctx.moveTo(m1x, my + 34);
  ctx.lineTo(m1x, pipeY);
  ctx.lineTo(m2x, pipeY);
  ctx.lineTo(m2x, my + 34);
  ctx.stroke();
  ctx.restore();

  // Bold chunky rounded typography with thick deep-blue outline
  ctx.font = '900 132px "Trebuchet MS", "Arial Rounded MT Bold", "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawOutlinedText = (txt: string, tx: number, ty: number) => {
    ctx.lineWidth = 28;
    ctx.strokeStyle = '#094a9c';
    ctx.strokeText(txt, tx, ty);

    ctx.lineWidth = 10;
    ctx.strokeStyle = '#0d5cc2';
    ctx.strokeText(txt, tx, ty);

    ctx.fillStyle = '#ffffff';
    ctx.fillText(txt, tx, ty);
  };

  drawOutlinedText('C', -288, -10);
  drawOutlinedText('nnecti', 8, -8);
  drawOutlinedText('n', 300, -4);

  const dist = Math.hypot(mouseOffsetX, mouseOffsetY) || 1;
  const px = Math.max(-1, Math.min(1, mouseOffsetX / Math.max(220, dist)));
  const py = Math.max(-1, Math.min(1, mouseOffsetY / Math.max(220, dist)));

  for (const mx of [m1x, m2x]) {
    ctx.beginPath();
    ctx.arc(mx, my, mRadius * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = '#094a9c';
    ctx.fill();
  }

  drawSpikyMonster(ctx, m1x, my, mRadius, '#62cb04', 0.92, 0.88, px * 0.5, py * 0.5, 0);
  drawSpikyMonster(ctx, m2x, my, mRadius, '#62cb04', 0.95, 0.95, px * 0.5, py * 0.5, 0);

  ctx.restore();
}

/**
 * Draws a crisp 5-pointed star (gold glossy or dark gray socket).
 */
export function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  filled: boolean,
  scale = 1,
  alpha = 1,
): void {
  if (alpha <= 0.01 || scale <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const innerR = outerR * 0.46;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  if (filled) {
    const grad = ctx.createLinearGradient(0, -outerR, 0, outerR);
    grad.addColorStop(0, '#fff380');
    grad.addColorStop(0.45, '#ffbe0b');
    grad.addColorStop(1, '#d97706');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, outerR * 0.08);
    ctx.strokeStyle = '#92400e';
    ctx.stroke();
  } else {
    const grad = ctx.createLinearGradient(0, -outerR, 0, outerR);
    grad.addColorStop(0, '#9ca3af');
    grad.addColorStop(1, '#4b5563');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = Math.max(1, outerR * 0.06);
    ctx.strokeStyle = '#1f2937';
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws the centered square game board, colored pipes, and animated eye-tracking monsters.
 */
export function drawGameBoard(
  ctx: CanvasRenderingContext2D,
  boardX: number,
  boardY: number,
  boardPx: number,
  size: number,
  paths: readonly number[][],
  monsters: MonsterAnimState[],
): void {
  const tile = boardPx / size;
  const pad = tile * 0.12;

  // Semi-transparent black backing rectangle matching View.cont
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fillRect(boardX - pad, boardY - pad, boardPx + pad * 2, boardPx + pad * 2);

  // Crisp white grid lines
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, tile * 0.025);
  ctx.beginPath();
  for (let i = 0; i <= size; i++) {
    const offset = i * tile;
    ctx.moveTo(boardX + offset, boardY);
    ctx.lineTo(boardX + offset, boardY + boardPx);
    ctx.moveTo(boardX, boardY + offset);
    ctx.lineTo(boardX + boardPx, boardY + offset);
  }
  ctx.stroke();

  // Draw connection pipes
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = tile * 0.25;

  for (let c = 0; c < paths.length; c++) {
    const path = paths[c];
    if (path.length < 2) continue;
    ctx.strokeStyle = MONSTER_COLORS[c % MONSTER_COLORS.length];
    ctx.beginPath();
    for (let k = 0; k < path.length; k++) {
      const idx = path[k];
      const cx = boardX + (idx % size + 0.5) * tile;
      const cy = boardY + (Math.floor(idx / size) + 0.5) * tile;
      if (k === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Draw animated eye-tracking monsters on top of pipes
  const monsterRadius = tile * 0.36;
  for (let i = 0; i < monsters.length; i++) {
    const m = monsters[i];
    const cx = boardX + (m.cellIndex % size + 0.5) * tile;
    const cy = boardY + (Math.floor(m.cellIndex / size) + 0.5) * tile;

    // Compute elastic appear scale
    let sx = m.appearProgress;
    let sy = m.appearProgress;

    // Apply squash-and-stretch celebration wave when connected
    if (m.celebrateTime >= 0) {
      const t = m.celebrateTime;
      if (t < 0.26) {
        const p = Math.sin((t / 0.26) * Math.PI * 0.5);
        sx *= 1 + 0.3 * p;
        sy *= 1 - 0.3 * p;
      } else if (t < 0.48) {
        const p = (t - 0.26) / 0.22;
        sx *= 1.3 - 0.6 * p;
        sy *= 0.7 + 0.6 * p;
      } else if (t < 0.92) {
        const p = (t - 0.48) / 0.44;
        const elastic = Math.exp(-5 * p) * Math.cos(p * Math.PI * 2.5);
        sx *= 1 - 0.3 * elastic;
        sy *= 1 + 0.3 * elastic;
      }
    }

    drawSpikyMonster(
      ctx,
      cx,
      cy,
      monsterRadius,
      MONSTER_COLORS[m.color % MONSTER_COLORS.length],
      m.eyeScaleL,
      m.eyeScaleR,
      m.pupilX,
      m.pupilY,
      m.blinkAmount,
      sx,
      sy,
    );
  }
}
