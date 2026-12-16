const assert = require('assert');
const {
  MIN_TRACK_FRACTION,
  MIN_FREEFORM_WIDTH,
  MIN_FREEFORM_HEIGHT,
  normalizeWeights,
  resizeTrackPair,
  computeGridRects,
  clampFreeformRect,
  normalizeInputUrl,
} = require('../renderer/layoutEngine');

// 1. normalizeWeights
{
  const w = normalizeWeights(null, 4);
  assert.strictEqual(w.length, 4);
  assert.ok(Math.abs(w.reduce((a, b) => a + b, 0) - 1) < 1e-9);

  const uneven = normalizeWeights([1, 3], 2);
  assert.deepStrictEqual(uneven, [0.25, 0.75]);
}

// 2. resizeTrackPair respects minFraction and preserves total
{
  const base = [0.25, 0.25, 0.25, 0.25];
  const resized = resizeTrackPair(base, 1, 0.1);
  assert.ok(Math.abs(resized[1] - 0.35) < 1e-9);
  assert.ok(Math.abs(resized[2] - 0.15) < 1e-9);
  assert.ok(Math.abs(resized.reduce((a, b) => a + b, 0) - 1) < 1e-9);

  const clamped = resizeTrackPair(base, 0, -0.5);
  assert.ok(Math.abs(clamped[0] - MIN_TRACK_FRACTION) < 1e-9);
  assert.ok(Math.abs(clamped[0] + clamped[1] - 0.5) < 1e-9);
}

// 3. computeGridRects for 4x4 grid
{
  const result = computeGridRects(4, 4, null, null, 1600, 900, 6);
  assert.strictEqual(result.rects.length, 16);
  assert.strictEqual(result.rects[0].row, 0);
  assert.strictEqual(result.rects[0].col, 0);
  assert.strictEqual(result.rects[15].row, 3);
  assert.strictEqual(result.rects[15].col, 3);
  assert.ok(result.rects.every((r) => r.width > 0 && r.height > 0));
}

// 4. clampFreeformRect
{
  const clamped = clampFreeformRect({ x: -50, y: 900, width: 100, height: 80 }, 1200, 800);
  assert.strictEqual(clamped.width, MIN_FREEFORM_WIDTH);
  assert.strictEqual(clamped.height, MIN_FREEFORM_HEIGHT);
  assert.strictEqual(clamped.x, 0);
  assert.strictEqual(clamped.y, 800 - MIN_FREEFORM_HEIGHT);
}

// 5. normalizeInputUrl
{
  assert.strictEqual(normalizeInputUrl('github.com'), 'https://github.com');
  assert.strictEqual(normalizeInputUrl('http://example.com'), 'http://example.com');
  assert.strictEqual(normalizeInputUrl('localhost:3000'), 'http://localhost:3000');
  assert.strictEqual(
    normalizeInputUrl('electron multi window'),
    'https://www.google.com/search?q=electron%20multi%20window'
  );
}

console.log('All layoutEngine tests passed!');
