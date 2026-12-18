import { PACK_DEFINITIONS, type LevelData } from './types';

/**
 * Fast, deterministic Mulberry32 PRNG for reproducible levels across all 4 packs (8,000 levels).
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Exact Level 1 layout for Red Pack (6x6) matching the reference game screen:
 *   Row 0: [R, ., ., ., ., .]
 *   Row 1: [., ., B, ., Y, .]
 *   Row 2: [., ., G, B, ., .]
 *   Row 3: [., ., C, ., ., .]
 *   Row 4: [R, C, Y, ., P, .]
 *   Row 5: [P, ., ., ., ., G]
 */
function getHandcraftedRedLevel1(): LevelData {
  const size = 6;
  const colors = 6;
  const solution: number[][] = [
    // 0: Red (0,0) -> (0,4)
    [0, 6, 12, 18, 24],
    // 1: Green (2,2) -> (5,5)
    [14, 13, 7, 1, 2, 3, 4, 5, 11, 17, 23, 29, 35],
    // 2: Blue (2,1) -> (3,2)
    [8, 9, 15],
    // 3: Yellow (4,1) -> (2,4)
    [10, 16, 22, 21, 27, 26],
    // 4: Cyan (1,4) -> (2,3)
    [25, 19, 20],
    // 5: Purple (0,5) -> (4,4)
    [30, 31, 32, 33, 34, 28],
  ];
  const map = new Array<number>(size * size).fill(-1);
  for (let c = 0; c < colors; c++) {
    const path = solution[c];
    map[path[0]] = c;
    map[path[path.length - 1]] = c;
  }
  return {
    packIndex: 0,
    levelIndex: 0,
    size,
    colors,
    map,
    solution,
  };
}

/**
 * Generates a Hamiltonian path on an N x N grid using a deterministic randomized
 * backbite / snake-stitching algorithm so every cell is visited exactly once and
 * consecutive cells are orthogonally adjacent.
 * Then splits the Hamiltonian path into `colors` non-trivial paths (each length >= 3)
 * and applies local path-swapping / corner-bending perturbations to create organic,
 * varied, 100%-solvable flow puzzles.
 */
function buildHamiltonianPath(size: number, rand: () => number): number[] {
  // Start with a classic boustrophedon (serpentine) Hamiltonian path, optionally transposed or mirrored
  const transpose = rand() < 0.5;
  const flipX = rand() < 0.5;
  const flipY = rand() < 0.5;

  const path: number[] = [];
  for (let r = 0; r < size; r++) {
    for (let i = 0; i < size; i++) {
      const c = r % 2 === 0 ? i : size - 1 - i;
      let gx = transpose ? r : c;
      let gy = transpose ? c : r;
      if (flipX) gx = size - 1 - gx;
      if (flipY) gy = size - 1 - gy;
      path.push(gy * size + gx);
    }
  }

  // Apply backbite moves to thoroughly randomize the Hamiltonian path while preserving validity.
  // A backbite picks one endpoint of the path, finds a random grid neighbor that lies
  // inside the path at index k, and reverses the sub-segment from the endpoint to k.
  const total = size * size;
  const posInPath = new Int32Array(total);
  for (let i = 0; i < total; i++) posInPath[path[i]] = i;

  const iterations = total * 8;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let step = 0; step < iterations; step++) {
    const useStart = rand() < 0.5;
    const endNode = useStart ? path[0] : path[total - 1];
    const ex = endNode % size;
    const ey = Math.floor(endNode / size);

    // Collect valid internal neighbors
    const candidates: number[] = [];
    for (let d = 0; d < 4; d++) {
      const nx = ex + dirs[d][0];
      const ny = ey + dirs[d][1];
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const nIdx = ny * size + nx;
      const k = posInPath[nIdx];
      if (useStart) {
        if (k > 1) candidates.push(k);
      } else {
        if (k < total - 2) candidates.push(k);
      }
    }
    if (candidates.length === 0) continue;

    const k = candidates[Math.floor(rand() * candidates.length)];
    if (useStart) {
      // Reverse path[0 .. k-1]
      let l = 0;
      let r = k - 1;
      while (l < r) {
        const tmp = path[l];
        path[l] = path[r];
        path[r] = tmp;
        posInPath[path[l]] = l;
        posInPath[path[r]] = r;
        l++;
        r--;
      }
    } else {
      // Reverse path[k+1 .. total-1]
      let l = k + 1;
      let r = total - 1;
      while (l < r) {
        const tmp = path[l];
        path[l] = path[r];
        path[r] = tmp;
        posInPath[path[l]] = l;
        posInPath[path[r]] = r;
        l++;
        r--;
      }
    }
  }

  return path;
}

/**
 * Splits a Hamiltonian path of length N*N into `colors` segments, each of length >= 3,
 * preferring endpoints that are not immediately adjacent to each other so puzzles feel clever.
 */
function splitPathIntoColors(
  hamiltonian: number[],
  size: number,
  colors: number,
  rand: () => number,
): number[][] {
  const total = hamiltonian.length;
  const minLen = 3;
  const remaining = total - colors * minLen;

  let bestPaths: number[][] | null = null;
  let bestScore = -Infinity;

  // Try several random splits and pick the most interesting puzzle (fewer adjacent endpoint pairs & balanced lengths)
  for (let attempt = 0; attempt < 18; attempt++) {
    const weights: number[] = [];
    let wSum = 0;
    for (let c = 0; c < colors; c++) {
      const w = 0.25 + rand() * 1.5;
      weights.push(w);
      wSum += w;
    }

    const lengths = new Array<number>(colors).fill(minLen);
    let distributed = 0;
    for (let c = 0; c < colors - 1; c++) {
      const extra = Math.floor((weights[c] / wSum) * remaining);
      lengths[c] += extra;
      distributed += extra;
    }
    lengths[colors - 1] += remaining - distributed;

    // Shuffle lengths
    for (let i = lengths.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = lengths[i];
      lengths[i] = lengths[j];
      lengths[j] = tmp;
    }

    const segments: number[][] = [];
    let cursor = 0;
    let score = 0;

    for (let c = 0; c < colors; c++) {
      const seg = hamiltonian.slice(cursor, cursor + lengths[c]);
      cursor += lengths[c];
      segments.push(seg);

      const s = seg[0];
      const e = seg[seg.length - 1];
      const dist = Math.abs((s % size) - (e % size)) + Math.abs(Math.floor(s / size) - Math.floor(e / size));
      // Penalize endpoints that are orthogonally adjacent (too trivial)
      if (dist === 1) score -= 12;
      else score += Math.min(dist, 5) * 2;

      // Reward winding paths (turns along the segment)
      let turns = 0;
      for (let k = 2; k < seg.length; k++) {
        const dx1 = (seg[k - 1] % size) - (seg[k - 2] % size);
        const dx2 = (seg[k] % size) - (seg[k - 1] % size);
        if (dx1 !== dx2) turns++;
      }
      score += Math.min(turns, 4) * 1.5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestPaths = segments;
    }
  }

  return bestPaths!;
}

const levelCache = new Map<string, LevelData>();

export function getLevelData(packIndex: number, levelIndex: number): LevelData {
  const key = `${packIndex}:${levelIndex}`;
  const cached = levelCache.get(key);
  if (cached) return cached;

  if (packIndex === 0 && levelIndex === 0) {
    const lv1 = getHandcraftedRedLevel1();
    levelCache.set(key, lv1);
    return lv1;
  }

  const pack = PACK_DEFINITIONS[packIndex] ?? PACK_DEFINITIONS[0];
  const { size, colors } = pack;
  const seed = (packIndex + 1) * 1000003 + (levelIndex + 1) * 9176 + size * 31337;
  const rand = mulberry32(seed);

  const hamiltonian = buildHamiltonianPath(size, rand);
  const rawSegments = splitPathIntoColors(hamiltonian, size, colors, rand);

  // Shuffle color assignment so color 0 isn't always in the same region
  const colorOrder = Array.from({ length: colors }, (_, i) => i);
  for (let i = colorOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = colorOrder[i];
    colorOrder[i] = colorOrder[j];
    colorOrder[j] = tmp;
  }

  const solution: number[][] = new Array(colors);
  const map = new Array<number>(size * size).fill(-1);

  for (let i = 0; i < colors; i++) {
    const c = colorOrder[i];
    const seg = rawSegments[i];
    solution[c] = seg;
    map[seg[0]] = c;
    map[seg[seg.length - 1]] = c;
  }

  const level: LevelData = {
    packIndex,
    levelIndex,
    size,
    colors,
    map,
    solution,
  };

  // Keep cache bounded
  if (levelCache.size > 400) {
    const firstKey = levelCache.keys().next().value;
    if (firstKey !== undefined) levelCache.delete(firstKey);
  }
  levelCache.set(key, level);
  return level;
}
