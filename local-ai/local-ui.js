/* Small opt-in Local AI panel. Kept separate from the legacy chat UI. */
(function () {
  'use strict';
  function mount() {
    if (document.getElementById('multi-ai-local-panel')) return;
    const style = document.createElement('style');
    style.textContent = `
      #multi-ai-local-launch{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;border:1px solid #6366f1;background:linear-gradient(135deg,#4338ca,#6d28d9);color:#fff;border-radius:999px;padding:6px 10px;font:800 10px system-ui;box-shadow:0 4px 14px #4f46e544}
      #multi-ai-local-panel{position:fixed;right:10px;bottom:calc(104px + env(safe-area-inset-bottom,0px));z-index:71;width:min(440px,calc(100vw - 20px));max-height:min(72dvh,620px);overflow:auto;display:none;flex-direction:column;gap:10px;padding:14px;border:1px solid #6366f1;border-radius:20px;background:linear-gradient(160deg,#17152b,#101018 55%);color:#f4f4f5;box-shadow:0 20px 70px #000d;font:13px system-ui}
      #multi-ai-local-panel.open{display:flex}#multi-ai-local-panel textarea{width:100%;min-height:84px;resize:vertical;background:#09090f;color:#fff;border:1px solid #38384a;border-radius:10px;padding:10px;font:13px system-ui}
      #multi-ai-local-panel button{border:1px solid #45455a;border-radius:10px;padding:9px 11px;background:#252538;color:#fff;font-weight:700}
      #multi-ai-local-panel button.primary{background:#4f46e5;border-color:#6366f1}#multi-ai-local-output{max-height:180px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;background:#09090f;border-radius:10px;padding:10px;min-height:36px}
      #multi-ai-local-status{color:#c4b5fd;font-size:11px;line-height:1.45}#multi-ai-local-panel .row{display:flex;gap:8px;align-items:center;justify-content:space-between}
    `;
    document.head.appendChild(style);
    const launch = document.createElement('button');
    launch.id = 'multi-ai-local-launch';
    launch.type = 'button';
    launch.textContent = '✦ AI Local';
    launch.title = 'Mở AI chạy trực tiếp trên thiết bị';
    launch.setAttribute('aria-controls', 'multi-ai-local-panel');
    launch.setAttribute('aria-expanded', 'false');
    const panel = document.createElement('section');
    panel.id = 'multi-ai-local-panel';
    panel.setAttribute('aria-label', 'AI chạy cục bộ');
    panel.innerHTML = `
      <div class="row"><div><strong style="font-size:15px">✦ AI chạy cục bộ</strong><div style="font-size:10px;color:#a5b4fc">Xử lý trên thiết bị · không cần API key</div></div><button type="button" id="multi-ai-local-close" aria-label="Đóng">✕</button></div>
      <div id="multi-ai-local-status" role="status">Chưa tải mô hình. Cần WebGPU; lần đầu tải mô hình cần Internet.</div>
      <div class="row"><button type="button" class="primary" id="multi-ai-local-load">Tải / khởi động mô hình</button><span id="multi-ai-local-progress">0%</span></div>
      <textarea id="multi-ai-local-prompt" maxlength="12000" placeholder="Nhập câu hỏi để AI xử lý ngay trên thiết bị..."></textarea>
      <div class="row"><button type="button" class="primary" id="multi-ai-local-send">Gửi cho AI Local</button><span style="color:#a1a1aa;font-size:10px">Tối đa 512 token</span></div>
      <div id="multi-ai-local-output" aria-live="polite">Kết quả sẽ xuất hiện ở đây.</div>
      <div style="font-size:10px;color:#a1a1aa">Mô hình nhỏ vẫn có thể quá nặng với điện thoại RAM thấp. Không gửi dữ liệu lên máy chủ qua adapter này.</div>
    `;
    const quickActions = document.getElementById('sub-bar-right');
    if (quickActions) quickActions.appendChild(launch);
    else document.body.appendChild(launch);
    document.body.appendChild(panel);
    const status = panel.querySelector('#multi-ai-local-status');
    const output = panel.querySelector('#multi-ai-local-output');
    launch.addEventListener('click', () => {
      const open = panel.classList.toggle('open');
      launch.setAttribute('aria-expanded', String(open));
    });
    panel.querySelector('#multi-ai-local-close').addEventListener('click', () => {
      panel.classList.remove('open');
      launch.setAttribute('aria-expanded', 'false');
    });
    panel.querySelector('#multi-ai-local-load').addEventListener('click', async () => {
      const button = panel.querySelector('#multi-ai-local-load');
      button.disabled = true;
      status.textContent = 'Đang kiểm tra WebGPU và chuẩn bị mô hình...';
      try {
        const info = await window.MultiAI.localEngine.initializeWebGpu();
        status.textContent = info.warning || 'Mô hình đã sẵn sàng.';
        panel.querySelector('#multi-ai-local-progress').textContent = '100%';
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
        const result = await window.MultiAI.localEngine.request({
          requestId: Date.now(),
          messages: [{ role: 'user', content: prompt }],
          maxTokens: 256,
          temperature: 0.6
        });
        output.textContent = result.ok ? result.content : (result.message || 'Không thể xử lý yêu cầu.');
        if (!result.ok) status.textContent = result.message || result.code;
      } catch (error) {
        output.textContent = 'Lỗi: ' + String(error.message || error);
      } finally { button.disabled = false; }
    });
    window.addEventListener('multi-ai:local-engine-progress', event => {
      const p = event.detail || {};
      panel.querySelector('#multi-ai-local-progress').textContent = Math.round((p.progress || 0) * 100) + '%';
      status.textContent = p.text || 'Đang tải mô hình...';
    });
    window.addEventListener('multi-ai:local-engine-status', event => {
      const info = event.detail || {};
      if (info.inferenceAvailable) status.textContent = 'AI Local đã sẵn sàng: ' + (info.model || info.runtime || 'runtime');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
