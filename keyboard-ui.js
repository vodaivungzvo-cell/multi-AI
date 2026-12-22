/* Built-in mobile keyboard for the shared chat composer. */
(function () {
  'use strict';
  const KEY='multi-ai-keyboard-settings-v1';
  const defaults={enabled:true,showNumbers:true,showVietnamese:true,enterSends:true};
  const mobile=()=>window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  function read(){try{return {...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(_){return {...defaults}}}
  function mount(){
    const input=document.getElementById('prompt-input'),toggle=document.getElementById('app-keyboard-toggle'),footer=document.querySelector('footer .max-w-4xl');
    if(!input||!toggle||!footer||document.getElementById('app-keyboard-panel'))return;
    let prefs=read(),selectionStart=0,selectionEnd=0;
    const style=document.createElement('style');
    style.textContent=
      '#app-keyboard-panel{display:none;margin:9px 0 2px;padding:10px;border:1px solid rgba(139,92,246,.38);border-radius:18px;background:linear-gradient(145deg,#19172b,#10111c);box-shadow:0 12px 30px #0005;user-select:none}'+
      '#app-keyboard-panel.open{display:block}'+
      '.app-kb-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;color:#c4b5fd;font-size:11px;font-weight:700}'+
      '.app-kb-row{display:flex;justify-content:center;gap:5px;margin:5px 0}'+
      '.app-kb-key{flex:1;min-width:0;min-height:39px;padding:7px 3px;border:1px solid rgba(148,163,184,.18);border-radius:9px;background:linear-gradient(180deg,#29283c,#1b1b2a);color:#f4f4f5;font-size:14px;font-weight:600;box-shadow:0 2px 0 rgba(0,0,0,.28);touch-action:manipulation}'+
      '.app-kb-key:active{transform:translateY(1px);background:#4c3b83}'+
      '.app-kb-key.wide{flex:1.55;font-size:11px;color:#ddd6fe}.app-kb-key.space{flex:5}'+
      '.app-kb-accent-row{display:flex;gap:4px;overflow-x:auto;padding:4px 0;scrollbar-width:thin}'+
      '.app-kb-accent-row .app-kb-key{flex:0 0 34px;min-height:34px}'+
      '#app-keyboard-settings{display:none;grid-template-columns:1fr 1fr;gap:9px;padding:10px 2px 2px;border-top:1px solid #39334f;margin-top:9px}'+
      '#app-keyboard-settings.open{display:grid}'+
      '#app-keyboard-settings label{display:flex;align-items:center;gap:7px;color:#d4d4e5;font-size:11px}'+
      '#app-keyboard-settings input{accent-color:#8b5cf6}'+
      '#app-keyboard-settings .hint{grid-column:1/-1;color:#9ca3af;font-size:10px;line-height:1.4}'+
      '@media(max-width:420px){#app-keyboard-panel{padding:7px}.app-kb-row{gap:4px}.app-kb-key{min-height:37px;font-size:13px}}'+
      '@media(prefers-reduced-motion:reduce){.app-kb-key{transition:none!important}}';
    document.head.appendChild(style);
    const panel=document.createElement('section');panel.id='app-keyboard-panel';panel.setAttribute('aria-label','Bàn phím tích hợp');
    panel.innerHTML=
      '<div class="app-kb-toolbar"><span>⌨ BÀN PHÍM MULTI-AI</span><div class="flex items-center gap-3"><button id="app-kb-settings-open" type="button">⚙ Cài đặt</button><button id="app-kb-hide" type="button" aria-label="Ẩn bàn phím">Ẩn ✕</button></div></div>'+
      '<div id="app-kb-number-row" class="app-kb-row"></div>'+
      '<div class="app-kb-row" data-keys="qwertyuiop"></div>'+
      '<div class="app-kb-row" data-keys="asdfghjkl"></div>'+
      '<div class="app-kb-row"><button class="app-kb-key wide" data-key="SHIFT">⇧</button><button class="app-kb-key wide" data-key="BACKSPACE">⌫</button></div>'+
      '<div class="app-kb-row" data-keys="zxcvbnm"></div>'+
      '<div id="app-kb-vietnamese" class="app-kb-accent-row" aria-label="Ký tự tiếng Việt"></div>'+
      '<div class="app-kb-row"><button class="app-kb-key wide" data-key=",">,</button><button class="app-kb-key space" data-key="SPACE">Space</button><button class="app-kb-key wide" data-key=".">.</button><button class="app-kb-key wide" data-key="ENTER">↵</button></div>'+
      '<div id="app-keyboard-settings">'+
      '<label><input id="app-kb-enabled" type="checkbox"> Bật bàn phím nội bộ</label>'+
      '<label><input id="app-kb-numbers" type="checkbox"> Hàng số</label>'+
      '<label><input id="app-kb-vietnamese-enabled" type="checkbox"> Phím dấu tiếng Việt</label>'+
      '<label><input id="app-kb-enter-sends" type="checkbox"> Enter để gửi</label>'+
      '<div class="hint">Bàn phím này hoạt động trong ô chat Multi-AI. Tắt nó để dùng bàn phím Android hoặc bàn phím phần cứng.</div></div>';
    footer.appendChild(panel);
    const $=id=>document.getElementById(id);
    const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch(_){}};
    const open=()=>{if(!prefs.enabled)return;panel.classList.add('open');toggle.setAttribute('aria-expanded','true');toggle.classList.add('text-violet-300');input.readOnly=mobile();input.focus({preventScroll:true});rememberSelection();};
    const close=()=>{panel.classList.remove('open');toggle.setAttribute('aria-expanded','false');toggle.classList.remove('text-violet-300');input.readOnly=false;};
    function rememberSelection(){selectionStart=input.selectionStart??input.value.length;selectionEnd=input.selectionEnd??selectionStart;}
    function render(){
      $('app-kb-number-row').style.display=prefs.showNumbers?'flex':'none';
      $('app-kb-vietnamese').style.display=prefs.showVietnamese?'flex':'none';
      $('app-kb-number-row').innerHTML='1234567890'.split('').map(k=>'<button type="button" class="app-kb-key" data-key="'+k+'">'+k+'</button>').join('');
      document.querySelectorAll('#app-keyboard-panel [data-keys]').forEach(row=>{row.innerHTML=row.dataset.keys.split('').map(k=>'<button type="button" class="app-kb-key" data-key="'+k+'">'+k+'</button>').join('')});
      const accents='ă â ê ô ơ ư đ á à ả ã ạ ấ ầ ẩ ẫ ậ ắ ằ ẳ ẵ ặ é è ẻ ẽ ẹ ế ề ể ễ ệ ó ò ỏ õ ọ ố ồ ổ ỗ ộ ớ ờ ở ỡ ợ ú ù ủ ũ ụ ứ ừ ử ữ ự í ì ỉ ĩ ị ý ỳ ỷ ỹ ỵ'.split(' ');
      $('app-kb-vietnamese').innerHTML=accents.map(k=>'<button type="button" class="app-kb-key" data-key="'+k+'">'+k+'</button>').join('');
      $('app-kb-enabled').checked=prefs.enabled;$('app-kb-numbers').checked=prefs.showNumbers;$('app-kb-vietnamese-enabled').checked=prefs.showVietnamese;$('app-kb-enter-sends').checked=prefs.enterSends;
    }
    function applyEdit(key){
      const text=input.value,start=Math.min(selectionStart,text.length),end=Math.min(Math.max(start,selectionEnd),text.length);
      const prefix=text.slice(0,start),selected=text.slice(start,end),suffix=text.slice(end);
      const rust=window.MultiAI?.localEngine?.applyKeyboardKey?.(prefix,selected,suffix,key);
      let next=rust;
      if(typeof next!=='string'){
        if(key==='BACKSPACE'&&selected==='')next=Array.from(prefix).slice(0,-1).join('')+suffix;
        else next=prefix+(key==='SPACE'?' ':key==='ENTER'?'\\n':key)+suffix;
      }
      input.value=next;selectionStart=selectionEnd=next.length;
      input.setSelectionRange(selectionStart,selectionEnd);input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    function insert(value){applyEdit(value);}
    function backspace(){applyEdit('BACKSPACE');}
    function backspace(){
      const text=input.value;let start=Math.min(selectionStart,text.length),end=Math.min(Math.max(start,selectionEnd),text.length);
      if(start===end&&start>0){const prev=Array.from(text.slice(0,start)).pop()||'';start-=prev.length;}
      input.value=text.slice(0,start)+text.slice(end);selectionStart=selectionEnd=start;input.setSelectionRange(start,start);input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    let shifted=false;
    panel.addEventListener('pointerdown',e=>{if(e.target.closest('button'))e.preventDefault()});
    panel.addEventListener('click',e=>{
      const b=e.target.closest('[data-key]');if(!b)return;rememberSelection();const key=b.dataset.key;
      if(key==='SHIFT'){shifted=!shifted;panel.querySelectorAll('[data-keys] [data-key]').forEach(x=>x.textContent=shifted?x.dataset.key.toUpperCase():x.dataset.key);return;}
      if(key==='BACKSPACE'){backspace();return;}
      if(key==='ENTER'){if(prefs.enterSends){close();if(typeof window.sendMessage==='function')window.sendMessage()}else insert('\n');return;}
      if(key==='SPACE'){insert(' ');return;}
      insert(shifted?key.toUpperCase():key);shifted=false;
      panel.querySelectorAll('[data-keys] [data-key]').forEach(x=>x.textContent=x.dataset.key);
    });
    toggle.addEventListener('click',()=>panel.classList.contains('open')?close():open());
    input.addEventListener('click',()=>{if(prefs.enabled&&mobile())open();});
    input.addEventListener('keyup',rememberSelection);input.addEventListener('select',rememberSelection);
    $('app-kb-hide').addEventListener('click',close);
    $('app-kb-settings-open').addEventListener('click',()=>$('app-keyboard-settings').classList.toggle('open'));
    $('app-kb-enabled').addEventListener('change',e=>{prefs.enabled=e.target.checked;save();if(!prefs.enabled)close();else if(mobile())open();});
    $('app-kb-numbers').addEventListener('change',e=>{prefs.showNumbers=e.target.checked;save();render();});
    $('app-kb-vietnamese-enabled').addEventListener('change',e=>{prefs.showVietnamese=e.target.checked;save();render();});
    $('app-kb-enter-sends').addEventListener('change',e=>{prefs.enterSends=e.target.checked;save();});
    render();
    if(prefs.enabled&&mobile())input.readOnly=true;
    window.MultiAI=window.MultiAI||{};window.MultiAI.keyboard={open,close,getSettings:()=>({...prefs})};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();