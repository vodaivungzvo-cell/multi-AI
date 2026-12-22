/* Visible, mobile-first Local AI control. Mounted outside mutable chat sub-bar. */
(function () {
  'use strict';
  function mount() {
    if (document.getElementById('multi-ai-local-panel')) return;
    const style = document.createElement('style');
    style.textContent = `
      #multi-ai-local-launch{position:fixed!important;right:14px!important;bottom:calc(116px + env(safe-area-inset-bottom,0px))!important;z-index:90!important;display:flex!important;align-items:center!important;gap:8px!important;padding:11px 15px!important;border:1px solid rgba(196,181,253,.55)!important;border-radius:999px!important;background:linear-gradient(130deg,#5145d9,#8b4de6)!important;color:#fff!important;font:800 12px system-ui!important;letter-spacing:.01em!important;box-shadow:0 9px 30px rgba(91,75,220,.45),inset 0 1px rgba(255,255,255,.22)!important}
      #multi-ai-local-launch .local-dot{width:8px;height:8px;border-radius:50%;background:#a7f3d0;box-shadow:0 0 12px #6ee7b7}
      #multi-ai-local-panel{position:fixed!important;right:12px!important;bottom:calc(174px + env(safe-area-inset-bottom,0px))!important;z-index:91!important;width:min(430px,calc(100vw - 24px))!important;max-height:min(72dvh,620px)!important;overflow:auto!important;display:none;flex-direction:column;gap:13px;padding:17px!important;border:1px solid rgba(167,139,250,.35)!important;border-radius:24px!important;background:linear-gradient(155deg,#1b1b31 0%,#11121d 58%,#0d0e16 100%)!important;color:#f4f4f5!important;box-shadow:0 24px 90px #000c!important;font:13px/1.5 system-ui!important;backdrop-filter:blur(24px)}
      #multi-ai-local-panel.open{display:flex!important}
      #multi-ai-local-panel .local-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
      #multi-ai-local-panel .local-mark{display:flex;align-items:center;gap:10px}
      #multi-ai-local-panel .local-icon{display:grid;place-items:center;width:42px;height:42px;border-radius:14px;background:linear-gradient(135deg,#5b50e8,#8b5cf6);font-size:20px}
      #multi-ai-local-panel .local-sub{font-size:10px;color:#a5a5c5}
      #multi-ai-local-panel .local-status{padding:10px 12px;border:1px solid rgba(129,140,248,.18);border-radius:13px;background:rgba(99,102,241,.08);color:#c7c9ff;font-size:11px}
      #multi-ai-local-panel .local-row{display:flex;align-items:center;justify-content:space-between;gap:9px}
      #multi-ai-local-panel button{border:1px solid rgba(148,163,184,.2);border-radius:12px;padding:10px 12px;background:#27283b;color:#fff;font-weight:700}
      #multi-ai-local-panel button.primary{background:linear-gradient(135deg,#5145d9,#7048d8);border-color:#8377ff}
      #multi-ai-local-panel button:disabled{opacity:.55}
      #multi-ai-local-panel textarea{width:100%;min-height:94px;resize:vertical;background:#090a12;color:#fff;border:1px solid #38394f;border-radius:14px;padding:12px;font:13px/1.5 system-ui}
      #multi-ai-local-output{max-height:210px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;background:rgba(5,6,12,.72);border:1px solid rgba(148,163,184,.12);border-radius:14px;padding:12px;min-height:48px;color:#e5e7eb}
      #multi-ai-local-progress{font-size:11px;color:#c4b5fd;font-variant-numeric:tabular-nums}
      @media(max-width:420px){#multi-ai-local-launch{right:11px!important;bottom:calc(108px + env(safe-area-inset-bottom,0px))!important}#multi-ai-local-panel{right:8px!important;width:calc(100vw - 16px)!important;bottom:calc(158px + env(safe-area-inset-bottom,0px))!important}}
    `;
    document.head.appendChild(style);
    const launch = document.createElement('button');
    launch.id = 'multi-ai-local-launch';
    launch.type = 'button';
    launch.innerHTML = '<span class="local-dot"></span><span>AI LOCAL</span>';
    launch.title = 'Mở AI chạy trực tiếp trên thiết bị';
    launch.setAttribute('aria-controls', 'multi-ai-local-panel');
    launch.setAttribute('aria-expanded', 'false');
    const panel = document.createElement('section');
    panel.id = 'multi-ai-local-panel';
    panel.setAttribute('aria-label', 'AI chạy cục bộ');
    panel.innerHTML = `
      <div class="local-head"><div class="local-mark"><div class="local-icon">✦</div><div><strong style="font-size:15px">AI Local Studio</strong><div class="local-sub">Suy luận trực tiếp trên thiết bị</div></div></div><button type="button" id="multi-ai-local-close" aria-label="Đóng">✕</button></div>
      <div id="multi-ai-local-status" class="local-status" role="status">Đang kiểm tra khả năng chạy AI trên thiết bị...</div>
      <div class="local-row"><button type="button" class="primary" id="multi-ai-local-load">Tải / khởi động mô hình</button><span id="multi-ai-local-progress">0%</span></div>
      <textarea id="multi-ai-local-prompt" maxlength="12000" placeholder="Nhập yêu cầu cho AI Local..."></textarea>
      <div class="local-row"><button type="button" class="primary" id="multi-ai-local-send">Gửi yêu cầu</button><span style="font-size:10px;color:#9ca3af">Tối đa 512 token</span></div>
      <div id="multi-ai-local-output" aria-live="polite">Kết quả AI sẽ hiển thị tại đây.</div>
      <div style="font-size:10px;color:#9ca3af">Lần tải mô hình đầu tiên cần Internet. WebGPU phụ thuộc trình duyệt và phần cứng; điện thoại RAM thấp có thể không chạy được mô hình này.</div>
    `;
    document.body.append(launch, panel);
    const status = panel.querySelector('#multi-ai-local-status');
    const output = panel.querySelector('#multi-ai-local-output');
    function refreshStatus() {
      const info = window.MultiAI?.localEngine?.getStatus?.();
      if (!info) { status.textContent = 'Local AI bridge chưa tải được. Hãy tải lại ứng dụng.'; return; }
      if (info.inferenceAvailable) {
        status.textContent = 'Sẵn sàng · ' + (info.model || info.runtime || 'Local runtime');
        launch.querySelector('span:last-child').textContent = 'AI LOCAL · READY';
      } else {
        status.textContent = info.message || info.warning || 'Chưa có mô hình chạy. Nhấn tải mô hình để bắt đầu.';
      }
    }
    launch.addEventListener('click', () => {
      const open = panel.classList.toggle('open');
      launch.setAttribute('aria-expanded', String(open));
      if (open) refreshStatus();
    });
    panel.querySelector('#multi-ai-local-close').addEventListener('click', () => {
      panel.classList.remove('open');
      launch.setAttribute('aria-expanded', 'false');
    });
    panel.querySelector('#multi-ai-local-load').addEventListener('click', async () => {
      const button = panel.querySelector('#multi-ai-local-load');
      button.disabled = true;
      status.textContent = 'Đang kiểm tra WebGPU và tải mô hình...';
      try {
        const info = await window.MultiAI.localEngine.initializeWebGpu();
        status.textContent = info.warning || 'Mô hình đã sẵn sàng.';
        panel.querySelector('#multi-ai-local-progress').textContent = '100%';
        refreshStatus();
      } catch (error) {
        status.textContent = 'Không thể khởi động: ' + String(error.message || error);
      } finally { button.disabled = false; }
    });
    panel.querySelector('#multi-ai-local-send').addEventListener('click', async () => {
      const prompt = panel.querySelector('#multi-ai-local-prompt').value.trim();
      if (!prompt) { status.textContent = 'Hãy nhập câu hỏi trước.'; return; }
      const button = panel.querySelector('#multi-ai-local-send');
      button.disabled = true;
      output.textContent = 'AI đang xử lý trên thiết bị...';
      try {
        const result = await window.MultiAI.localEngine.request({requestId:Date.now(),messages:[{role:'user',content:prompt}],maxTokens:256,temperature:.6});
        output.textContent = result.ok ? result.content : (result.message || 'Không thể xử lý yêu cầu.');
        if (!result.ok) status.textContent = result.message || result.code;
      } catch (error) { output.textContent = 'Lỗi: ' + String(error.message || error); }
      finally { button.disabled = false; }
    });
    window.addEventListener('multi-ai:local-engine-progress', event => {
      const p = event.detail || {};
      panel.querySelector('#multi-ai-local-progress').textContent = Math.round((p.progress || 0) * 100) + '%';
      status.textContent = p.text || 'Đang tải mô hình...';
    });
    window.addEventListener('multi-ai:local-engine-status', refreshStatus);
    refreshStatus();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
