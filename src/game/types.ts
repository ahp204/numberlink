export type Language = 'zh' | 'en';

export type GameScreen = 'TITLE' | 'PACK_SELECT' | 'PLAYING' | 'FINISH';

export interface PackDefinition {
  id: number;
  name: string;
  size: number;
  colors: number;
  totalLevels: number;
  barColor: string;
}

export interface LevelData {
  packIndex: number;
  levelIndex: number;
  size: number;
  colors: number;
  /** Flat array of length size*size. -1 means empty cell, 0..colors-1 means monster endpoint of that color. */
  map: number[];
  /** Guaranteed solution paths (one array of cell indices per color) for verification. */
  solution?: number[][];
}

export interface UserProgressData {
  /** Best completion time in seconds for each completed level in each pack. */
  scores: number[][];
  unlocked: number;
  utime: number;
}

export const MONSTER_COLORS: readonly string[] = [
  '#dd2200', // 0: Red
  '#22cc00', // 1: Green
  '#2222dd', // 2: Blue
  '#eeee00', // 3: Yellow
  '#00dddd', // 4: Cyan
  '#aa00aa', // 5: Purple
  '#dddddd', // 6: Light Gray
  '#ff8800', // 7: Orange
  '#ff77aa', // 8: Pink
  '#003300', // 9: Dark Green
] as const;

export const PACK_DEFINITIONS: readonly PackDefinition[] = [
  {
    id: 0,
    name: 'Red Pack (6x6)',
    size: 6,
    colors: 6,
    totalLevels: 2000,
    barColor: '#dd2200',
  },
  {
    id: 1,
    name: 'Green Pack (7x7)',
    size: 7,
    colors: 7,
    totalLevels: 2000,
    barColor: '#22cc00',
  },
  {
    id: 2,
    name: 'Blue Pack (8x8)',
    size: 8,
    colors: 8,
    totalLevels: 2000,
    barColor: '#2222dd',
  },
  {
    id: 3,
    name: 'Yellow Pack (9x9)',
    size: 9,
    colors: 9,
    totalLevels: 2000,
    barColor: '#eeee00',
  },
] as const;

export const STORAGE_KEY = 'connection_scores';
