import test from 'node:test';
import assert from 'node:assert/strict';
import { FlowBoardModel, getStars, recordLevelCompletion, createDefaultProgress } from './rules';
import { getLevelData } from './puzzleGenerator';
import { PACK_DEFINITIONS } from './types';

test('getStars matches exact Connection timing thresholds', () => {
  // For 6x6 with 6 colors: denom = 36 - 12 = 24
  assert.equal(getStars(10, 6, 6), 3); // 10/24 = 0.416 < 0.8
  assert.equal(getStars(19.1, 6, 6), 3); // 0.795 < 0.8
  assert.equal(getStars(19.5, 6, 6), 2); // 0.8125 < 1.0
  assert.equal(getStars(25, 6, 6), 1); // 1.04 < 1.5
  assert.equal(getStars(40, 6, 6), 0); // 1.66 >= 1.5
});

test('FlowBoardModel solves Red Pack Level 1 with 100% coverage', () => {
  const lv1 = getLevelData(0, 0);
  assert.equal(lv1.size, 6);
  assert.equal(lv1.colors, 6);
  assert.ok(lv1.solution, 'Level 1 should include verified solution');

  const model = new FlowBoardModel(lv1.size, lv1.colors, lv1.map);
  assert.equal(model.isComplete(), false);

  for (let c = 0; c < lv1.colors; c++) {
    const path = lv1.solution![c];
    const startCol = path[0] % lv1.size;
    const startRow = Math.floor(path[0] / lv1.size);
    model.startPath(startCol, startRow);
    for (let k = 1; k < path.length; k++) {
      model.moveTo(path[k] % lv1.size, Math.floor(path[k] / lv1.size));
    }
    assert.equal(model.consumeNewPath(), true, `Color ${c} should trigger newPath on completion`);
  }

  assert.equal(model.isConnected(), true);
  assert.equal(model.getFilledCellCount(), 36);
  assert.equal(model.isComplete(), true);
});

test('FlowBoardModel prevents row-wrapping and trims intersecting paths', () => {
  const lv1 = getLevelData(0, 0);
  const model = new FlowBoardModel(lv1.size, lv1.colors, lv1.map);

  // Start Red at (0,0) and drag down to (0,2), then try illegal wrap to (5,1)
  model.startPath(0, 0);
  model.moveTo(0, 1);
  model.moveTo(0, 2);
  model.moveTo(5, 1); // non-adjacent!
  assert.deepEqual(model.paths[0], [0, 6, 12]);

  // Move right into (1,2)
  model.moveTo(1, 2);
  model.endPath();
  assert.deepEqual(model.paths[0], [0, 6, 12, 13]);

  // Now start Green at (2,2) and cross into (1,2), trimming Red's path before (1,2)
  model.startPath(2, 2);
  model.moveTo(1, 2);
  assert.deepEqual(model.paths[0], [0, 6, 12]);
  assert.deepEqual(model.paths[1], [14, 13]);
});

test('Generated puzzles across all 4 packs are 100% valid and solvable', () => {
  for (let p = 0; p < PACK_DEFINITIONS.length; p++) {
    const pack = PACK_DEFINITIONS[p];
    for (const lvIdx of [0, 1, 5, 19, 42, 199]) {
      const lv = getLevelData(p, lvIdx);
      assert.equal(lv.size, pack.size);
      assert.equal(lv.colors, pack.colors);
      assert.ok(lv.solution);

      const model = new FlowBoardModel(lv.size, lv.colors, lv.map);
      for (let c = 0; c < lv.colors; c++) {
        const path = lv.solution![c];
        assert.ok(path.length >= 3, `Pack ${p} lv ${lvIdx} color ${c} length >= 3`);
        model.startPath(path[0] % lv.size, Math.floor(path[0] / lv.size));
        for (let k = 1; k < path.length; k++) {
          model.moveTo(path[k] % lv.size, Math.floor(path[k] / lv.size));
        }
      }
      assert.equal(model.isComplete(), true, `Pack ${p} lv ${lvIdx} must be solvable to 100% coverage`);
    }
  }
});

test('recordLevelCompletion keeps fastest best time', () => {
  let prog = createDefaultProgress();
  prog = recordLevelCompletion(prog, 0, 0, 18.45);
  assert.equal(prog.scores[0][0], 18.45);

  prog = recordLevelCompletion(prog, 0, 0, 22.1);
  assert.equal(prog.scores[0][0], 18.45);

  prog = recordLevelCompletion(prog, 0, 0, 12.34);
  assert.equal(prog.scores[0][0], 12.34);
});
