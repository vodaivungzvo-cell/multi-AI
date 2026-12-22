/* Local AI inline control plane: download, settings, persistent mode, same chat. */
(function(){
'use strict';
const PREF='multi-ai-local-preferences-v2', MODE='multi-ai-local-mode';
const MODELS=[{id:'Qwen2-0.5B-Instruct-q4f16_1-MLC',label:'Qwen2 0.5B · cân bằng · ~945 MB'},{id:'SmolLM2-360M-Instruct-q4f16_1-MLC',label:'SmolLM2 360M · siêu nhẹ · ~376 MB'},{id:'SmolLM2-360M-Instruct-q4f32_1-MLC',label:'SmolLM2 360M · tương thích rộng · ~580 MB'},{id:'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',label:'Qwen2.5 0.5B · đa dụng · ~945 MB'},{id:'Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC',label:'Qwen2.5 Coder 0.5B · lập trình · ~945 MB'},{id:'Llama-3.2-1B-Instruct-q4f16_1-MLC',label:'Llama 3.2 1B · ~879 MB'},{id:'Qwen3-0.6B-q4f16_1-MLC',label:'Qwen3 0.6B · ~1.4 GB'},{id:'gemma3-1b-it-q4f16_1-MLC',label:'Gemma 3 1B · ~711 MB'}];
const DEFAULTS={model:'Qwen2-0.5B-Instruct-q4f16_1-MLC',temperature:0.35,maxTokens:96,profileName:'AI riêng của tôi',profileInstructions:''};
function readPrefs(){try{const p={...DEFAULTS,...JSON.parse(localStorage.getItem(PREF)||'{}')};p.temperature=Math.min(1,Math.max(0,Number(p.temperature)||0.35));p.maxTokens=Math.min(256,Math.max(32,Number(p.maxTokens)||96));if(typeof p.model!=='string'||!/^[A-Za-z0-9._-]{3,140}$/.test(p.model))p.model=DEFAULTS.model;return p}catch(_){return {...DEFAULTS}}}
function mount(){
 const composer=document.querySelector('footer .max-w-4xl > div'),input=document.getElementById('prompt-input');
 if(!composer||!input||document.getElementById('multi-ai-local-toggle'))return;
 const prefs=readPrefs(),style=document.createElement('style');window.MultiAI=window.MultiAI||{};window.MultiAI.localPreferences=prefs;
 style.textContent=`
 #multi-ai-local-toggle{display:flex;align-items:center;gap:6px;white-space:nowrap;padding:9px 11px;border:1px solid #6255bd;border-radius:12px;background:#242044;color:#dcd6ff;font-size:11px;font-weight:800}
 #multi-ai-local-toggle[aria-pressed=true]{background:linear-gradient(120deg,#4f46e5,#9333ea);color:#fff;box-shadow:0 0 22px #7c3aed55;animation:localGlow 2s infinite}
 #multi-ai-settings{display:none;max-width:980px;margin:8px auto;padding:12px;border:1px solid #51418b;border-radius:16px;background:#171528;color:#eee;gap:10px;flex-wrap:wrap;font-size:12px}
 #multi-ai-settings.open{display:flex;box-shadow:0 16px 42px #0008;background:linear-gradient(145deg,#1d1a35,#11111d)}
 #multi-ai-settings .local-section-title{width:100%;font-size:11px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:#a5b4fc;padding-bottom:5px;border-bottom:1px solid #ffffff18}
 #multi-ai-settings .local-hint{width:100%;color:#9ca3af;font-size:11px;line-height:1.5}
 #multi-ai-settings .local-actions{display:flex;flex-wrap:wrap;gap:8px;width:100%}
 #multi-ai-settings .local-actions button{flex:1;min-width:125px}
 #multi-ai-settings label{display:flex;flex-direction:column;gap:5px;flex:1;min-width:120px;color:#c4b5fd}
 #multi-ai-settings select,#multi-ai-settings input,#multi-ai-settings textarea{width:100%;padding:8px;border:1px solid #494363;border-radius:9px;background:#0c0b16;color:#fff}
 #multi-ai-settings textarea{min-height:72px;resize:vertical}
 #multi-ai-settings button{padding:9px 12px;border-radius:10px;background:#332765;color:white;border:1px solid #6652ad;font-weight:700}
 #multi-ai-settings .download{background:linear-gradient(120deg,#4f46e5,#9333ea)}
 #local-progress-wrap{width:100%;display:grid;grid-template-columns:1fr auto;gap:7px 10px;align-items:center}
 #local-progress-track{height:11px;overflow:hidden;border-radius:99px;background:#090814;border:1px solid #514477;grid-column:1/-1}
 #local-progress-fill{height:100%;width:0%;border-radius:99px;background:linear-gradient(90deg,#6366f1,#a855f7,#22d3ee);transition:width .22s ease;box-shadow:0 0 12px #8b5cf6aa}
 #local-progress-label{font-weight:800;color:#ddd6fe;font-variant-numeric:tabular-nums}
 #local-diagnostics{width:100%;color:#a5b4fc;font-size:11px;line-height:1.5;overflow-wrap:anywhere}
 #local-mode-banner{display:none;align-items:center;gap:8px;margin:8px auto;max-width:980px;padding:7px 12px;border:1px solid #7555b7;border-radius:99px;background:#24163d;color:#e9ddff;font-size:11px}
 body.local-mode #local-mode-banner{display:flex;animation:localIn .3s}
 body.local-mode{background:radial-gradient(ellipse at 50% 0%,#54278b44,transparent 50%),#090910!important}
 body.local-mode footer>div>div{border-color:#9870e7!important;box-shadow:0 0 26px #7c3aed30!important}
 body.local-mode #btn-send{background:linear-gradient(120deg,#6d28d9,#9333ea)!important}
 @keyframes localGlow{50%{box-shadow:0 0 22px #8b5cf655}}@keyframes localIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
 @media(prefers-reduced-motion:reduce){#multi-ai-local-toggle{animation:none}}
 `;
 document.head.appendChild(style);
 const toggle=document.createElement('button');toggle.id='multi-ai-local-toggle';toggle.type='button';toggle.setAttribute('aria-pressed','false');toggle.innerHTML='✦ AI Local';
 composer.insertBefore(toggle,input);
 const settings=document.createElement('div');settings.id='multi-ai-settings';
 settings.innerHTML=`
 <div class="local-section-title">✦ Hồ sơ AI Local</div>
 <label>Tên AI riêng<input id="local-profile-name" maxlength="48" placeholder="Ví dụ: Trợ lý học tập"></label>
 <label>Chỉ dẫn riêng<textarea id="local-profile-instructions" maxlength="3000" placeholder="Mục tiêu, phong cách trả lời, lĩnh vực ưu tiên..."></textarea></label>
 <div class="local-section-title">▣ Thư viện mô hình</div>
 <label>Mô hình<select id="local-model">${MODELS.map(m=>'<option value="'+m.id+'">'+m.label+'</option>').join('')}</select></label>
 <div class="local-hint">Các model tích hợp được kiểm tra theo danh sách WebLLM. Có thể thêm ID model WebLLM bên ngoài; ứng dụng sẽ xác minh ID trong registry trước khi tải. Model GGUF/Safetensors chưa được runtime WebGPU này hỗ trợ trực tiếp.</div>
 <label>Nhiệt độ<input id="local-temperature" type="number" min="0" max="1" step="0.05"></label>
 <label>Token tối đa<select id="local-tokens"><option>64</option><option>96</option><option>128</option><option>160</option><option>256</option></select></label>
 <div class="local-section-title">⬇ Tải model từ thư viện ngoài</div>
 <label>ID model WebLLM bên ngoài<input id="local-external-model" maxlength="140" placeholder="Dán model_id từ WebLLM registry"></label>
 <div class="local-actions"><button id="local-add-external">＋ Thêm model ngoài</button><button class="download" id="local-download">↓ Tải / chuẩn bị mô hình</button><button id="local-settings-save">Lưu cài đặt</button><button id="local-settings-close">Ẩn cài đặt</button></div>
 <div id="local-progress-wrap" role="group" aria-label="Tiến trình tải mô hình"><div id="local-download-status" role="status" aria-live="polite" style="color:#c4b5fd">Chưa kiểm tra mô hình.</div><div id="local-progress-label">0%</div><div id="local-progress-track" role="progressbar" aria-label="Tiến trình tải mô hình" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div id="local-progress-fill"></div></div></div><div id="local-diagnostics">Chẩn đoán thiết bị: đang chờ kiểm tra.</div>`;
 const footer=document.querySelector('footer .max-w-4xl');
 const settingsHost=document.getElementById('local-settings-host');
 (settingsHost||footer).appendChild(settings);
 const banner=document.createElement('div');banner.id='local-mode-banner';banner.innerHTML='<b>✦ LOCAL MODE</b><span id="local-mode-status">Chưa tải mô hình</span><button id="local-settings-open" type="button" style="margin-left:auto;color:#ddd6fe">⚙ Cài đặt</button>';footer.appendChild(banner);
 const $=id=>document.getElementById(id);
 if(!Array.from($('local-model').options).some(o=>o.value===prefs.model)){const opt=document.createElement('option');opt.value=prefs.model;opt.textContent='Model ngoài · '+prefs.model;$('local-model').appendChild(opt);}$('local-model').value=prefs.model;$('local-temperature').value=prefs.temperature;$('local-tokens').value=String(prefs.maxTokens);$('local-profile-name').value=prefs.profileName||DEFAULTS.profileName;$('local-profile-instructions').value=prefs.profileInstructions||'';
 function savePrefs(){const p={model:$('local-model').value,temperature:Math.min(1,Math.max(0,Number($('local-temperature').value)||0)),maxTokens:Math.min(256,Math.max(32,Number($('local-tokens').value)||160)),profileName:$('local-profile-name').value.trim().slice(0,48)||DEFAULTS.profileName,profileInstructions:$('local-profile-instructions').value.slice(0,3000)};try{localStorage.setItem(PREF,JSON.stringify(p));localStorage.setItem('multi-ai-local-model-v1',p.model)}catch(_){}window.MultiAI=window.MultiAI||{};window.MultiAI.localPreferences=p;return p}
 function status(){
  const s=window.MultiAI?.localEngine?.getStatus?.()||{},t=s.inferenceAvailable?'Sẵn sàng · '+(s.loadedModel||s.model||'mô hình cục bộ'):s.state==='loading'?'Đang tải mô hình…':s.state==='unsupported'?'Thiết bị chưa hỗ trợ WebGPU':s.state==='error'?'Tải thất bại · '+(s.lastError||'hãy thử lại'):'Chưa tải mô hình';
  const raw=Number(s.progress?.progress),pct=s.inferenceAvailable?100:(Number.isFinite(raw)?Math.max(0,Math.min(100,Math.round(raw*100))):0);
  $('local-mode-status').textContent=t;
  $('local-download-status').textContent=s.state==='error'||s.state==='unsupported'?t:(s.progress?.text||t);
  $('local-progress-label').textContent=pct+'%';
  $('local-progress-fill').style.width=pct+'%';
  $('local-progress-track').setAttribute('aria-valuenow',String(pct));
  $('local-download').disabled=s.state==='loading';$('local-download').textContent=s.inferenceAvailable?'✓ Mô hình đã sẵn sàng':s.state==='loading'?'Đang tải…':'↓ Tải / chuẩn bị mô hình';
  const gpu=s.webgpuAvailable?'WebGPU: có':'WebGPU: không có';
  const storage=navigator.storage;
  const ram=Number(navigator.deviceMemory||0);
  const ramLabel=ram?' · RAM trình duyệt ~'+ram+' GB':' ';
  const lowRam=ram&&ram<=4?' · Ưu tiên SmolLM2 360M hoặc Qwen2 0.5B trên máy ít RAM':'';
  $('local-diagnostics').textContent=gpu+ramLabel+' · Runtime: '+(s.runtime||'chưa khởi tạo')+' · Trạng thái: '+(s.state||'unknown')+lowRam+(s.warning?' · '+s.warning:'');
  if(storage?.estimate) storage.estimate().then(q=>{
    const used=Number(q.usage||0),quota=Number(q.quota||0);
    const fmt=n=>n>=1073741824?(n/1073741824).toFixed(2)+' GB':(n/1048576).toFixed(0)+' MB';
    $('local-diagnostics').textContent=gpu+ramLabel+' · Bộ nhớ web: '+fmt(used)+(quota?' / '+fmt(quota):'')+' · '+(s.state||'unknown')+lowRam+(s.warning?' · '+s.warning:'');
  }).catch(()=>{});
 }
 function applyMode(active){
  window.MultiAI=window.MultiAI||{};window.MultiAI.localMode=active;
  try{localStorage.setItem(MODE,active?'1':'0')}catch(_){}
  toggle.setAttribute('aria-pressed',String(active));toggle.innerHTML=active?'✦ Đang dùng Local':'✦ AI Local';
  document.body.classList.toggle('local-mode',active);input.placeholder=active?'Nhập tin nhắn cho AI Local…':'Nhập yêu cầu của bạn…';
  if(active){const s=window.MultiAI.localEngine?.getStatus?.();if(!s?.inferenceAvailable&&s?.state!=='loading'){settings.classList.add('open');document.getElementById('top-settings-button')?.click();document.getElementById('stab-local')?.click();}}
 }
 toggle.addEventListener('click',()=>applyMode(toggle.getAttribute('aria-pressed')!=='true'));
 $('local-settings-open').addEventListener('click',()=>{document.getElementById('top-settings-button')?.click();document.getElementById('stab-local')?.click();});
 $('local-settings-close').addEventListener('click',()=>settings.classList.remove('open'));
 $('local-add-external').addEventListener('click',()=>{const id=$('local-external-model').value.trim();if(!/^[A-Za-z0-9._-]{3,140}$/.test(id)){ $('local-download-status').textContent='Model ID không hợp lệ.';return;}if(!Array.from($('local-model').options).some(o=>o.value===id)){const opt=document.createElement('option');opt.value=id;opt.textContent='Model ngoài · '+id;$('local-model').appendChild(opt);} $('local-model').value=id; $('local-download-status').textContent='Đã thêm ID. Nhấn Tải / chuẩn bị mô hình để xác minh và tải.';});
 $('local-settings-save').addEventListener('click',()=>{$('local-download-status').textContent='Đã lưu cài đặt. Tải lại mô hình nếu đổi model.';savePrefs()});
 $('local-download').addEventListener('click',async()=>{
  const p=savePrefs();$('local-download-status').textContent='Đang khởi tạo WebGPU và tải mô hình…';
  try{if(!window.MultiAI?.localEngine?.initializeWebGpu)throw new Error('Local Engine chưa khởi tạo. Hãy tải lại trang.');await window.MultiAI.localEngine.initializeWebGpu({model:p.model});$('local-download-status').textContent='Mô hình đã sẵn sàng.'}
  catch(e){$('local-download-status').textContent='Không tải được: '+String(e.message||e)}
  status();
 });
 try{if(localStorage.getItem(MODE)==='1')applyMode(true)}catch(_){}
 window.addEventListener('multi-ai:local-engine-status',status);
 window.addEventListener('multi-ai:local-engine-progress',status);
 window.addEventListener('multi-ai:local-engine-restore-error',e=>{$('local-download-status').textContent='Khôi phục lỗi: '+(e.detail?.message||'không rõ')});
 status();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
