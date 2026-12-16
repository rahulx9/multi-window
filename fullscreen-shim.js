const FULLSCREEN_SHIM = `
(function () {
  if (window.__mwFullscreenShimmed) return;
  window.__mwFullscreenShimmed = true;

  let fsElement = null;
  let styleEl = null;

  function ensureStyle() {
    if (styleEl && styleEl.isConnected) return;
    styleEl = document.createElement('style');
    styleEl.id = '__mw-fullscreen-style';
    styleEl.textContent = \`
      html.__mw-fs-lock,
      body.__mw-fs-lock {
        overflow: hidden !important;
      }
      *:has([data-mw-fullscreen="true"]) {
        transform: none !important;
        filter: none !important;
        perspective: none !important;
        contain: none !important;
        clip-path: none !important;
        mask: none !important;
        overflow: visible !important;
        z-index: auto !important;
      }
      [data-mw-fullscreen="true"] {
        position: fixed !important;
        inset: 0 !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        min-width: 100vw !important;
        min-height: 100vh !important;
        max-width: 100vw !important;
        max-height: 100vh !important;
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
        border-radius: 0 !important;
        z-index: 2147483647 !important;
        background: #000 !important;
      }
    \`;
    (document.head || document.documentElement).appendChild(styleEl);
  }

  function dispatchFsEvents(target) {
    document.dispatchEvent(new Event('fullscreenchange', { bubbles: true }));
    document.dispatchEvent(new Event('webkitfullscreenchange', { bubbles: true }));
    if (target && target !== document) {
      target.dispatchEvent(new Event('fullscreenchange', { bubbles: true }));
      target.dispatchEvent(new Event('webkitfullscreenchange', { bubbles: true }));
    }
    window.dispatchEvent(new Event('resize'));
  }

  function enterEncapsulatedFullscreen(el) {
    if (!el || !(el instanceof Element)) return Promise.resolve();
    if (fsElement && fsElement !== el) {
      fsElement.removeAttribute('data-mw-fullscreen');
    }

    ensureStyle();
    fsElement = el;
    el.setAttribute('data-mw-fullscreen', 'true');
    document.documentElement.classList.add('__mw-fs-lock');
    if (document.body) document.body.classList.add('__mw-fs-lock');

    if (window !== window.top && window.parent) {
      window.parent.postMessage({ type: '__mw_iframe_fs_enter' }, '*');
    }

    dispatchFsEvents(el);
    return Promise.resolve();
  }

  function exitEncapsulatedFullscreen() {
    if (!fsElement) return Promise.resolve();
    const prev = fsElement;
    fsElement.removeAttribute('data-mw-fullscreen');
    fsElement = null;
    document.documentElement.classList.remove('__mw-fs-lock');
    if (document.body) document.body.classList.remove('__mw-fs-lock');

    if (window !== window.top && window.parent) {
      window.parent.postMessage({ type: '__mw_iframe_fs_exit' }, '*');
    }

    dispatchFsEvents(prev);
    return Promise.resolve();
  }

  const defineDocProp = (prop, getter) => {
    try {
      Object.defineProperty(Document.prototype, prop, {
        configurable: true,
        get: getter,
      });
    } catch (_e) {}
  };

  defineDocProp('fullscreenElement', () => fsElement);
  defineDocProp('webkitFullscreenElement', () => fsElement);
  defineDocProp('webkitCurrentFullScreenElement', () => fsElement);
  defineDocProp('fullscreen', () => Boolean(fsElement));
  defineDocProp('webkitIsFullScreen', () => Boolean(fsElement));
  defineDocProp('fullscreenEnabled', () => true);
  defineDocProp('webkitFullscreenEnabled', () => true);

  Element.prototype.requestFullscreen = function () {
    return enterEncapsulatedFullscreen(this);
  };
  Element.prototype.webkitRequestFullscreen = function () {
    return enterEncapsulatedFullscreen(this);
  };
  Element.prototype.webkitRequestFullScreen = function () {
    return enterEncapsulatedFullscreen(this);
  };

  if (typeof HTMLVideoElement !== 'undefined') {
    HTMLVideoElement.prototype.webkitEnterFullscreen = function () {
      enterEncapsulatedFullscreen(this);
    };
    HTMLVideoElement.prototype.webkitExitFullscreen = function () {
      exitEncapsulatedFullscreen();
    };
  }

  Document.prototype.exitFullscreen = function () {
    return exitEncapsulatedFullscreen();
  };
  Document.prototype.webkitExitFullscreen = function () {
    return exitEncapsulatedFullscreen();
  };
  Document.prototype.webkitCancelFullScreen = function () {
    return exitEncapsulatedFullscreen();
  };

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && fsElement) {
        e.stopPropagation();
        exitEncapsulatedFullscreen();
      }
    },
    true
  );

  window.addEventListener('message', (e) => {
    if (!e.data || typeof e.data !== 'object') return;
    if (e.data.type === '__mw_iframe_fs_enter') {
      const iframes = document.querySelectorAll('iframe');
      for (const frame of iframes) {
        if (frame.contentWindow === e.source) {
          enterEncapsulatedFullscreen(frame);
          break;
        }
      }
    } else if (e.data.type === '__mw_iframe_fs_exit') {
      if (fsElement && fsElement.tagName === 'IFRAME') {
        exitEncapsulatedFullscreen();
      }
    }
  });
})();
`;

module.exports = { FULLSCREEN_SHIM };
