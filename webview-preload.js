const { webFrame } = require('electron');
const { FULLSCREEN_SHIM } = require('./fullscreen-shim');

try {
  webFrame.executeJavaScript(FULLSCREEN_SHIM);
} catch (_err) {
  // Ignore if frame is not ready
}
