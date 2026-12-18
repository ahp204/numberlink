import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_WORKSHEET_PUZZLES,
  buildPrintableWorksheetHtml,
  buildWorksheetPuzzles,
  getWorksheetGridLayout,
  renderPuzzleBwSvg,
} from './worksheet';
import { getLevelData } from './puzzleGenerator';
import { soundEngine } from './audio';

test('soundEngine defaults to SFX enabled and background music disabled', () => {
  assert.equal(soundEngine.isEnabled(), true);
  assert.equal(soundEngine.isMusicEnabled(), false);

  // Toggling music on enables music while keeping SFX enabled
  const afterOn = soundEngine.toggleMusic();
  assert.equal(afterOn, true);
  assert.equal(soundEngine.isEnabled(), true);
  assert.equal(soundEngine.isMusicEnabled(), true);

  // Toggling music off disables music while keeping SFX enabled
  const afterOff = soundEngine.toggleMusic();
  assert.equal(afterOff, false);
  assert.equal(soundEngine.isEnabled(), true);
  assert.equal(soundEngine.isMusicEnabled(), false);
});

test('buildWorksheetPuzzles returns up to 12 puzzles and clamps above max', () => {
  assert.equal(MAX_WORKSHEET_PUZZLES, 12);
  const items = buildWorksheetPuzzles({
    packIndex: 0,
    startLevel: 1,
    count: 12,
    includeAnswers: false,
    lang: 'zh',
  });
  assert.equal(items.length, 12);
  assert.deepEqual(
    items.map((x) => x.levelNumber),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  );
  assert.equal(items[0].level.size, 6);
  assert.equal(items[0].level.colors, 6);

  const clamped = buildWorksheetPuzzles({
    packIndex: 0,
    startLevel: 1,
    count: 20,
    includeAnswers: false,
    lang: 'zh',
  });
  assert.equal(clamped.length, 12);
});

test('getWorksheetGridLayout uses 3-column layouts for 7-12 puzzles', () => {
  assert.deepEqual(
    { cols: getWorksheetGridLayout(4).cols, rows: getWorksheetGridLayout(4).rows },
    { cols: 2, rows: 2 },
  );
  assert.deepEqual(
    { cols: getWorksheetGridLayout(9).cols, rows: getWorksheetGridLayout(9).rows },
    { cols: 3, rows: 3 },
  );
  assert.deepEqual(
    { cols: getWorksheetGridLayout(12).cols, rows: getWorksheetGridLayout(12).rows },
    { cols: 3, rows: 4 },
  );
});

test('renderPuzzleBwSvg replaces colors with numerals 1..N in pure black-and-white', () => {
  const lv1 = getLevelData(0, 0);
  const svg = renderPuzzleBwSvg(lv1, false, 240);

  // Must contain pairs of numerals 1 through 6
  for (let n = 1; n <= 6; n++) {
    const matches = svg.match(new RegExp(`>${n}</text>`, 'g')) ?? [];
    assert.equal(matches.length, 2, `Number ${n} should appear exactly twice on the grid`);
  }

  // Must not contain any monster color hex codes
  assert.equal(svg.includes('#dd2200'), false);
  assert.equal(svg.includes('#22cc00'), false);
  assert.equal(svg.includes('#2222dd'), false);
  assert.equal(svg.includes('#eeee00'), false);

  // Solution mode adds polylines for every color path
  const svgWithAnswers = renderPuzzleBwSvg(lv1, true, 240);
  const polylines = svgWithAnswers.match(/<polyline /g) ?? [];
  assert.equal(polylines.length, 6);
});

test('buildPrintableWorksheetHtml includes 12 compact cards in 3 columns and optional answer key', () => {
  const html12 = buildPrintableWorksheetHtml({
    packIndex: 1,
    startLevel: 1,
    count: 12,
    includeAnswers: false,
    lang: 'zh',
  });
  assert.ok(html12.includes('Connection 數字連線益智學習單'));
  assert.ok(html12.includes('Green Pack (7x7)'));
  assert.ok(html12.includes('cols-3'));
  assert.ok(html12.includes('sheet compact'));
  const cardMatches = html12.match(/class="puzzle-card"/g) ?? [];
  assert.equal(cardMatches.length, 12);
  assert.equal(html12.includes('參考解答'), false);

  const htmlWithAns = buildPrintableWorksheetHtml({
    packIndex: 1,
    startLevel: 1,
    count: 4,
    includeAnswers: true,
    lang: 'zh',
  });
  assert.ok(htmlWithAns.includes('參考解答'));
  assert.ok(htmlWithAns.includes('<polyline '));
});
