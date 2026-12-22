(function () {
  'use strict';
  const LANG_KEY = 'multi-ai-language-v1';
  const LOW_RAM_KEY = 'multi-ai-low-memory-mode';
  const copy = {
    vi: {
      settings: 'Cài đặt hệ thống', keys: 'API Keys', model: 'Model & Đơn',
      advanced: 'Nâng cao', keyboard: 'Bàn phím', local: 'AI Local', update: 'Cập nhật',
      single: 'Đơn', multi: 'Đa', workspace: '▦ Workspace', studio: '✦ Studio',
      saveClose: 'Lưu & Đóng', close: 'Đóng', language: 'Ngôn ngữ giao diện'
    },
    en: {
      settings: 'System settings', keys: 'API keys', model: 'Models & Single',
      advanced: 'Advanced', keyboard: 'Keyboard', local: 'Local AI', update: 'Updates',
      single: 'Single', multi: 'Multi', workspace: '▦ Workspace', studio: '✦ Studio',
      saveClose: 'Save & close', close: 'Close', language: 'Interface language'
    }
  };
  function applyLanguage(lang) {
    const selected = lang === 'en' ? 'en' : 'vi';
    const t = copy[selected];
    document.documentElement.lang = selected;
    try { localStorage.setItem(LANG_KEY, selected); } catch (_) {}
    const set = (selector, value) => {
      const node = document.querySelector(selector);
      if (node) node.textContent = value;
    };
    set('#settings-modal h2', t.settings);
    const keyTab = document.getElementById('stab-keys');
    if (keyTab && keyTab.firstChild) keyTab.firstChild.nodeValue = selected === 'en' ? 'API keys (' : 'API Keys (';
    set('#stab-model', t.model);
    set('#stab-adv', t.advanced);
    set('#stab-keyboard', t.keyboard);
    set('#stab-local', t.local);
    set('#stab-update', t.update);
    set('#btn-mode-single span:last-child', t.single);
    set('#btn-mode-multi span:nth-child(2)', t.multi);
    set('#settings-modal .p-3\.5.border-t button', t.saveClose);
    const input = document.getElementById('prompt-input');
    if (input && !document.body.classList.contains('local-mode')) {
      input.placeholder = selected === 'en' ? 'Enter your request…' : 'Nhập yêu cầu của bạn...';
    }
    const status = document.getElementById('app-preferences-status');
    if (status) status.textContent = selected === 'en'
      ? 'Language preference saved. Some specialized screens may remain in Vietnamese.'
      : 'Đã lưu ngôn ngữ. Một số màn hình chuyên sâu có thể vẫn hiển thị tiếng Việt.';
    const picker = document.getElementById('app-language-select');
    if (picker) picker.value = selected;
  }
  function applyLowMemoryPreset() {
    try { localStorage.setItem(LOW_RAM_KEY, '1'); } catch (_) {}
    try {
      const key = 'multi-ai-local-preferences-v2';
      const current = JSON.parse(localStorage.getItem(key) || '{}');
      current.model = 'SmolLM2-360M-Instruct-q4f16_1-MLC';
      current.temperature = 0.3;
      current.maxTokens = 64;
      current.profileInstructions = String(current.profileInstructions || '').slice(0, 1200);
      localStorage.setItem(key, JSON.stringify(current));
      localStorage.setItem('multi-ai-local-model-v1', current.model);
    } catch (_) {}
    const concurrency = document.getElementById('concurrency-slider');
    if (concurrency) {
      concurrency.value = '1';
      concurrency.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const output = document.getElementById('max-output-input');
    if (output) {
      output.value = '2048';
      output.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (typeof window.setUiPreference === 'function') {
      window.setUiPreference('compact', true);
      window.setUiPreference('reducedMotion', true);
      window.setUiPreference('performance', true);
    }
    const status = document.getElementById('app-preferences-status');
    if (status) status.textContent = 'Đã bật chế độ RAM thấp: 1 luồng, giao diện gọn, giảm hiệu ứng, Local AI 360M và tối đa 64 token. Hãy tải lại mô hình Local nếu đang mở model lớn.';
    window.dispatchEvent(new CustomEvent('multi-ai:low-memory-enabled'));
  }
  function init() {
    const lang = (() => { try { return localStorage.getItem(LANG_KEY) || 'vi'; } catch (_) { return 'vi'; } })();
    applyLanguage(lang);
    const select = document.getElementById('app-language-select');
    if (select) select.addEventListener('change', () => applyLanguage(select.value));
    const low = (() => { try { return localStorage.getItem(LOW_RAM_KEY) === '1'; } catch (_) { return false; } })();
    if (low) {
      const status = document.getElementById('app-preferences-status');
      if (status) status.textContent = 'Chế độ RAM thấp đang bật. Model Local khuyến nghị: SmolLM2 360M.';
    }
  }
  window.MultiAI = window.MultiAI || {};
  window.MultiAI.preferences = { setLanguage: applyLanguage, applyLowMemoryPreset };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
