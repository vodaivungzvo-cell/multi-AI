/* Multi-AI in-app keyboard: bilingual Vietnamese/English, caret-safe editing. */
(function () {
  'use strict';
  const KEY = 'multi-ai-keyboard-settings-v2';
  const defaults = { enabled: true, showNumbers: true, showVietnamese: true, enterSends: true, language: 'vi' };
  const mobile = () => window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const accents = 'ă â ê ô ơ ư đ á à ả ã ạ ấ ầ ẩ ẫ ậ ắ ằ ẳ ẵ ặ é è ẻ ẽ ẹ ế ề ể ễ ệ ó ò ỏ õ ọ ố ồ ổ ỗ ộ ớ ờ ở ỡ ợ ú ù ủ ũ ụ ứ ừ ử ữ ự í ì ỉ ĩ ị ý ỳ ỷ ỹ ỵ'.split(' ');
  function read() {
    try { const current = localStorage.getItem(KEY); const old = JSON.parse(current || localStorage.getItem('multi-ai-keyboard-settings-v1') || '{}'); return { ...defaults, ...old, language: old.language === 'en' ? 'en' : 'vi' }; }
    catch (_) { return { ...defaults }; }
  }
  function mount() {
    const input = document.getElementById('prompt-input');
    const toggle = document.getElementById('app-keyboard-toggle');
    const footer = document.querySelector('footer .max-w-4xl');
    if (!input || !toggle || !footer || document.getElementById('app-keyboard-panel')) return;
    let prefs = read(), selectionStart = input.value.length, selectionEnd = selectionStart, shifted = false;
    const originalInputMode = input.getAttribute('inputmode');
    const originalSpellcheck = input.getAttribute('spellcheck');
    const originalAutocapitalize = input.getAttribute('autocapitalize');
    const originalAutocorrect = input.getAttribute('autocorrect');
    input.setAttribute('spellcheck', 'false');
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('autocorrect', 'off');
    const style = document.createElement('style');
    style.textContent = [
      '#app-keyboard-panel{display:none;margin:9px 0 2px;padding:9px;border:1px solid rgba(139,92,246,.42);border-radius:18px;background:linear-gradient(145deg,#19172b,#10111c);box-shadow:0 10px 24px #0004;user-select:none;touch-action:manipulation}',
      '#app-keyboard-panel.open{display:block}',
      '.app-kb-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;color:#c4b5fd;font-size:11px;font-weight:800}',
      '.app-kb-toolbar button{padding:5px 8px;border:1px solid #4c4077;border-radius:8px;color:#ddd6fe;background:#242039}',
      '.app-kb-row{display:flex;justify-content:center;gap:5px;margin:5px 0}',
      '.app-kb-key{flex:1;min-width:0;min-height:42px;padding:6px 2px;border:1px solid rgba(148,163,184,.2);border-radius:10px;background:linear-gradient(180deg,#302e45,#1d1c2c);color:#f4f4f5;font-size:14px;font-weight:600;box-shadow:0 2px 0 rgba(0,0,0,.3);touch-action:manipulation}',
      '.app-kb-key:active{background:#51418a;transform:translateY(1px)}',
      '.app-kb-key.wide{flex:1.45;font-size:12px;color:#ddd6fe}.app-kb-key.space{flex:4}',
      '.app-kb-accent-row{display:flex;gap:4px;overflow-x:auto;padding:4px 0;scrollbar-width:thin}',
      '.app-kb-accent-row .app-kb-key{flex:0 0 34px;min-height:35px}',
      '@media(max-width:420px){#app-keyboard-panel{padding:7px}.app-kb-row{gap:4px}.app-kb-key{min-height:39px;font-size:13px}}',
      '@media(prefers-reduced-motion:reduce){.app-kb-key{transition:none!important}}'
    ].join('');
    document.head.appendChild(style);
    const panel = document.createElement('section');
    panel.id = 'app-keyboard-panel';
    panel.setAttribute('aria-label', 'Bàn phím tích hợp tiếng Việt và tiếng Anh');
    panel.innerHTML =
      '<div class="app-kb-toolbar"><span>⌨ MULTI-AI KEYBOARD</span><div class="flex items-center gap-2"><button id="app-kb-language" type="button">🌐 VI</button><button id="app-kb-settings-open" type="button">⚙ Cài đặt</button><button id="app-kb-hide" type="button">Ẩn ✕</button></div></div>' +
      '<div id="app-kb-number-row" class="app-kb-row"></div>' +
      '<div class="app-kb-row" data-keys="qwertyuiop"></div>' +
      '<div class="app-kb-row" data-keys="asdfghjkl"></div>' +
      '<div class="app-kb-row"><button type="button" class="app-kb-key wide" data-key="SHIFT">⇧</button><div class="app-kb-row" data-keys="zxcvbnm" style="flex:7;margin:0"></div><button type="button" class="app-kb-key wide" data-key="BACKSPACE">⌫</button></div>' +
      '<div id="app-kb-vietnamese" class="app-kb-accent-row" aria-label="Ký tự tiếng Việt"></div>' +
      '<div class="app-kb-row"><button type="button" class="app-kb-key wide" data-key=",">,</button><button type="button" class="app-kb-key space" data-key="SPACE">Space</button><button type="button" class="app-kb-key wide" data-key=".">.</button><button type="button" class="app-kb-key wide" data-key="ENTER">↵</button></div>';
    footer.appendChild(panel);
    const $ = id => document.getElementById(id);
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (_) {} };
    function rememberSelection() {
      try { selectionStart = input.selectionStart ?? input.value.length; selectionEnd = input.selectionEnd ?? selectionStart; }
      catch (_) { selectionStart = selectionEnd = input.value.length; }
    }
    function setMobileInputMode(active) {
      if (active && mobile()) input.setAttribute('inputmode', 'none');
      else if (originalInputMode === null) input.removeAttribute('inputmode');
      else input.setAttribute('inputmode', originalInputMode);
      if (active) {
        input.setAttribute('spellcheck', 'false');
        input.setAttribute('autocapitalize', 'off');
        input.setAttribute('autocorrect', 'off');
      } else {
        if (originalSpellcheck === null) input.removeAttribute('spellcheck'); else input.setAttribute('spellcheck', originalSpellcheck);
        if (originalAutocapitalize === null) input.removeAttribute('autocapitalize'); else input.setAttribute('autocapitalize', originalAutocapitalize);
        if (originalAutocorrect === null) input.removeAttribute('autocorrect'); else input.setAttribute('autocorrect', originalAutocorrect);
      }
    }
    function open() {
      if (!prefs.enabled) return;
      panel.classList.add('open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.classList.add('text-violet-300');
      setMobileInputMode(true);
      input.focus({ preventScroll: true });
      rememberSelection();
    }
    function close() {
      panel.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.classList.remove('text-violet-300');
      setMobileInputMode(false);
      input.blur();
    }
    function render() {
      $('app-kb-number-row').style.display = prefs.showNumbers ? 'flex' : 'none';
      $('app-kb-vietnamese').style.display = prefs.showVietnamese && prefs.language === 'vi' ? 'flex' : 'none';
      $('app-kb-language').textContent = prefs.language === 'vi' ? '🌐 VI' : '🌐 EN';
      $('app-kb-number-row').innerHTML = '1234567890'.split('').map(k => '<button type="button" class="app-kb-key" data-key="' + k + '">' + k + '</button>').join('');
      panel.querySelectorAll('[data-keys]').forEach(row => {
        row.innerHTML = row.dataset.keys.split('').map(k => '<button type="button" class="app-kb-key" data-key="' + k + '">' + (shifted ? k.toUpperCase() : k) + '</button>').join('');
      });
      $('app-kb-vietnamese').innerHTML = accents.map(k => '<button type="button" class="app-kb-key" data-key="' + k + '">' + (shifted ? k.toUpperCase() : k) + '</button>').join('');
    }
    function applyEdit(key) {
      // Use the browser's UTF-16 selection offsets directly. The Rust helper
      // is not needed for key presses and must not interfere with IME state.
      const value = input.value;
      const start = Math.max(0, Math.min(selectionStart, value.length));
      const end = Math.max(start, Math.min(selectionEnd, value.length));
      const prefix = value.slice(0, start);
      const suffix = value.slice(end);
      const insertValue = key === 'SPACE' ? ' ' : key === 'ENTER' ? '\n' : key;
      let next;
      let caret;
      if (key === 'BACKSPACE' && start === end) {
        const previous = Array.from(prefix).pop() || '';
        next = prefix.slice(0, prefix.length - previous.length) + suffix;
        caret = start - previous.length;
      } else {
        const inserted = key === 'BACKSPACE' ? '' : insertValue;
        const left = prefix + inserted;
        next = (left + suffix).normalize('NFC');
        caret = left.normalize('NFC').length;
      }
      input.value = next;
      caret = Math.max(0, Math.min(caret, next.length));
      input.setSelectionRange(caret, caret);
      selectionStart = selectionEnd = caret;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus({ preventScroll: true });
    }
    panel.addEventListener('pointerdown', e => { if (e.target.closest('button')) { rememberSelection(); e.preventDefault(); } });
    panel.addEventListener('click', e => {
      const button = e.target.closest('[data-key]');
      if (!button) return;
      const key = button.dataset.key;
      if (key === 'SHIFT') { shifted = !shifted; render(); return; }
      if (key === 'BACKSPACE') { applyEdit(key); return; }
      if (key === 'ENTER') {
        if (prefs.enterSends) { close(); document.getElementById('btn-send')?.click(); }
        else applyEdit(key);
        return;
      }
      if (key === 'SPACE') { applyEdit(key); return; }
      applyEdit(shifted ? key.toLocaleUpperCase(prefs.language === 'vi' ? 'vi-VN' : 'en-US') : key);
      if (shifted) { shifted = false; render(); }
    });
    toggle.addEventListener('click', () => panel.classList.contains('open') ? close() : open());
    input.addEventListener('pointerdown', () => { if (prefs.enabled && mobile()) setMobileInputMode(true); });
    input.addEventListener('click', () => { if (prefs.enabled && mobile() && !panel.classList.contains('open')) open(); else rememberSelection(); });
    ['keyup', 'select', 'pointerup', 'input'].forEach(name => input.addEventListener(name, rememberSelection));
    $('app-kb-hide').addEventListener('click', close);
    $('app-kb-language').addEventListener('click', () => { prefs.language = prefs.language === 'vi' ? 'en' : 'vi'; save(); render(); });
    $('app-kb-settings-open').addEventListener('click', () => {
      close();
      document.getElementById('top-settings-button')?.click();
      document.getElementById('stab-keyboard')?.click();
    });
    function syncSettings() {
      const values = {
        'setting-kb-enabled': prefs.enabled,
        'setting-kb-numbers': prefs.showNumbers,
        'setting-kb-vietnamese': prefs.showVietnamese,
        'setting-kb-enter': prefs.enterSends
      };
      Object.entries(values).forEach(([id, value]) => { const el = $(id); if (el) el.checked = !!value; });
      const language = $('setting-kb-language'); if (language) language.value = prefs.language;
    }
    $('stab-keyboard')?.addEventListener('click', syncSettings);
    render();
    syncSettings();
    if (prefs.enabled && mobile()) setMobileInputMode(true);
    window.MultiAI = window.MultiAI || {};
    window.MultiAI.keyboard = {
      open, close, getSettings: () => ({ ...prefs }),
      setSettings(patch) {
        prefs = { ...prefs, ...patch };
        prefs.language = prefs.language === 'en' ? 'en' : 'vi';
        save(); render(); syncSettings();
        if (!prefs.enabled) close();
        else if (mobile()) setMobileInputMode(true);
      }
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();