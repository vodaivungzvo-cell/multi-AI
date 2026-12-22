/* Inline Local Mode: reuses the existing chat transcript and composer. */
(function () {
  'use strict';
  function mount() {
    const composer = document.querySelector('footer .max-w-4xl > div');
    const input = document.getElementById('prompt-input');
    const send = document.getElementById('btn-send');
    if (!composer || !input || !send || document.getElementById('multi-ai-local-toggle')) return;
    const style = document.createElement('style');
    style.textContent = `
      #multi-ai-local-toggle{display:flex;align-items:center;gap:6px;white-space:nowrap;padding:9px 10px;border:1px solid rgba(129,140,248,.45);border-radius:12px;background:rgba(79,70,229,.14);color:#c7d2fe;font-size:11px;font-weight:800}
      #multi-ai-local-toggle[aria-pressed="true"]{background:linear-gradient(120deg,#4f46e5,#9333ea);color:white;border-color:#c4b5fd;box-shadow:0 0 22px rgba(124,58,237,.35);animation:localModePulse 2.2s ease-in-out infinite}
      body.local-mode{--local-accent:#8b5cf6;background:radial-gradient(ellipse at 50% 0%,rgba(124,58,237,.22),transparent 48%),#090910!important}
      body.local-mode header,body.local-mode #sub-bar{border-color:rgba(167,139,250,.35)!important;box-shadow:0 0 22px rgba(124,58,237,.08)}
      body.local-mode footer>div>div{border-color:rgba(167,139,250,.65)!important;box-shadow:0 0 0 1px rgba(139,92,246,.12),0 0 34px rgba(124,58,237,.18)!important}
      body.local-mode #btn-send{background:linear-gradient(135deg,#6d28d9,#9333ea)!important}
      body.local-mode #chat-messages{background:radial-gradient(ellipse at 50% 0%,rgba(139,92,246,.10),transparent 60%)}
      #local-mode-banner{display:none;align-items:center;gap:8px;margin:8px auto 0;max-width:980px;padding:7px 12px;border:1px solid rgba(167,139,250,.25);border-radius:999px;background:rgba(91,33,182,.12);color:#ddd6fe;font-size:11px}
      body.local-mode #local-mode-banner{display:flex;animation:localBannerIn .35s ease both}
      @keyframes localModePulse{0%,100%{box-shadow:0 0 12px rgba(139,92,246,.18)}50%{box-shadow:0 0 24px rgba(139,92,246,.42)}}
      @keyframes localBannerIn{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}
      @media(prefers-reduced-motion:reduce){#multi-ai-local-toggle{animation:none!important}}
    `;
    document.head.appendChild(style);
    const toggle=document.createElement('button');
    toggle.id='multi-ai-local-toggle';toggle.type='button';toggle.setAttribute('aria-pressed','false');
    toggle.innerHTML='<span>✦</span><span>AI Local</span>';
    composer.insertBefore(toggle,input);
    const banner=document.createElement('div');banner.id='local-mode-banner';banner.innerHTML='<span>✦</span><strong>LOCAL MODE</strong><span id="local-mode-status">Đang kiểm tra mô hình trên thiết bị…</span>';
    document.querySelector('footer .max-w-4xl').appendChild(banner);
    function statusText(){
      const s=window.MultiAI?.localEngine?.getStatus?.();
      const node=document.getElementById('local-mode-status');
      if(node) node.textContent=s?.inferenceAvailable?'Mô hình sẵn sàng · xử lý trên thiết bị':(s?.state==='loading'?'Đang khôi phục mô hình…':'Cần tải mô hình lần đầu');
    }
    function applyMode(active){
      window.MultiAI=window.MultiAI||{};window.MultiAI.localMode=active;
      try{localStorage.setItem('multi-ai-local-mode',active?'1':'0');}catch(_){}
      toggle.setAttribute('aria-pressed',String(active));
      toggle.innerHTML=active?'<span>✦</span><span>Đang dùng Local</span>':'<span>✦</span><span>AI Local</span>';
      document.body.classList.toggle('local-mode',active);
      input.placeholder=active?'Nhập tin nhắn cho AI Local trên thiết bị…':'Nhập yêu cầu của bạn…';
      if(active){
        const s=window.MultiAI.localEngine?.getStatus?.();
        if(!s?.inferenceAvailable && s?.state!=='loading') window.MultiAI.localEngine?.initializeWebGpu?.().catch(e=>{const n=document.getElementById('local-mode-status');if(n)n.textContent='Không thể tải: '+e.message;});
      }
      statusText();
    }
    toggle.addEventListener('click',()=>applyMode(toggle.getAttribute('aria-pressed')!=='true'));
    try{if(localStorage.getItem('multi-ai-local-mode')==='1')applyMode(true);}catch(_){}
    window.addEventListener('multi-ai:local-engine-status',statusText);
    window.addEventListener('multi-ai:local-engine-progress',statusText);
    window.addEventListener('multi-ai:local-engine-restore-error',e=>{const n=document.getElementById('local-mode-status');if(n)n.textContent='Khôi phục thất bại: '+(e.detail?.message||'lỗi không rõ');});
    statusText();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
