# Multi-Window Browser

An Electron + Chromium desktop application for macOS that lets you open and arrange any `m × n` number of live Chrome/web tabs in full screen (e.g., `2×2`, `3×3`, `4×4`, `2×4`, or any custom `m × n`), with full resizing and dragging support.

## Features

- **Any `m × n` Full-Screen Grid**: Quick presets (`1×2`, `2×1`, `2×2`, `2×3`, `3×3`, `4×4`) plus custom `Rows × Cols` inputs (`1–8 × 1–8`).
- **Resizable Grid Gutters**: Drag the dividers between any columns or rows to resize panes proportionally.
- **Drag-to-Swap in Grid Mode**: Drag any pane's `⋮⋮` handle onto another pane to swap their positions.
- **Freeform Drag & Resize Mode**: Switch to **Freeform** to drag any window anywhere and resize from any of the 8 edges/corners, or click **Equalize** to tile them back into a grid.
- **Full Chrome-Engine Panes**: Uses Chromium `<webview>` with a shared session (`persist:multiwindow`), Back/Forward/Reload, address/search bar, favicon, loading bar, single-pane Maximize/Restore, and `target="_blank"` opening in a new pane.
- **Distraction-Free Full Screen**: Native macOS Full Screen (`Cmd+Ctrl+F`) + hideable toolbar (`Cmd+Shift+B`).

## Run

```bash
npm install
npm start
```

## Shortcuts

- `Cmd+T` — Add a new pane
- `Cmd+W` — Close active pane
- `Cmd+L` — Focus active pane URL bar
- `Cmd+R` — Reload active pane
- `Cmd+Shift+M` — Maximize / restore active pane
- `Cmd+Shift+B` — Hide / show top toolbar
- `Cmd+Ctrl+F` — Toggle macOS Full Screen
