/* Local AI inline control plane: download, settings, persistent mode, same chat. */
(function(){
'use strict';
const PREF='multi-ai-local-preferences-v2', MODE='multi-ai-local-mode';
const LOW_RAM_MODEL='SmolLM2-360M-Instruct-q4f16_1-MLC';
const DEVICE_RAM=Number(navigator.deviceMemory||0);
const DEVICE_THREADS=Number(navigator.hardwareConcurrency||4);
const RUST_PROFILE=window.MultiAI?.localEngine?.getPerformanceProfile?.()||null;
const LOW_RAM_DEVICE=(DEVICE_RAM>0&&DEVICE_RAM<=4)||DEVICE_THREADS<=4||RUST_PROFILE?.tier==='low';
const LOW_RAM_ENABLED=LOW_RAM_DEVICE||localStorage.getItem('multi-ai-low-memory-mode')==='1';
const MODELS=[{id:'Qwen2-0.5B-Instruct-q4f16_1-MLC',label:'Qwen2 0.5B · cân bằng · ~945 MB'},{id:'SmolLM2-360M-Instruct-q4f16_1-MLC',label:'SmolLM2 360M · siêu nhẹ · ~376 MB'},{id:'SmolLM2-360M-Instruct-q4f32_1-MLC',label:'SmolLM2 360M · tương thích rộng · ~580 MB'},{id:'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',label:'Qwen2.5 0.5B · đa dụng · ~945 MB'},{id:'Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC',label:'Qwen2.5 Coder 0.5B · lập trình · ~945 MB'},{id:'Llama-3.2-1B-Instruct-q4f16_1-MLC',label:'Llama 3.2 1B · ~879 MB'},{id:'Qwen3-0.6B-q4f16_1-MLC',label:'Qwen3 0.6B · ~1.4 GB'},{id:'gemma3-1b-it-q4f16_1-MLC',label:'Gemma 3 1B · ~711 MB'},{id:'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',label:'Qwen2.5 1.5B · đa dụng · ~1.63 GB'},{id:'Qwen2.5-3B-Instruct-q4f16_1-MLC',label:'Qwen2.5 3B · chất lượng cao · ~2.5 GB'},{id:'Llama-3.2-3B-Instruct-q4f16_1-MLC',label:'Llama 3.2 3B · ~2.26 GB'},{id:'SmolLM2-1.7B-Instruct-q4f16_1-MLC',label:'SmolLM2 1.7B · ~1.77 GB'},{id:'SmolLM2-135M-Instruct-q0f32-MLC',label:'SmolLM2 135M · siêu nhẹ · ~720 MB'},{id:'Qwen2-1.5B-Instruct-q4f16_1-MLC',label:'Qwen2 1.5B · ~1.6 GB'},{id:'Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC',label:'Qwen2.5 Coder 1.5B · lập trình · ~1.6 GB'},{id:'Qwen2.5-Math-1.5B-Instruct-q4f16_1-MLC',label:'Qwen2.5 Math 1.5B · toán học · ~1.6 GB'},{id:'Qwen3-1.7B-q4f16_1-MLC',label:'Qwen3 1.7B · ~1.9 GB'},{id:'gemma-2-2b-it-q4f16_1-MLC',label:'Gemma 2 2B · ~1.9 GB'}];
const DEFAULTS={model:LOW_RAM_ENABLED?LOW_RAM_MODEL:'Qwen2-0.5B-Instruct-q4f16_1-MLC',temperature:0.3,maxTokens:LOW_RAM_ENABLED?64:96,contextWindow:LOW_RAM_ENABLED?1024:2048,profileName:'AI riêng của tôi',profileInstructions:''};
function readPrefs(){try{const p={...DEFAULTS,...JSON.parse(localStorage.getItem(PREF)||'{}')};p.temperature=Math.min(1,Math.max(0,Number(p.temperature)||0.35));p.maxTokens=Math.min(256,Math.max(32,Number(p.maxTokens)||96));if(typeof p.model!=='string'||!/^[A-Za-z0-9._-]{3,140}$/.test(p.model))p.model=DEFAULTS.model;return p}catch(_){return {...DEFAULTS}}}
function mount(){
 const composer=document.querySelector('footer .max-w-4xl > div'),input=document.getElementById('prompt-input');
 if(!composer||!input||document.getElementById('multi-ai-local-toggle'))return;
 const prefs=readPrefs(),style=document.createElement('style');
 if(LOW_RAM_ENABLED&&!localStorage.getItem(PREF)){prefs.model=LOW_RAM_MODEL;prefs.maxTokens=64;prefs.temperature=0.3;}window.MultiAI=window.MultiAI||{};window.MultiAI.localPreferences=prefs;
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
 #multi-ai-settings select,#multi-ai-settings input,#multi-ai-settings textarea{width:100%;padding:10px;border:1px solid #494363;border-radius:10px;background:#0c0b16;color:#fff}
 #local-model{font-weight:800;border-color:#7865c8;background:linear-gradient(120deg,#211a3e,#11101d)}
 #local-model-picker{width:100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px}
 .local-model-card{display:flex;flex-direction:column;gap:5px;min-height:76px;padding:10px;border:1px solid #40395d;border-radius:12px;background:linear-gradient(145deg,#211d36,#11101a);color:#e9e5ff;text-align:left}
 .local-model-card[aria-pressed=true]{border-color:#9b83ff;background:linear-gradient(145deg,#45327b,#201a3d);box-shadow:0 0 0 1px #8b5cf655}
 .local-model-card small{color:#b8acd9;font-size:10px;line-height:1.35}
 #local-model-picker-search{grid-column:1/-1}
 #local-model-native-select{display:none!important}
 #local-external-model{width:100%;padding:12px;border:1px solid #514477;border-radius:14px;background:#100e1b}
 #local-external-model textarea{min-height:90px;font-family:monospace;font-size:11px}
 #local-external-model button{padding:9px 12px;border-radius:10px;background:#45327b;color:#fff;font-weight:700}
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
 <label style="min-width:100%;display:none">Mô hình<select id="local-model" class="local-model-native-select">${MODELS.map(m=>'<option value="'+m.id+'">'+m.label+'</option>').join('')}</select></label>
 <div class="local-hint">Các model tích hợp được kiểm tra theo danh sách WebLLM. Có thể thêm ID model WebLLM bên ngoài; ứng dụng sẽ xác minh ID trong registry trước khi tải. Model GGUF/Safetensors chưa được runtime WebGPU này hỗ trợ trực tiếp.</div>
 <label>Nhiệt độ<input id="local-temperature" type="number" min="0" max="1" step="0.05"></label>
 <label>Độ dài ngữ cảnh<select id="local-context-window"><option value="512">512 · siêu nhẹ</option><option value="1024">1.024 · nhẹ</option><option value="2048">2.048 · cân bằng</option><option value="4096">4.096 · cần nhiều RAM</option></select></label>\n <label>Token tối đa<select id="local-tokens"><option>32</option><option>48</option><option>64</option><option>96</option><option>128</option><option>160</option><option>256</option></select></label>
 <div class="local-section-title">⬇ Tải model từ thư viện ngoài</div>
 <label>ID model WebLLM bên ngoài<input id="local-external-model" maxlength="140" placeholder="Dán model_id từ WebLLM registry"></label>
 <div class="local-actions"><button id="local-add-external">＋ Thêm model ngoài</button><button class="download" id="local-download">↓ Tải / chuẩn bị mô hình</button><button id="local-settings-save">Lưu cài đặt</button><button id="local-settings-close">Ẩn cài đặt</button></div>
 <div id="local-progress-wrap" role="group" aria-label="Tiến trình tải mô hình"><div id="local-download-status" role="status" aria-live="polite" style="color:#c4b5fd">Chưa kiểm tra mô hình.</div><div id="local-progress-label">0%</div><div id="local-progress-track" role="progressbar" aria-label="Tiến trình tải mô hình" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div id="local-progress-fill"></div></div></div><div id="local-diagnostics">Chẩn đoán thiết bị: đang chờ kiểm tra.</div>`;
 const picker=document.createElement('div');picker.id='local-model-picker';picker.innerHTML='<input id="local-model-picker-search" type="search" placeholder="⌕ Tìm model theo tên hoặc dung lượng…" aria-label="Tìm mô hình AI Local"><div id="local-model-picker-cards" style="display:contents"></div>';settings.insertBefore(picker,settings.firstChild);
 const external=document.createElement('section');external.id='local-external-model';external.innerHTML='<div style="font-weight:800;color:#ddd6fe;margin-bottom:5px">＋ Thêm AI Local từ bên ngoài</div><p style="color:#aaa3c7;font-size:11px;line-height:1.5;margin-bottom:8px">Nhập tệp cấu hình JSON của model MLC/WebLLM (không phải GGUF). Chỉ nhập cấu hình từ nguồn bạn tin cậy.</p><textarea id="local-external-json" placeholder=\'{ "model_id":"my-model", "model":"https://huggingface.co/...", "model_lib":"https://.../model.wasm", "vram_required_MB":1200, "low_resource_required":true }\'></textarea><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><label style="min-width:0;flex:1;display:block"><span style="font-size:10px">Chọn tệp JSON</span><input id="local-external-file" type="file" accept=".json,application/json"></label><button id="local-external-add" type="button">Thêm model</button></div><div id="local-external-status" role="status" style="font-size:10px;color:#b8acd9;margin-top:7px">Model ngoài cần định dạng MLC đã biên dịch tương thích với phiên bản WebLLM tích hợp.</div>';
 settings.appendChild(external);
 const footer=document.querySelector('footer .max-w-4xl');
 const settingsHost=document.getElementById('local-settings-host');
 (settingsHost||footer).appendChild(settings);
 const banner=document.createElement('div');banner.id='local-mode-banner';banner.innerHTML='<b>✦ LOCAL MODE</b><span id="local-mode-status">Chưa tải mô hình</span><button id="local-settings-open" type="button" style="margin-left:auto;color:#ddd6fe">⚙ Cài đặt</button>';footer.appendChild(banner);
 const $=id=>document.getElementById(id);
 if(!Array.from($('local-model').options).some(o=>o.value===prefs.model)){const opt=document.createElement('option');opt.value=prefs.model;opt.textContent='Model ngoài · '+prefs.model;$('local-model').appendChild(opt);}$('local-model').value=prefs.model;renderModelPicker();$('local-temperature').value=prefs.temperature;$('local-tokens').value=String(prefs.maxTokens);$('local-context-window').value=String(prefs.contextWindow||DEFAULTS.contextWindow);$('local-profile-name').value=prefs.profileName||DEFAULTS.profileName;$('local-profile-instructions').value=prefs.profileInstructions||'';
 function customModels(){try{return JSON.parse(localStorage.getItem('multi-ai-local-custom-models-v1')||'[]')}catch(_){return []}}
 function renderModelPicker(){
  const q=String($('local-model-picker-search')?.value||'').toLowerCase();
  const custom=customModels().map(x=>({id:x.model_id,label:(x.model_id||'Model ngoài')+' · model ngoài',description:'Từ cấu hình bên ngoài'}));
  const all=MODELS.concat(custom);
  const selected=$('local-model').value;
  $('local-model').innerHTML=all.map(m=>'<option value="'+m.id.replace(/"/g,'&quot;')+'">'+m.label+'</option>').join('');
  $('local-model').value=all.some(m=>m.id===selected)?selected:DEFAULTS.model;
  const visible=all.filter(m=>(m.id+' '+m.label).toLowerCase().includes(q));
  $('local-model-picker-cards').innerHTML=visible.map(m=>'<button type="button" class="local-model-card" data-model="'+m.id.replace(/"/g,'&quot;')+'" aria-pressed="'+String(m.id===$('local-model').value)+'"><b>'+m.label.split(' · ')[0]+'</b><small>'+(m.label.split(' · ').slice(1).join(' · ')||'Model tuỳ chỉnh')+'</small></button>').join('')||'<div style="color:#aaa;font-size:11px">Không tìm thấy model.</div>';
  $('local-model-picker-cards').querySelectorAll('[data-model]').forEach(btn=>btn.addEventListener('click',()=>{$('local-model').value=btn.dataset.model;renderModelPicker();}));
 }
 $('local-model-picker-search').addEventListener('input',renderModelPicker);
 $('local-model-picker-cards').addEventListener('click',e=>{const b=e.target.closest('[data-model]');if(b){$('local-model').value=b.dataset.model;renderModelPicker();}});
 $('local-external-file').addEventListener('change',async e=>{const file=e.target.files?.[0];if(file){$('local-external-json').value=await file.text();$('local-external-status').textContent='Đã đọc '+file.name+'. Kiểm tra cấu hình trước khi thêm.'}});
 $('local-external-add').addEventListener('click',()=>{
  try{
   const cfg=JSON.parse($('local-external-json').value);
   if(!cfg||typeof cfg!=='object'||Array.isArray(cfg))throw new Error('JSON phải là một object.');
   if(!/^[A-Za-z0-9._-]{3,100}$/.test(String(cfg.model_id||'')))throw new Error('model_id không hợp lệ.');
   for(const k of ['model','model_lib']){const u=new URL(String(cfg[k]||''));if(u.protocol!=='https:')throw new Error(k+' phải là URL HTTPS.');}
   if(!cfg.model_lib.toLowerCase().includes('.wasm'))throw new Error('model_lib phải trỏ đến tệp WASM của model MLC.');
   cfg.vram_required_MB=Math.max(128,Math.min(32768,Number(cfg.vram_required_MB)||2048));
   cfg.low_resource_required=!!cfg.low_resource_required;
   const list=customModels().filter(x=>x.model_id!==cfg.model_id);list.push(cfg);
   localStorage.setItem('multi-ai-local-custom-models-v1',JSON.stringify(list));
   $('local-model').value=cfg.model_id;renderModelPicker();$('local-external-status').textContent='Đã thêm '+cfg.model_id+'. Chọn Tải / chuẩn bị mô hình để tải weights.';
  }catch(err){$('local-external-status').textContent='Không thêm được: '+String(err.message||err)}
 });
 function savePrefs(){const chosenTokens=Number($('local-tokens').value)||64;const contextWindow=Number($('local-context-window').value)||DEFAULTS.contextWindow;const p={model:$('local-model').value,temperature:Math.min(LOW_RAM_ENABLED?0.6:1,Math.max(0,Number($('local-temperature').value)||0.3)),maxTokens:Math.min(LOW_RAM_ENABLED?96:256,Math.max(32,chosenTokens)),contextWindow:Math.min(LOW_RAM_ENABLED?1024:4096,Math.max(512,contextWindow)),profileName:$('local-profile-name').value.trim().slice(0,48)||DEFAULTS.profileName,profileInstructions:$('local-profile-instructions').value.slice(0,LOW_RAM_ENABLED?1200:3000)};try{localStorage.setItem(PREF,JSON.stringify(p));localStorage.setItem('multi-ai-local-model-v1',p.model)}catch(_){}window.MultiAI=window.MultiAI||{};window.MultiAI.localPreferences=p;return p}
 function status(){
  const s=window.MultiAI?.localEngine?.getStatus?.()||{},t=s.inferenceAvailable?'Sẵn sàng · '+(s.loadedModel||s.model||'mô hình cục bộ'):s.state==='suspended'?'Đang nghỉ · GPU đã giải phóng, tự đánh thức khi gửi tin nhắn':s.state==='loading'?'Đang tải mô hình…':s.state==='unsupported'?'Thiết bị chưa hỗ trợ WebGPU':s.state==='error'?'Tải thất bại · '+(s.lastError||'hãy thử lại'):'Chưa tải mô hình';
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
  const profile=window.MultiAI?.localEngine?.getPerformanceProfile?.()||RUST_PROFILE;
  const lowRam=LOW_RAM_ENABLED?' · Chế độ RAM thấp: ưu tiên model 360M, tối đa 64 token':' · Ưu tiên model 360M–0.5B trên máy ít RAM';
  const rustLimits=profile?' · Rust '+profile.tier+' · context '+profile.contextWindow+' · output '+profile.maxOutputTokens+' · history '+profile.historyMessages:'';
  $('local-diagnostics').textContent=gpu+ramLabel+' · Runtime: '+(s.runtime||'chưa khởi tạo')+' · Trạng thái: '+(s.state||'unknown')+lowRam+rustLimits+(s.warning?' · '+s.warning:'');
  if(storage?.estimate) storage.estimate().then(q=>{
    const used=Number(q.usage||0),quota=Number(q.quota||0);
    const fmt=n=>n>=1073741824?(n/1073741824).toFixed(2)+' GB':(n/1048576).toFixed(0)+' MB';
    $('local-diagnostics').textContent=gpu+ramLabel+' · Bộ nhớ web: '+fmt(used)+(quota?' / '+fmt(quota):'')+' · '+(s.state||'unknown')+lowRam+rustLimits+(s.warning?' · '+s.warning:'');
  }).catch(()=>{});
 }
 function applyMode(active){
  window.MultiAI=window.MultiAI||{};window.MultiAI.localMode=active;
  try{localStorage.setItem(MODE,active?'1':'0')}catch(_){}
  toggle.setAttribute('aria-pressed',String(active));toggle.innerHTML=active?'✦ Đang dùng Local':'✦ AI Local';
  document.body.classList.toggle('local-mode',active);input.placeholder=active?'Nhập tin nhắn cho AI Local…':'Nhập yêu cầu của bạn…';
  if(active){const s=window.MultiAI.localEngine?.getStatus?.();if(!s?.inferenceAvailable&&s?.state!=='loading'&&s?.state!=='suspended'){settings.classList.add('open');document.getElementById('top-settings-button')?.click();document.getElementById('stab-local')?.click();}}
  else if(window.MultiAI.localEngine?.suspend){window.MultiAI.localEngine.suspend().catch(()=>{});}
 }
 toggle.addEventListener('click',()=>applyMode(toggle.getAttribute('aria-pressed')!=='true'));
 $('local-settings-open').addEventListener('click',()=>{document.getElementById('top-settings-button')?.click();document.getElementById('stab-local')?.click();});
 $('local-settings-close').addEventListener('click',()=>settings.classList.remove('open'));
 $('local-add-external').addEventListener('click',()=>{const id=$('local-external-model').value.trim();if(!/^[A-Za-z0-9._-]{3,140}$/.test(id)){ $('local-download-status').textContent='Model ID không hợp lệ.';return;}if(!Array.from($('local-model').options).some(o=>o.value===id)){const opt=document.createElement('option');opt.value=id;opt.textContent='Model ngoài · '+id;$('local-model').appendChild(opt);} $('local-model').value=id; $('local-download-status').textContent='Đã thêm ID. Nhấn Tải / chuẩn bị mô hình để xác minh và tải.';});
 $('local-settings-save').addEventListener('click',()=>{$('local-download-status').textContent='Đã lưu cài đặt. Tải lại mô hình nếu đổi model.';savePrefs()});
 $('local-model').addEventListener('change',renderModelPicker);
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
