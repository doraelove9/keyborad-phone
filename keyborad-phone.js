/*!
 * keyborad-phone v1.0.0
 * https://github.com/doraelove9/keyborad-phone
 * Mobile-friendly virtual alphanumeric & symbol keyboard with real KeyboardEvent dispatch.
 */
(function (global) {
  'use strict';

  if (typeof global === 'undefined' || !global.document) {
    return;
  }

  var doc = global.document;
  var virtualEvents = new WeakSet();
  var dispatchingVirtualKey = false;
  var lastEventWasVirtual = false;

  var state = {
    output: false,
    optionOpen: false,
    shift: false,
    caps: false,
    ctrl: false,
    alt: false,
    tabMode: 'abc', // 'abc' | 'sym'
    mounted: false,
    host: null,
    shadow: null,
    toggleBtn: null,
    panel: null,
    kbContainer: null,
    statusBadge: null,
    repeatDelayTimer: null,
    repeatLoopTimer: null
  };

  function stopKeyRepeat() {
    if (state.repeatDelayTimer !== null) {
      clearTimeout(state.repeatDelayTimer);
      state.repeatDelayTimer = null;
    }
    if (state.repeatLoopTimer !== null) {
      clearInterval(state.repeatLoopTimer);
      state.repeatLoopTimer = null;
    }
  }

  global.addEventListener('blur', stopKeyRepeat);

  var SPECIAL_KEY_CODES = {
    Backspace: { code: 'Backspace', keyCode: 8 },
    Tab: { code: 'Tab', keyCode: 9 },
    Enter: { code: 'Enter', keyCode: 13 },
    Shift: { code: 'ShiftLeft', keyCode: 16 },
    Control: { code: 'ControlLeft', keyCode: 17 },
    Alt: { code: 'AltLeft', keyCode: 18 },
    Escape: { code: 'Escape', keyCode: 27 },
    ' ': { code: 'Space', keyCode: 32 },
    ArrowLeft: { code: 'ArrowLeft', keyCode: 37 },
    ArrowUp: { code: 'ArrowUp', keyCode: 38 },
    ArrowRight: { code: 'ArrowRight', keyCode: 39 },
    ArrowDown: { code: 'ArrowDown', keyCode: 40 }
  };

  function resolveKeyMeta(key) {
    if (SPECIAL_KEY_CODES[key]) {
      return SPECIAL_KEY_CODES[key];
    }
    if (key.length === 1) {
      var upper = key.toUpperCase();
      var codeChar = upper.charCodeAt(0);
      if (upper >= 'A' && upper <= 'Z') {
        return { code: 'Key' + upper, keyCode: codeChar };
      }
      if (key >= '0' && key <= '9') {
        return { code: 'Digit' + key, keyCode: codeChar };
      }
      return { code: 'Unidentified', keyCode: key.charCodeAt(0) };
    }
    return { code: key, keyCode: 0 };
  }

  function createVirtualKeyboardEvent(type, key) {
    var meta = resolveKeyMeta(key);
    var ev = new KeyboardEvent(type, {
      key: key,
      code: meta.code,
      keyCode: meta.keyCode,
      which: meta.keyCode,
      shiftKey: state.shift || (key.length === 1 && key >= 'A' && key <= 'Z'),
      ctrlKey: state.ctrl,
      altKey: state.alt,
      bubbles: true,
      cancelable: true,
      composed: true
    });

    try {
      Object.defineProperty(ev, 'keyCode', { get: function () { return meta.keyCode; } });
      Object.defineProperty(ev, 'which', { get: function () { return meta.keyCode; } });
    } catch (_) {}

    virtualEvents.add(ev);
    return ev;
  }

  function trackNativeKeyEvent(e) {
    if (!virtualEvents.has(e)) {
      lastEventWasVirtual = false;
    }
  }
  doc.addEventListener('keydown', trackNativeKeyEvent, true);
  doc.addEventListener('keyup', trackNativeKeyEvent, true);

  function getActiveInputTarget() {
    var el = doc.activeElement;
    if (!el || el === state.host || el === doc.body || el === doc.documentElement) {
      return null;
    }
    var tag = el.tagName ? el.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable) {
      return el;
    }
    return null;
  }

  function applyTextEdit(target, key) {
    if (!target) return;
    var tag = target.tagName ? target.tagName.toUpperCase() : '';

    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (target.readOnly || target.disabled) return;
      var start = typeof target.selectionStart === 'number' ? target.selectionStart : target.value.length;
      var end = typeof target.selectionEnd === 'number' ? target.selectionEnd : target.value.length;
      var val = target.value;

      if (key === 'Backspace') {
        if (start !== end) {
          target.value = val.slice(0, start) + val.slice(end);
          target.setSelectionRange(start, start);
        } else if (start > 0) {
          target.value = val.slice(0, start - 1) + val.slice(end);
          target.setSelectionRange(start - 1, start - 1);
        }
      } else if (key === 'Enter') {
        if (tag === 'TEXTAREA') {
          target.value = val.slice(0, start) + '\n' + val.slice(end);
          target.setSelectionRange(start + 1, start + 1);
        } else if (target.form && typeof target.form.requestSubmit === 'function') {
          target.form.requestSubmit();
          return;
        }
      } else if (key.length === 1 && !state.ctrl && !state.alt) {
        target.value = val.slice(0, start) + key + val.slice(end);
        target.setSelectionRange(start + 1, start + 1);
      } else {
        return;
      }

      target.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    } else if (target.isContentEditable) {
      if (key === 'Backspace') {
        doc.execCommand('delete', false, null);
      } else if (key === 'Enter') {
        doc.execCommand('insertLineBreak', false, null);
      } else if (key.length === 1 && !state.ctrl && !state.alt) {
        doc.execCommand('insertText', false, key);
      }
    }
  }

  function dispatchVirtualKey(rawKey) {
    var key = rawKey;
    if (key.length === 1 && /[a-z]/i.test(key)) {
      var upper = state.shift !== state.caps;
      key = upper ? key.toUpperCase() : key.toLowerCase();
    }

    var target = getActiveInputTarget() || doc.activeElement || doc.body || doc;
    var downEv = createVirtualKeyboardEvent('keydown', key);

    dispatchingVirtualKey = true;
    lastEventWasVirtual = true;

    var notCancelled = target.dispatchEvent(downEv);

    if (key.length === 1 || key === 'Enter') {
      var pressEv = createVirtualKeyboardEvent('keypress', key);
      target.dispatchEvent(pressEv);
    }

    if (notCancelled) {
      applyTextEdit(getActiveInputTarget(), key);
    }

    var upEv = createVirtualKeyboardEvent('keyup', key);
    target.dispatchEvent(upEv);

    dispatchingVirtualKey = false;

    var changedMod = false;
    if (state.shift && !state.caps) {
      state.shift = false;
      changedMod = true;
    }
    if (state.ctrl) {
      state.ctrl = false;
      changedMod = true;
    }
    if (state.alt) {
      state.alt = false;
      changedMod = true;
    }
    if (changedMod) {
      renderKeyboard();
    }
  }

  var LAYOUT_ABC_LOWER = [
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', "'"],
    [{ type: 'shift', label: '⇧' }, 'z', 'x', 'c', 'v', 'b', 'n', 'm', { type: 'key', key: 'Backspace', label: '⌫', wide: 1.5 }],
    [
      { type: 'tab', target: 'sym', label: '!#1' },
      { type: 'mod', mod: 'ctrl', label: 'Ctrl' },
      { type: 'key', key: ' ', label: 'Space', wide: 3.2 },
      { type: 'key', key: '.', label: '.' },
      { type: 'key', key: 'Enter', label: '⏎', accent: true, wide: 1.6 }
    ]
  ];

  var LAYOUT_SYM = [
    ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')'],
    ['-', '_', '=', '+', '[', ']', '{', '}', '\\', '|'],
    [';', ':', '"', "'", '<', '>', ',', '.', '/', '?'],
    ['`', '~', '€', '¥', { type: 'key', key: 'Escape', label: 'Esc' }, { type: 'key', key: 'Tab', label: 'Tab' }, { type: 'key', key: 'ArrowLeft', label: '←' }, { type: 'key', key: 'ArrowUp', label: '↑' }, { type: 'key', key: 'ArrowDown', label: '↓' }, { type: 'key', key: 'ArrowRight', label: '→' }],
    [
      { type: 'tab', target: 'abc', label: 'ABC' },
      { type: 'mod', mod: 'alt', label: 'Alt' },
      { type: 'key', key: ' ', label: 'Space', wide: 3.2 },
      { type: 'key', key: 'Backspace', label: '⌫', wide: 1.4 },
      { type: 'key', key: 'Enter', label: '⏎', accent: true, wide: 1.6 }
    ]
  ];

  function createStyles() {
    return [
      ':host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }',
      '.kp-wrap { position: fixed; top: 0; left: 0; width: 100%; height: 0; z-index: 2147483647; pointer-events: none; }',
      '.kp-fab {',
      '  position: fixed; top: 14px; right: 14px; width: 44px; height: 44px;',
      '  border-radius: 12px; border: 1px solid rgba(255,255,255,0.18);',
      '  background: rgba(24, 24, 32, 0.92); color: #fff;',
      '  box-shadow: 0 6px 18px rgba(0,0,0,0.28);',
      '  display: flex; align-items: center; justify-content: center;',
      '  cursor: pointer; pointer-events: auto; user-select: none; -webkit-tap-highlight-color: transparent;',
      '  transition: transform 0.15s ease, background 0.15s ease;',
      '}',
      '.kp-fab:hover { background: rgba(45, 95, 245, 0.95); transform: scale(1.05); }',
      '.kp-fab.active { background: #2d5ff5; }',
      '.kp-fab svg { width: 22px; height: 22px; fill: currentColor; }',
      '.kp-panel {',
      '  position: fixed; left: 50%; bottom: 12px; transform: translateX(-50%);',
      '  width: min(560px, calc(100vw - 16px));',
      '  background: rgba(20, 22, 30, 0.96); backdrop-filter: blur(12px);',
      '  border: 1px solid rgba(255,255,255,0.14); border-radius: 16px;',
      '  box-shadow: 0 14px 36px rgba(0,0,0,0.45);',
      '  padding: 10px 8px 12px; color: #f3f4f6;',
      '  pointer-events: auto; display: none; box-sizing: border-box;',
      '  touch-action: manipulation; user-select: none;',
      '}',
      '.kp-panel.open { display: block; }',
      '.kp-header {',
      '  display: flex; align-items: center; justify-content: space-between;',
      '  padding: 2px 6px 8px; font-size: 12px; color: #9ca3af;',
      '}',
      '.kp-title { display: flex; align-items: center; gap: 8px; font-weight: 600; color: #e5e7eb; }',
      '.kp-badge { font-size: 10px; padding: 2px 6px; border-radius: 999px; background: rgba(45,95,245,0.25); color: #93c5fd; }',
      '.kp-actions { display: flex; align-items: center; gap: 6px; }',
      '.kp-mini-btn {',
      '  background: rgba(255,255,255,0.08); border: none; color: #e5e7eb;',
      '  border-radius: 8px; padding: 4px 8px; font-size: 11px; cursor: pointer;',
      '}',
      '.kp-mini-btn.on { background: #2d5ff5; color: #fff; }',
      '.kp-rows { display: flex; flex-direction: column; gap: 6px; }',
      '.kp-row { display: flex; gap: 4px; width: 100%; }',
      '.kp-key {',
      '  flex: 1 1 0; min-width: 0; height: 40px;',
      '  border-radius: 8px; border: 1px solid rgba(255,255,255,0.08);',
      '  background: rgba(255,255,255,0.1); color: #fff;',
      '  font-size: 15px; font-weight: 500;',
      '  display: flex; align-items: center; justify-content: center;',
      '  cursor: pointer; -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; user-select: none;',
      '  transition: background 0.08s ease, transform 0.06s ease;',
      '}',
      '.kp-key:active, .kp-key.pressed { background: rgba(255,255,255,0.28); transform: scale(0.96); }',
      '.kp-key.active-mod { background: #2d5ff5; border-color: #60a5fa; }',
      '.kp-key.accent { background: #2d5ff5; font-weight: 600; }',
      '.kp-key.fn { background: rgba(255,255,255,0.06); font-size: 13px; color: #d1d5db; }',
      '@media (max-width: 420px) { .kp-key { height: 38px; font-size: 14px; } }'
    ].join('\n');
  }

  function ensureMounted() {
    if (state.mounted) return;
    var host = doc.createElement('div');
    host.id = 'keyborad-phone-root';
    var shadow = host.attachShadow({ mode: 'open' });

    var styleEl = doc.createElement('style');
    styleEl.textContent = createStyles();

    var wrap = doc.createElement('div');
    wrap.className = 'kp-wrap';

    var fab = doc.createElement('button');
    fab.type = 'button';
    fab.className = 'kp-fab';
    fab.title = 'keyborad-phone options';
    fab.setAttribute('aria-label', 'Toggle virtual keyboard');
    fab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 5H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2V8zm0 3h2v2h-2v-2zM8 8h2v2H8V8zm0 3h2v2H8v-2zm-1 2H5v-2h2v2zm0-3H5V8h2v2zm9 7H8v-2h8v2zm0-4h-2v-2h2v2zm0-3h-2V8h2v2zm3 3h-2v-2h2v2zm0-3h-2V8h2v2z"/></svg>';

    fab.addEventListener('pointerdown', function (e) {
      e.preventDefault();
    });
    fab.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      toggleOption(!state.optionOpen);
    });

    var panel = doc.createElement('div');
    panel.className = 'kp-panel';
    panel.addEventListener('pointerdown', function (e) {
      e.preventDefault();
    });

    var header = doc.createElement('div');
    header.className = 'kp-header';

    var title = doc.createElement('div');
    title.className = 'kp-title';
    title.innerHTML = '<span>⌨️ keyborad-phone</span>';

    var badge = doc.createElement('span');
    badge.className = 'kp-badge';
    badge.textContent = 'ABC';
    title.appendChild(badge);

    var actions = doc.createElement('div');
    actions.className = 'kp-actions';

    var capsBtn = doc.createElement('button');
    capsBtn.type = 'button';
    capsBtn.className = 'kp-mini-btn';
    capsBtn.textContent = 'Caps';
    capsBtn.addEventListener('click', function () {
      state.caps = !state.caps;
      capsBtn.classList.toggle('on', state.caps);
      renderKeyboard();
    });

    var closeBtn = doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'kp-mini-btn';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', function () {
      toggleOption(false);
    });

    actions.appendChild(capsBtn);
    actions.appendChild(closeBtn);
    header.appendChild(title);
    header.appendChild(actions);

    var kbContainer = doc.createElement('div');
    kbContainer.className = 'kp-rows';

    panel.appendChild(header);
    panel.appendChild(kbContainer);
    wrap.appendChild(fab);
    wrap.appendChild(panel);
    shadow.appendChild(styleEl);
    shadow.appendChild(wrap);

    var attach = function () {
      if (doc.body && !host.parentNode) {
        doc.body.appendChild(host);
      }
    };
    if (doc.body) {
      attach();
    } else {
      doc.addEventListener('DOMContentLoaded', attach, { once: true });
    }

    state.mounted = true;
    state.host = host;
    state.shadow = shadow;
    state.toggleBtn = fab;
    state.panel = panel;
    state.kbContainer = kbContainer;
    state.statusBadge = badge;

    renderKeyboard();
  }

  function renderKeyboard() {
    stopKeyRepeat();
    if (!state.kbContainer) return;
    state.kbContainer.innerHTML = '';

    var layout = state.tabMode === 'sym' ? LAYOUT_SYM : LAYOUT_ABC_LOWER;
    if (state.statusBadge) {
      var modeLabel = state.tabMode === 'sym' ? 'SYM' : (state.shift !== state.caps ? 'ABC' : 'abc');
      state.statusBadge.textContent = modeLabel;
    }

    layout.forEach(function (row) {
      var rowEl = doc.createElement('div');
      rowEl.className = 'kp-row';

      row.forEach(function (item) {
        var def = typeof item === 'string' ? { type: 'key', key: item, label: item } : item;
        var btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'kp-key';

        var displayLabel = def.label;
        if (def.type === 'key' && def.key.length === 1 && /[a-z]/i.test(def.key)) {
          displayLabel = (state.shift !== state.caps) ? def.key.toUpperCase() : def.key.toLowerCase();
        }
        btn.textContent = displayLabel;

        if (def.wide) {
          btn.style.flexGrow = String(def.wide);
        }
        if (def.accent) {
          btn.classList.add('accent');
        } else if (def.type !== 'key' || def.key.length > 1) {
          btn.classList.add('fn');
        }

        if (def.type === 'shift' && state.shift) {
          btn.classList.add('active-mod');
        }
        if (def.type === 'mod' && state[def.mod]) {
          btn.classList.add('active-mod');
        }

        var isBackspace = def.type === 'key' && def.key === 'Backspace';
        var handledByPointer = false;

        btn.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          btn.classList.add('pressed');
          if (isBackspace) {
            handledByPointer = true;
            stopKeyRepeat();
            dispatchVirtualKey('Backspace');
            state.repeatDelayTimer = setTimeout(function () {
              state.repeatLoopTimer = setInterval(function () {
                dispatchVirtualKey('Backspace');
              }, 65);
            }, 380);
          }
        });
        btn.addEventListener('pointerup', function () {
          btn.classList.remove('pressed');
          if (isBackspace) stopKeyRepeat();
        });
        btn.addEventListener('pointercancel', function () {
          btn.classList.remove('pressed');
          if (isBackspace) stopKeyRepeat();
        });
        btn.addEventListener('pointerleave', function () {
          btn.classList.remove('pressed');
          if (isBackspace) stopKeyRepeat();
        });
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          if (isBackspace && handledByPointer) {
            handledByPointer = false;
            return;
          }
          if (def.type === 'shift') {
            state.shift = !state.shift;
            renderKeyboard();
          } else if (def.type === 'mod') {
            state[def.mod] = !state[def.mod];
            renderKeyboard();
          } else if (def.type === 'tab') {
            state.tabMode = def.target;
            renderKeyboard();
          } else {
            dispatchVirtualKey(def.key);
          }
        });

        rowEl.appendChild(btn);
      });

      state.kbContainer.appendChild(rowEl);
    });
  }

  function syncVisibility() {
    if (!state.output) {
      state.optionOpen = false;
      if (state.host) {
        state.host.style.display = 'none';
      }
      return;
    }

    ensureMounted();
    state.host.style.display = '';
    if (state.panel) {
      state.panel.classList.toggle('open', state.optionOpen);
    }
    if (state.toggleBtn) {
      state.toggleBtn.classList.toggle('active', state.optionOpen);
    }
  }

  function toggleOption(next) {
    if (!next) stopKeyRepeat();
    state.optionOpen = Boolean(next);
    syncVisibility();
    return state.optionOpen;
  }

  function isKeyOption() {
    return Boolean(state.output && state.optionOpen);
  }

  function isKey(event) {
    if (event && typeof event === 'object') {
      return virtualEvents.has(event);
    }
    return Boolean(dispatchingVirtualKey || lastEventWasVirtual);
  }

  var keyborad = {
    version: '1.0.0',
    isKeyOption: isKeyOption,
    isKey: isKey,
    open: function () {
      if (!state.output) state.output = true;
      return toggleOption(true);
    },
    close: function () {
      return toggleOption(false);
    },
    toggle: function () {
      if (!state.output) state.output = true;
      return toggleOption(!state.optionOpen);
    },
    press: function (key) {
      dispatchVirtualKey(String(key));
    }
  };

  Object.defineProperty(keyborad, 'output', {
    enumerable: true,
    get: function () {
      return state.output;
    },
    set: function (val) {
      state.output = Boolean(val);
      syncVisibility();
    }
  });

  global.keyborad = keyborad;
  global.isKeyOption = isKeyOption;
  global.isKey = isKey;
})(typeof window !== 'undefined' ? window : this);
