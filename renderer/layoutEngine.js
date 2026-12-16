/**
 * Pure layout calculation helpers for m x n grid and freeform pane geometry.
 * Works both in the browser renderer and in Node.js unit tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LayoutEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const MIN_TRACK_FRACTION = 0.08;
  const MIN_FREEFORM_WIDTH = 220;
  const MIN_FREEFORM_HEIGHT = 160;

  /**
   * Normalizes an array of track weights so its length matches `count`
   * and its values sum to 1, respecting a minimum fraction per track.
   */
  function normalizeWeights(weights, count) {
    const safeCount = Math.max(1, Math.floor(count));
    if (!Array.isArray(weights) || weights.length !== safeCount) {
      return Array.from({ length: safeCount }, () => 1 / safeCount);
    }

    const sanitized = weights.map((w) =>
      typeof w === 'number' && Number.isFinite(w) && w > 0 ? w : 1 / safeCount
    );
    const sum = sanitized.reduce((acc, v) => acc + v, 0);
    if (sum <= 0) {
      return Array.from({ length: safeCount }, () => 1 / safeCount);
    }
    return sanitized.map((v) => v / sum);
  }

  /**
   * Adjusts two adjacent tracks (index and index + 1) by deltaFraction,
   * clamping each track to at least minFraction.
   */
  function resizeTrackPair(weights, index, deltaFraction, minFraction = MIN_TRACK_FRACTION) {
    const next = [...weights];
    if (index < 0 || index >= next.length - 1) return next;

    const effectiveMin = Math.min(minFraction, (next[index] + next[index + 1]) / 2);
    const combined = next[index] + next[index + 1];

    let first = next[index] + deltaFraction;
    if (first < effectiveMin) first = effectiveMin;
    if (first > combined - effectiveMin) first = combined - effectiveMin;

    next[index] = first;
    next[index + 1] = combined - first;
    return next;
  }

  /**
   * Computes pixel rectangles { x, y, width, height, row, col } for an m x n grid.
   */
  function computeGridRects(
    rows,
    cols,
    colWeights,
    rowWeights,
    containerWidth,
    containerHeight,
    gap = 6
  ) {
    const safeRows = Math.max(1, Math.floor(rows));
    const safeCols = Math.max(1, Math.floor(cols));
    const normCols = normalizeWeights(colWeights, safeCols);
    const normRows = normalizeWeights(rowWeights, safeRows);

    const totalGapX = gap * (safeCols + 1);
    const totalGapY = gap * (safeRows + 1);
    const availW = Math.max(100, containerWidth - totalGapX);
    const availH = Math.max(100, containerHeight - totalGapY);

    const colWidths = normCols.map((w) => w * availW);
    const rowHeights = normRows.map((h) => h * availH);

    const colStarts = [];
    let curX = gap;
    for (let c = 0; c < safeCols; c++) {
      colStarts.push(curX);
      curX += colWidths[c] + gap;
    }

    const rowStarts = [];
    let curY = gap;
    for (let r = 0; r < safeRows; r++) {
      rowStarts.push(curY);
      curY += rowHeights[r] + gap;
    }

    const rects = [];
    for (let r = 0; r < safeRows; r++) {
      for (let c = 0; c < safeCols; c++) {
        rects.push({
          row: r,
          col: c,
          x: Math.round(colStarts[c]),
          y: Math.round(rowStarts[r]),
          width: Math.round(colWidths[c]),
          height: Math.round(rowHeights[r]),
        });
      }
    }

    return {
      rects,
      colStarts,
      colWidths,
      rowStarts,
      rowHeights,
    };
  }

  /**
   * Clamps a freeform pane rectangle inside the container bounds.
   */
  function clampFreeformRect(rect, containerWidth, containerHeight) {
    const maxW = Math.max(MIN_FREEFORM_WIDTH, containerWidth);
    const maxH = Math.max(MIN_FREEFORM_HEIGHT, containerHeight);

    const width = Math.min(Math.max(MIN_FREEFORM_WIDTH, rect.width), maxW);
    const height = Math.min(Math.max(MIN_FREEFORM_HEIGHT, rect.height), maxH);
    const x = Math.min(Math.max(0, rect.x), Math.max(0, containerWidth - width));
    const y = Math.min(Math.max(0, rect.y), Math.max(0, containerHeight - height));

    return {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    };
  }

  /**
   * Normalizes user-entered URL or search query into a navigable URL.
   */
  function normalizeInputUrl(raw) {
    const trimmed = (raw || '').trim();
    if (!trimmed) return 'https://www.google.com';

    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    if (/^localhost(:\d+)?(\/.*)?$/i.test(trimmed) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(trimmed)) {
      return `http://${trimmed}`;
    }
    if (!/\s/.test(trimmed) && trimmed.includes('.')) {
      return `https://${trimmed}`;
    }
    return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
  }

  return {
    MIN_TRACK_FRACTION,
    MIN_FREEFORM_WIDTH,
    MIN_FREEFORM_HEIGHT,
    normalizeWeights,
    resizeTrackPair,
    computeGridRects,
    clampFreeformRect,
    normalizeInputUrl,
  };
});
