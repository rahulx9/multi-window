(() => {
  const {
    normalizeWeights,
    resizeTrackPair,
    computeGridRects,
    clampFreeformRect,
    normalizeInputUrl,
  } = window.LayoutEngine;

  const STORAGE_KEY = 'multiWindow.state.v1';
  const GRID_GAP = 6;
  const DEFAULT_URLS = [
    'https://www.google.com',
    'https://github.com',
    'https://en.wikipedia.org',
    'https://news.ycombinator.com',
  ];

  const panesLayer = document.getElementById('panes-layer');
  const guttersLayer = document.getElementById('gutters-layer');
  const workspace = document.getElementById('workspace');
  const dragShield = document.getElementById('drag-shield');

  const modeGridBtn = document.getElementById('mode-grid-btn');
  const modeFreeBtn = document.getElementById('mode-free-btn');
  const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
  const rowsInput = document.getElementById('rows-input');
  const colsInput = document.getElementById('cols-input');
  const applyGridBtn = document.getElementById('apply-grid-btn');
  const addPaneBtn = document.getElementById('add-pane-btn');
  const equalizeBtn = document.getElementById('equalize-btn');
  const autoHideBarsBtn = document.getElementById('auto-hide-bars-btn');
  const fullscreenBtn = document.getElementById('fullscreen-btn');
  const hideToolbarBtn = document.getElementById('hide-toolbar-btn');
  const revealToolbarBtn = document.getElementById('reveal-toolbar-btn');

  let nextPaneId = 1;
  let topZIndex = 10;
  let saveTimer = null;

  const state = {
    mode: 'grid', // 'grid' | 'freeform'
    rows: 2,
    cols: 2,
    colWeights: [0.5, 0.5],
    rowWeights: [0.5, 0.5],
    panes: [],
    activePaneId: null,
    maximizedPaneId: null,
    toolbarHidden: false,
    autoHidePaneBars: true,
  };

  function getGridGap() {
    return state.toolbarHidden && state.autoHidePaneBars ? 2 : GRID_GAP;
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        const snapshot = {
          mode: state.mode,
          rows: state.rows,
          cols: state.cols,
          colWeights: state.colWeights,
          rowWeights: state.rowWeights,
          toolbarHidden: state.toolbarHidden,
          autoHidePaneBars: state.autoHidePaneBars,
          panes: state.panes.map((p) => ({
            url: p.url,
            freeRect: p.freeRect,
          })),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      } catch (_err) {
        // Ignore storage quota errors
      }
    }, 250);
  }

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.panes) || parsed.panes.length === 0) {
        return null;
      }
      return parsed;
    } catch (_err) {
      return null;
    }
  }

  function getWorkspaceSize() {
    const rect = workspace.getBoundingClientRect();
    return {
      width: Math.max(300, rect.width),
      height: Math.max(200, rect.height),
    };
  }

  function setActivePane(paneId) {
    state.activePaneId = paneId;
    topZIndex += 1;
    for (const pane of state.panes) {
      const isActive = pane.id === paneId;
      pane.el.classList.toggle('active', isActive);
      if (isActive && state.mode === 'freeform') {
        pane.zIndex = topZIndex;
        pane.el.style.zIndex = String(pane.zIndex);
      }
    }
  }

  const ICON_RELOAD = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M13.5 8a5.5 5.5 0 1 1-1.35-3.6M13.5 2.5v2.75H10.75" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const ICON_STOP = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

  function createPane(url = 'https://www.google.com', freeRect = null) {
    const id = `pane-${nextPaneId++}`;
    const card = document.createElement('section');
    card.className = 'pane-card';
    card.dataset.paneId = id;

    card.innerHTML = `
      <div class="pane-top-trigger"></div>
      <div class="pane-header">
        <div class="pane-drag-handle" title="Drag to move / swap">
          <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <circle cx="5.5" cy="3.5" r="1.2"/><circle cx="10.5" cy="3.5" r="1.2"/>
            <circle cx="5.5" cy="8" r="1.2"/><circle cx="10.5" cy="8" r="1.2"/>
            <circle cx="5.5" cy="12.5" r="1.2"/><circle cx="10.5" cy="12.5" r="1.2"/>
          </svg>
          <img class="pane-favicon" alt="" style="display:none;" />
        </div>
        <button class="pane-nav-btn back" title="Back" aria-label="Back">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M10 3.5L5.5 8L10 12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button class="pane-nav-btn forward" title="Forward" aria-label="Forward">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M6 3.5L10.5 8L6 12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button class="pane-nav-btn reload" title="Reload" aria-label="Reload">${ICON_RELOAD}</button>
        <form class="pane-url-form">
          <input class="pane-url-input" type="text" spellcheck="false" placeholder="Search or enter URL..." />
        </form>
        <button class="pane-ctl-btn maximize" title="Maximize / Restore" aria-label="Maximize or Restore">
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button class="pane-ctl-btn close" title="Close Pane" aria-label="Close Pane">${ICON_STOP}</button>
        <div class="pane-loading-bar"></div>
      </div>
      <div class="pane-webview-wrap">
        <webview class="pane-webview" partition="persist:multiwindow" allowpopups></webview>
      </div>
      <div class="resize-handle n" data-dir="n"></div>
      <div class="resize-handle s" data-dir="s"></div>
      <div class="resize-handle e" data-dir="e"></div>
      <div class="resize-handle w" data-dir="w"></div>
      <div class="resize-handle ne" data-dir="ne"></div>
      <div class="resize-handle nw" data-dir="nw"></div>
      <div class="resize-handle se" data-dir="se"></div>
      <div class="resize-handle sw" data-dir="sw"></div>
    `;

    const webview = card.querySelector('.pane-webview');
    const urlForm = card.querySelector('.pane-url-form');
    const urlInput = card.querySelector('.pane-url-input');
    const favicon = card.querySelector('.pane-favicon');
    const backBtn = card.querySelector('.pane-nav-btn.back');
    const forwardBtn = card.querySelector('.pane-nav-btn.forward');
    const reloadBtn = card.querySelector('.pane-nav-btn.reload');
    const maxBtn = card.querySelector('.pane-ctl-btn.maximize');
    const closeBtn = card.querySelector('.pane-ctl-btn.close');
    const dragHandle = card.querySelector('.pane-drag-handle');

    const initialUrl = normalizeInputUrl(url);
    urlInput.value = initialUrl;
    webview.setAttribute('src', initialUrl);

    topZIndex += 1;
    const pane = {
      id,
      url: initialUrl,
      el: card,
      webview,
      urlInput,
      zIndex: topZIndex,
      freeRect: freeRect || { x: 40, y: 40, width: 520, height: 380 },
    };

    card.style.zIndex = String(pane.zIndex);

    card.addEventListener('mousedown', () => setActivePane(pane.id));

    urlForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const target = normalizeInputUrl(urlInput.value);
      pane.url = target;
      urlInput.value = target;
      webview.loadURL(target);
      urlInput.blur();
      scheduleSave();
    });

    urlInput.addEventListener('focus', () => {
      setActivePane(pane.id);
      urlInput.select();
    });

    backBtn.addEventListener('click', () => {
      if (webview.canGoBack()) webview.goBack();
    });

    forwardBtn.addEventListener('click', () => {
      if (webview.canGoForward()) webview.goForward();
    });

    reloadBtn.addEventListener('click', () => {
      if (webview.isLoading()) {
        webview.stop();
      } else {
        webview.reload();
      }
    });

    maxBtn.addEventListener('click', () => {
      toggleMaximizePane(pane.id);
    });

    closeBtn.addEventListener('click', () => {
      closePane(pane.id);
    });

    // Webview lifecycle events
    webview.addEventListener('did-start-loading', () => {
      card.classList.add('loading');
      reloadBtn.innerHTML = ICON_STOP;
    });

    webview.addEventListener('did-stop-loading', () => {
      card.classList.remove('loading');
      reloadBtn.innerHTML = ICON_RELOAD;
    });

    const syncUrl = (e) => {
      if (e.url) {
        pane.url = e.url;
        if (document.activeElement !== urlInput) {
          urlInput.value = e.url;
        }
        scheduleSave();
      }
    };

    webview.addEventListener('did-navigate', syncUrl);
    webview.addEventListener('did-navigate-in-page', syncUrl);

    webview.addEventListener('page-favicon-updated', (e) => {
      if (Array.isArray(e.favicons) && e.favicons.length > 0) {
        favicon.src = e.favicons[0];
        favicon.style.display = 'inline-block';
      }
    });

    // Drag handle: swap in Grid Mode, move in Freeform Mode
    dragHandle.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || state.maximizedPaneId === pane.id) return;
      e.preventDefault();
      setActivePane(pane.id);
      if (state.mode === 'grid') {
        startGridSwapDrag(pane, e);
      } else {
        startFreeformMove(pane, e);
      }
    });

    // Freeform 8-way resize handles
    card.querySelectorAll('.resize-handle').forEach((handle) => {
      handle.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || state.mode !== 'freeform' || state.maximizedPaneId === pane.id) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        setActivePane(pane.id);
        startFreeformResize(pane, handle.dataset.dir, e);
      });
    });

    panesLayer.appendChild(card);
    return pane;
  }

  function toggleMaximizePane(paneId) {
    state.maximizedPaneId = state.maximizedPaneId === paneId ? null : paneId;
    for (const p of state.panes) {
      p.el.classList.toggle('maximized', p.id === state.maximizedPaneId);
    }
    renderLayout();
  }

  function closePane(paneId) {
    const idx = state.panes.findIndex((p) => p.id === paneId);
    if (idx === -1) return;

    if (state.panes.length === 1) {
      const only = state.panes[0];
      const home = 'https://www.google.com';
      only.url = home;
      only.urlInput.value = home;
      only.webview.loadURL(home);
      scheduleSave();
      return;
    }

    const [removed] = state.panes.splice(idx, 1);
    removed.el.remove();

    if (state.maximizedPaneId === paneId) {
      state.maximizedPaneId = null;
    }
    if (state.activePaneId === paneId && state.panes.length > 0) {
      setActivePane(state.panes[Math.max(0, idx - 1)].id);
    }

    renderLayout();
    scheduleSave();
  }

  function addPane(url = 'https://www.google.com') {
    const { width, height } = getWorkspaceSize();
    const offset = (state.panes.length % 6) * 28;
    const freeRect = clampFreeformRect(
      {
        x: 60 + offset,
        y: 50 + offset,
        width: Math.min(640, width * 0.55),
        height: Math.min(460, height * 0.6),
      },
      width,
      height
    );

    const pane = createPane(url, freeRect);
    state.panes.push(pane);

    if (state.mode === 'grid') {
      const capacity = state.rows * state.cols;
      if (state.panes.length > capacity) {
        if (state.cols <= state.rows && state.cols < 8) {
          state.cols += 1;
          state.colWeights = normalizeWeights(null, state.cols);
        } else if (state.rows < 8) {
          state.rows += 1;
          state.rowWeights = normalizeWeights(null, state.rows);
        }
      }
    }

    setActivePane(pane.id);
    syncToolbarUI();
    renderLayout();
    scheduleSave();
  }

  function setGridDimensions(rows, cols) {
    const safeRows = Math.min(8, Math.max(1, Math.floor(rows)));
    const safeCols = Math.min(8, Math.max(1, Math.floor(cols)));
    const targetCount = safeRows * safeCols;

    state.mode = 'grid';
    state.rows = safeRows;
    state.cols = safeCols;
    state.colWeights = normalizeWeights(null, safeCols);
    state.rowWeights = normalizeWeights(null, safeRows);
    state.maximizedPaneId = null;

    while (state.panes.length < targetCount) {
      const defaultUrl = DEFAULT_URLS[state.panes.length % DEFAULT_URLS.length];
      state.panes.push(createPane(defaultUrl));
    }

    while (state.panes.length > targetCount) {
      const removed = state.panes.pop();
      removed.el.remove();
    }

    if (!state.panes.some((p) => p.id === state.activePaneId) && state.panes.length > 0) {
      setActivePane(state.panes[0].id);
    }

    syncToolbarUI();
    renderLayout();
    scheduleSave();
  }

  function switchMode(nextMode) {
    if (state.mode === nextMode) return;
    state.maximizedPaneId = null;

    if (nextMode === 'freeform') {
      // Snapshot current grid positions into freeRect so transition is seamless
      const { width, height } = getWorkspaceSize();
      const grid = computeGridRects(
        state.rows,
        state.cols,
        state.colWeights,
        state.rowWeights,
        width,
        height,
        GRID_GAP
      );
      state.panes.forEach((pane, idx) => {
        if (grid.rects[idx]) {
          pane.freeRect = clampFreeformRect(grid.rects[idx], width, height);
        }
      });
    } else {
      // Ensure grid fits all open panes
      const count = state.panes.length;
      if (state.rows * state.cols < count) {
        state.cols = Math.min(8, Math.ceil(Math.sqrt(count)));
        state.rows = Math.min(8, Math.ceil(count / state.cols));
        state.colWeights = normalizeWeights(null, state.cols);
        state.rowWeights = normalizeWeights(null, state.rows);
      }
    }

    state.mode = nextMode;
    syncToolbarUI();
    renderLayout();
    scheduleSave();
  }

  function equalizeLayout() {
    if (state.mode === 'grid') {
      state.colWeights = normalizeWeights(null, state.cols);
      state.rowWeights = normalizeWeights(null, state.rows);
    } else {
      const count = state.panes.length;
      const cols = Math.min(8, Math.ceil(Math.sqrt(count)));
      const rows = Math.min(8, Math.ceil(count / cols));
      const { width, height } = getWorkspaceSize();
      const grid = computeGridRects(rows, cols, null, null, width, height, GRID_GAP);
      state.panes.forEach((pane, idx) => {
        if (grid.rects[idx]) {
          pane.freeRect = grid.rects[idx];
        }
      });
    }
    renderLayout();
    scheduleSave();
  }

  function applyPaneRect(pane, rect) {
    pane.el.style.left = `${rect.x}px`;
    pane.el.style.top = `${rect.y}px`;
    pane.el.style.width = `${rect.width}px`;
    pane.el.style.height = `${rect.height}px`;
  }

  function renderLayout() {
    document.body.classList.toggle('mode-grid', state.mode === 'grid');
    document.body.classList.toggle('mode-freeform', state.mode === 'freeform');

    const { width, height } = getWorkspaceSize();
    guttersLayer.innerHTML = '';

    if (state.mode === 'grid') {
      const gap = getGridGap();
      const grid = computeGridRects(
        state.rows,
        state.cols,
        state.colWeights,
        state.rowWeights,
        width,
        height,
        gap
      );

      state.panes.forEach((pane, idx) => {
        pane.el.classList.toggle('maximized', pane.id === state.maximizedPaneId);
        if (idx < grid.rects.length) {
          pane.el.style.display = 'flex';
          applyPaneRect(pane, grid.rects[idx]);
          pane.el.style.zIndex = pane.id === state.maximizedPaneId ? '900' : '10';
        } else {
          pane.el.style.display = 'none';
        }
      });

      if (!state.maximizedPaneId) {
        renderGridGutters(grid, width, height, gap);
      }
    } else {
      state.panes.forEach((pane) => {
        pane.el.style.display = 'flex';
        pane.el.classList.toggle('maximized', pane.id === state.maximizedPaneId);
        pane.freeRect = clampFreeformRect(pane.freeRect, width, height);
        applyPaneRect(pane, pane.freeRect);
        pane.el.style.zIndex = pane.id === state.maximizedPaneId ? '900' : String(pane.zIndex);
      });
    }
  }

  function renderGridGutters(grid, workspaceW, workspaceH, gap = GRID_GAP) {
    // Column gutters
    for (let c = 0; c < state.cols - 1; c++) {
      const gutter = document.createElement('div');
      gutter.className = 'grid-gutter col';
      const x = grid.colStarts[c] + grid.colWidths[c] - 1;
      gutter.style.left = `${Math.round(x)}px`;
      gutter.style.top = `${gap}px`;
      gutter.style.height = `${Math.max(0, workspaceH - gap * 2)}px`;

      gutter.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        startGutterDrag('col', c, gutter, e);
      });
      guttersLayer.appendChild(gutter);
    }

    // Row gutters
    for (let r = 0; r < state.rows - 1; r++) {
      const gutter = document.createElement('div');
      gutter.className = 'grid-gutter row';
      const y = grid.rowStarts[r] + grid.rowHeights[r] - 1;
      gutter.style.top = `${Math.round(y)}px`;
      gutter.style.left = `${gap}px`;
      gutter.style.width = `${Math.max(0, workspaceW - gap * 2)}px`;

      gutter.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        startGutterDrag('row', r, gutter, e);
      });
      guttersLayer.appendChild(gutter);
    }
  }

  function showDragShield(cursor) {
    dragShield.style.cursor = cursor;
    dragShield.classList.remove('hidden');
  }

  function hideDragShield() {
    dragShield.classList.add('hidden');
    dragShield.style.cursor = 'default';
  }

  function startGutterDrag(axis, index, gutterEl, startEvent) {
    const { width, height } = getWorkspaceSize();
    const gap = getGridGap();
    const avail =
      axis === 'col'
        ? Math.max(100, width - gap * (state.cols + 1))
        : Math.max(100, height - gap * (state.rows + 1));

    const startPos = axis === 'col' ? startEvent.clientX : startEvent.clientY;
    const baseWeights = axis === 'col' ? [...state.colWeights] : [...state.rowWeights];

    gutterEl.classList.add('dragging');
    showDragShield(axis === 'col' ? 'col-resize' : 'row-resize');

    const onMove = (ev) => {
      const curPos = axis === 'col' ? ev.clientX : ev.clientY;
      const deltaFraction = (curPos - startPos) / avail;
      const updated = resizeTrackPair(baseWeights, index, deltaFraction);
      if (axis === 'col') {
        state.colWeights = updated;
      } else {
        state.rowWeights = updated;
      }
      renderLayout();
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      gutterEl.classList.remove('dragging');
      hideDragShield();
      scheduleSave();
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function startGridSwapDrag(sourcePane, startEvent) {
    let targetPane = null;
    showDragShield('grabbing');

    const findPaneAt = (clientX, clientY) => {
      for (const p of state.panes) {
        if (p.id === sourcePane.id || p.el.style.display === 'none') continue;
        const r = p.el.getBoundingClientRect();
        if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
          return p;
        }
      }
      return null;
    };

    const onMove = (ev) => {
      if (Math.hypot(ev.clientX - startEvent.clientX, ev.clientY - startEvent.clientY) < 6) {
        return;
      }
      const hovered = findPaneAt(ev.clientX, ev.clientY);
      if (targetPane && targetPane !== hovered) {
        targetPane.el.classList.remove('drop-target');
      }
      targetPane = hovered;
      if (targetPane) {
        targetPane.el.classList.add('drop-target');
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      hideDragShield();

      if (targetPane) {
        targetPane.el.classList.remove('drop-target');
        const srcIdx = state.panes.findIndex((p) => p.id === sourcePane.id);
        const dstIdx = state.panes.findIndex((p) => p.id === targetPane.id);
        if (srcIdx !== -1 && dstIdx !== -1 && srcIdx !== dstIdx) {
          const temp = state.panes[srcIdx];
          state.panes[srcIdx] = state.panes[dstIdx];
          state.panes[dstIdx] = temp;
          renderLayout();
          scheduleSave();
        }
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function startFreeformMove(pane, startEvent) {
    const startX = startEvent.clientX;
    const startY = startEvent.clientY;
    const origin = { ...pane.freeRect };
    const { width: wsW, height: wsH } = getWorkspaceSize();

    showDragShield('grabbing');

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      pane.freeRect = clampFreeformRect(
        {
          ...origin,
          x: origin.x + dx,
          y: origin.y + dy,
        },
        wsW,
        wsH
      );
      applyPaneRect(pane, pane.freeRect);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      hideDragShield();
      scheduleSave();
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function startFreeformResize(pane, dir, startEvent) {
    const startX = startEvent.clientX;
    const startY = startEvent.clientY;
    const origin = { ...pane.freeRect };
    const { width: wsW, height: wsH } = getWorkspaceSize();
    const minW = window.LayoutEngine.MIN_FREEFORM_WIDTH;
    const minH = window.LayoutEngine.MIN_FREEFORM_HEIGHT;

    const cursorMap = {
      n: 'ns-resize',
      s: 'ns-resize',
      e: 'ew-resize',
      w: 'ew-resize',
      ne: 'nesw-resize',
      sw: 'nesw-resize',
      nw: 'nwse-resize',
      se: 'nwse-resize',
    };
    showDragShield(cursorMap[dir] || 'default');

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      let { x, y, width, height } = origin;

      if (dir.includes('e')) {
        width = Math.max(minW, Math.min(wsW - x, origin.width + dx));
      }
      if (dir.includes('s')) {
        height = Math.max(minH, Math.min(wsH - y, origin.height + dy));
      }
      if (dir.includes('w')) {
        const right = origin.x + origin.width;
        const nextX = Math.max(0, Math.min(right - minW, origin.x + dx));
        x = nextX;
        width = right - nextX;
      }
      if (dir.includes('n')) {
        const bottom = origin.y + origin.height;
        const nextY = Math.max(0, Math.min(bottom - minH, origin.y + dy));
        y = nextY;
        height = bottom - nextY;
      }

      pane.freeRect = { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
      applyPaneRect(pane, pane.freeRect);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      hideDragShield();
      scheduleSave();
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function syncToolbarUI() {
    modeGridBtn.classList.toggle('active', state.mode === 'grid');
    modeFreeBtn.classList.toggle('active', state.mode === 'freeform');

    rowsInput.value = String(state.rows);
    colsInput.value = String(state.cols);

    presetBtns.forEach((btn) => {
      const r = Number(btn.dataset.rows);
      const c = Number(btn.dataset.cols);
      btn.classList.toggle('active', state.mode === 'grid' && r === state.rows && c === state.cols);
    });

    document.body.classList.toggle('toolbar-hidden', state.toolbarHidden);
    document.body.classList.toggle('auto-hide-pane-bars', state.autoHidePaneBars);
    autoHideBarsBtn.classList.toggle('active', state.autoHidePaneBars);
  }

  function setToolbarHidden(hidden) {
    state.toolbarHidden = Boolean(hidden);
    syncToolbarUI();
    scheduleSave();
    setTimeout(renderLayout, 200);
  }

  function setAutoHidePaneBars(enabled) {
    state.autoHidePaneBars = Boolean(enabled);
    syncToolbarUI();
    renderLayout();
    scheduleSave();
  }

  // Toolbar bindings
  modeGridBtn.addEventListener('click', () => switchMode('grid'));
  modeFreeBtn.addEventListener('click', () => switchMode('freeform'));

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      setGridDimensions(Number(btn.dataset.rows), Number(btn.dataset.cols));
    });
  });

  const applyCustomGrid = () => {
    const r = Number(rowsInput.value) || 2;
    const c = Number(colsInput.value) || 2;
    setGridDimensions(r, c);
  };

  applyGridBtn.addEventListener('click', applyCustomGrid);
  rowsInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyCustomGrid();
  });
  colsInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyCustomGrid();
  });

  addPaneBtn.addEventListener('click', () => addPane());
  equalizeBtn.addEventListener('click', equalizeLayout);
  autoHideBarsBtn.addEventListener('click', () => setAutoHidePaneBars(!state.autoHidePaneBars));
  hideToolbarBtn.addEventListener('click', () => setToolbarHidden(true));
  revealToolbarBtn.addEventListener('click', () => setToolbarHidden(false));

  if (window.multiWindowAPI) {
    fullscreenBtn.addEventListener('click', async () => {
      await window.multiWindowAPI.toggleFullscreen();
    });

    window.multiWindowAPI.getFullscreen().then((isFs) => {
      document.body.classList.toggle('is-fullscreen', isFs);
      fullscreenBtn.textContent = isFs ? 'Exit Full Screen' : 'Full Screen';
    });

    window.multiWindowAPI.onFullscreenChanged((isFs) => {
      document.body.classList.toggle('is-fullscreen', isFs);
      fullscreenBtn.textContent = isFs ? 'Exit Full Screen' : 'Full Screen';
      renderLayout();
    });

    window.multiWindowAPI.onOpenUrlInNewPane((url) => {
      addPane(url);
    });

    window.multiWindowAPI.onAppShortcut((action) => {
      const activePane = state.panes.find((p) => p.id === state.activePaneId) || state.panes[0];
      if (action === 'new-pane') {
        addPane();
      } else if (action === 'close-pane' && activePane) {
        closePane(activePane.id);
      } else if (action === 'focus-url' && activePane) {
        activePane.urlInput.focus();
        activePane.urlInput.select();
      } else if (action === 'reload-pane' && activePane) {
        activePane.webview.reload();
      } else if (action === 'toggle-toolbar') {
        setToolbarHidden(!state.toolbarHidden);
      } else if (action === 'toggle-auto-hide-bars') {
        setAutoHidePaneBars(!state.autoHidePaneBars);
      } else if (action === 'toggle-maximize' && activePane) {
        toggleMaximizePane(activePane.id);
      }
    });
  }

  // Re-layout on workspace resize
  const resizeObserver = new ResizeObserver(() => renderLayout());
  resizeObserver.observe(workspace);

  // Initialize from saved state or default 2x2
  function init() {
    const saved = loadSavedState();
    if (saved) {
      state.mode = saved.mode === 'freeform' ? 'freeform' : 'grid';
      state.rows = Math.min(8, Math.max(1, Number(saved.rows) || 2));
      state.cols = Math.min(8, Math.max(1, Number(saved.cols) || 2));
      state.colWeights = normalizeWeights(saved.colWeights, state.cols);
      state.rowWeights = normalizeWeights(saved.rowWeights, state.rows);
      state.toolbarHidden = Boolean(saved.toolbarHidden);
      state.autoHidePaneBars =
        saved.autoHidePaneBars === undefined ? true : Boolean(saved.autoHidePaneBars);
      saved.panes.forEach((p) => {
        state.panes.push(createPane(p.url, p.freeRect));
      });
    } else {
      state.rows = 2;
      state.cols = 2;
      state.colWeights = [0.5, 0.5];
      state.rowWeights = [0.5, 0.5];
      DEFAULT_URLS.forEach((u) => {
        state.panes.push(createPane(u));
      });
    }

    if (state.panes.length > 0) {
      setActivePane(state.panes[0].id);
    }
    syncToolbarUI();
    renderLayout();
  }

  init();
})();
