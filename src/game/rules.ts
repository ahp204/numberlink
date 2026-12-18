import { PACK_DEFINITIONS, STORAGE_KEY, type UserProgressData } from './types';

/**
 * Exact star rating formula from Connection:
 * ratio = seconds / (size * size - 2 * colors)
 * < 0.8 => 3 stars, < 1.0 => 2 stars, < 1.5 => 1 star, otherwise 0 stars.
 */
export function getStars(seconds: number, size: number, colors: number): number {
  const denom = Math.max(1, size * size - 2 * colors);
  const ratio = seconds / denom;
  if (ratio < 0.8) return 3;
  if (ratio < 1.0) return 2;
  if (ratio < 1.5) return 1;
  return 0;
}

/**
 * Pure flow-board state model implementing Connection's exact drawing,
 * backtracking, intersection-trimming, and 100%-coverage completion rules.
 */
export class FlowBoardModel {
  readonly size: number;
  readonly colors: number;
  readonly map: readonly number[];

  drawing = false;
  paths: number[][];
  curc = -1;
  curpos = -1;
  private changed = false;
  private newPath = false;

  constructor(size: number, colors: number, map: readonly number[]) {
    this.size = size;
    this.colors = colors;
    this.map = map;
    this.paths = Array.from({ length: colors }, () => []);
  }

  /** Returns true if every color pair is connected from one endpoint to the other. */
  isConnected(): boolean {
    for (let c = 0; c < this.colors; c++) {
      const path = this.paths[c];
      if (path.length < 2) return false;
      const start = path[0];
      const end = path[path.length - 1];
      if (start === end) return false;
      if (this.map[start] !== c || this.map[end] !== c) return false;
    }
    return true;
  }

  /** Returns true if every single cell on the board is occupied by a path AND all pairs are connected. */
  isComplete(): boolean {
    let total = 0;
    for (let c = 0; c < this.colors; c++) {
      total += this.paths[c].length;
    }
    return total === this.size * this.size && this.isConnected();
  }

  consumeChanged(): boolean {
    const was = this.changed;
    this.changed = false;
    return was;
  }

  consumeNewPath(): boolean {
    const was = this.newPath;
    this.newPath = false;
    return was;
  }

  startPath(col: number, row: number): void {
    if (col < 0 || row < 0 || col >= this.size || row >= this.size) return;
    const idx = row * this.size + col;
    this.curpos = idx;
    this.changed = true;

    if (this.map[idx] !== -1) {
      this.curc = this.map[idx];
      this.paths[this.curc] = [idx];
      this.drawing = true;
      return;
    }

    for (let c = 0; c < this.paths.length; c++) {
      const pos = this.paths[c].indexOf(idx);
      if (pos > -1) {
        this.curc = c;
        this.paths[c] = this.paths[c].slice(0, pos + 1);
        this.drawing = true;
        return;
      }
    }
  }

  /**
   * Moves the active drawing head to (col, row).
   * Handles orthogonal adjacency (preventing row-wrap bugs when moving left/right across edges).
   */
  moveTo(col: number, row: number): void {
    if (!this.drawing || this.curc < 0) return;
    if (col < 0 || row < 0 || col >= this.size || row >= this.size) return;

    const idx = row * this.size + col;
    const prev = this.curpos;
    if (idx === prev) return;

    const prevCol = prev % this.size;
    const prevRow = Math.floor(prev / this.size);
    const manhattan = Math.abs(col - prevCol) + Math.abs(row - prevRow);
    if (manhattan !== 1) return;

    if (this.map[idx] === -1) {
      this.curpos = idx;
      this.changed = true;

      for (let c = 0; c < this.colors; c++) {
        const hit = this.paths[c].indexOf(idx);
        if (hit > -1) {
          this.paths[c] = this.paths[c].slice(0, hit);
          break;
        }
      }
      this.paths[this.curc].push(idx);
    } else if (this.map[idx] === this.curc) {
      this.curpos = idx;
      this.changed = true;
      if (this.paths[this.curc][0] === idx) {
        this.paths[this.curc] = [idx];
      } else {
        this.paths[this.curc].push(idx);
        this.endPath();
        this.newPath = true;
      }
    }
  }

  endPath(): void {
    this.drawing = false;
  }

  getFilledCellCount(): number {
    let total = 0;
    for (let c = 0; c < this.colors; c++) {
      total += this.paths[c].length;
    }
    return total;
  }

  getConnectedPairCount(): number {
    let count = 0;
    for (let c = 0; c < this.colors; c++) {
      const p = this.paths[c];
      if (p.length >= 2 && p[0] !== p[p.length - 1] && this.map[p[0]] === c && this.map[p[p.length - 1]] === c) {
        count++;
      }
    }
    return count;
  }
}

export function createDefaultProgress(): UserProgressData {
  return {
    scores: PACK_DEFINITIONS.map(() => []),
    unlocked: 99999999,
    utime: Date.now(),
  };
}

export function loadUserProgress(): UserProgressData {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<UserProgressData>;
    const scores = Array.isArray(parsed.scores) ? parsed.scores.map((arr) => (Array.isArray(arr) ? [...arr] : [])) : [];
    while (scores.length > PACK_DEFINITIONS.length) scores.shift();
    while (scores.length < PACK_DEFINITIONS.length) scores.push([]);
    return {
      scores,
      unlocked: 99999999,
      utime: typeof parsed.utime === 'number' ? parsed.utime : Date.now(),
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveUserProgress(data: UserProgressData): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota or sandbox errors
  }
}

export function recordLevelCompletion(
  progress: UserProgressData,
  packIndex: number,
  levelIndex: number,
  seconds: number,
): UserProgressData {
  const rounded = Math.max(0.01, Math.round(seconds * 100) / 100);
  const nextScores = progress.scores.map((arr) => [...arr]);
  while (nextScores.length <= packIndex) {
    nextScores.push([]);
  }
  const existing = nextScores[packIndex][levelIndex];
  nextScores[packIndex][levelIndex] =
    typeof existing === 'number' && existing > 0 ? Math.min(existing, rounded) : rounded;

  return {
    ...progress,
    scores: nextScores,
  };
}
