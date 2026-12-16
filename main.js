const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const { FULLSCREEN_SHIM } = require('./fullscreen-shim');

let mainWindow = null;

function getCleanUserAgent(ua) {
  return ua
    .replace(/\sElectron\/[\d.]+/g, '')
    .replace(/\smulti-window\/[\d.]+/g, '');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 720,
    minHeight: 500,
    backgroundColor: '#152033',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 14, y: 12 },
    fullscreen: true,
    fullscreenable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      spellcheck: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.webContents.on('will-attach-webview', (_event, webPreferences) => {
    webPreferences.preload = path.join(__dirname, 'webview-preload.js');
  });

  mainWindow.on('enter-full-screen', () => {
    mainWindow?.webContents.send('fullscreen-changed', true);
  });

  mainWindow.on('leave-full-screen', () => {
    mainWindow?.webContents.send('fullscreen-changed', false);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const sendShortcut = (action) => {
    mainWindow?.webContents.send('app-shortcut', action);
  };

  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Pane',
          accelerator: 'CmdOrCtrl+T',
          click: () => sendShortcut('new-pane'),
        },
        {
          label: 'Close Active Pane',
          accelerator: 'CmdOrCtrl+W',
          click: () => sendShortcut('close-pane'),
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Focus Address Bar',
          accelerator: 'CmdOrCtrl+L',
          click: () => sendShortcut('focus-url'),
        },
        {
          label: 'Reload Active Pane',
          accelerator: 'CmdOrCtrl+R',
          click: () => sendShortcut('reload-pane'),
        },
        {
          label: 'Toggle Top Config Bar',
          accelerator: 'CmdOrCtrl+Shift+B',
          click: () => sendShortcut('toggle-toolbar'),
        },
        {
          label: 'Toggle Auto-Hide Address Bars',
          accelerator: 'CmdOrCtrl+Shift+A',
          click: () => sendShortcut('toggle-auto-hide-bars'),
        },
        {
          label: 'Toggle Maximize Active Pane',
          accelerator: 'CmdOrCtrl+Shift+M',
          click: () => sendShortcut('toggle-maximize'),
        },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools' },
      ],
    },
    {
      label: 'Window',
      submenu: [{ role: 'minimize' }, { role: 'zoom' }, ...(isMac ? [{ role: 'front' }] : [])],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.on('web-contents-created', (_event, contents) => {
  contents.setUserAgent(getCleanUserAgent(contents.getUserAgent()));

  if (contents.getType() === 'webview') {
    contents.on('did-frame-finish-load', () => {
      try {
        for (const frame of contents.mainFrame.framesInSubtree) {
          frame.executeJavaScript(FULLSCREEN_SHIM).catch(() => {});
        }
      } catch (_err) {
        // Ignore disposed frame errors
      }
    });

    contents.setWindowOpenHandler(({ url }) => {
      if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
        mainWindow?.webContents.send('open-url-in-new-pane', url);
      }
      return { action: 'deny' };
    });

    contents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      const cmdOrCtrl = process.platform === 'darwin' ? input.meta : input.control;

      if (cmdOrCtrl && input.key.toLowerCase() === 'l') {
        event.preventDefault();
        mainWindow?.webContents.send('app-shortcut', 'focus-url');
      } else if (cmdOrCtrl && input.key.toLowerCase() === 't') {
        event.preventDefault();
        mainWindow?.webContents.send('app-shortcut', 'new-pane');
      } else if (cmdOrCtrl && input.key.toLowerCase() === 'w') {
        event.preventDefault();
        mainWindow?.webContents.send('app-shortcut', 'close-pane');
      } else if (cmdOrCtrl && input.key.toLowerCase() === 'r' && !input.shift) {
        event.preventDefault();
        mainWindow?.webContents.send('app-shortcut', 'reload-pane');
      } else if (cmdOrCtrl && input.shift && input.key.toLowerCase() === 'b') {
        event.preventDefault();
        mainWindow?.webContents.send('app-shortcut', 'toggle-toolbar');
      } else if (cmdOrCtrl && input.shift && input.key.toLowerCase() === 'a') {
        event.preventDefault();
        mainWindow?.webContents.send('app-shortcut', 'toggle-auto-hide-bars');
      } else if (cmdOrCtrl && input.shift && input.key.toLowerCase() === 'm') {
        event.preventDefault();
        mainWindow?.webContents.send('app-shortcut', 'toggle-maximize');
      }
    });
  }
});

ipcMain.handle('toggle-fullscreen', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

ipcMain.handle('get-fullscreen', () => {
  return mainWindow ? mainWindow.isFullScreen() : false;
});

app.whenReady().then(() => {
  buildMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
