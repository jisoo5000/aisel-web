(function(root){
 'use strict';const d=root.document,adapter=root.AiselEditorAdapter;if(!adapter)return;
 const original=d.getElementById('designer'),button=d.getElementById('mobileDesignerName'),select=d.createElement('select');select.id='workorderDesignerSelect';select.className='noprint';select.setAttribute('aria-label','담당자');button.after(select);button.hidden=true;
 const manager=d.createElement('div');manager.id='workorderDesignerManager';manager.className='noprint';d.querySelector('#sheet > .title-row').after(manager);
 const notice=d.createElement('span');notice.className='editor-designer-notice noprint';notice.setAttribute('role','status');manager.before(notice);
 const picker=root.AiselDesigners.mountPicker(select,{value:original.value,placeholder:'담당자',managerHost:manager,includeNames:[original.value].filter(Boolean),onChange:name=>{notice.textContent='';adapter.setDesigner(name);},onError:error=>{notice.textContent=error.message;}});
 function syncDesigner(){const name=original.value;picker.refresh({value:name,includeNames:[name].filter(Boolean),disabled:original.disabled||original.readOnly});button.hidden=true;}
 let key=null,finalValue='',pendingFold=false,folded=false,composing=false;
 const records=d.getElementById('mobileSampleRecords'),final=d.getElementById('materials');
 function paint(){
  records.classList.toggle('changes-folded',folded);
  records.querySelectorAll('.changes-toggle').forEach((button,index)=>{
   const text=index?'추가 수정사항':'수정사항';
   let label=button.querySelector('.changes-toggle-label'),icon=button.querySelector('.changes-toggle-icon');
   if(!label||!icon){
    label=d.createElement('span');label.className='changes-toggle-label';
    icon=d.createElementNS('http://www.w3.org/2000/svg','svg');icon.classList.add('changes-toggle-icon');
    icon.setAttribute('viewBox','0 0 14 14');icon.setAttribute('width','14');icon.setAttribute('height','14');
    icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
    const path=d.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d','M4.5 3 8.5 7 4.5 11');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');
    path.setAttribute('stroke-width','1.5');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');
    icon.append(path);button.replaceChildren(label,icon);
   }
   if(label.textContent!==text)label.textContent=text;
   button.setAttribute('aria-expanded',String(!folded));
  });
 }
 function foldConfirmed(){
  // A blur cannot acknowledge a failed save or a newer, still-unsaved edit.
  if(pendingFold&&!composing&&d.activeElement!==final&&finalValue&&final.value.trim()===finalValue){
   folded=true;pendingFold=false;paint();
  }
 }
 function refresh(st,code,options={}){
  syncDesigner();
  if(!options.saved&&!options.loaded)return;
  const value=String(st?.materials||'').trim();
  if(key!==code){key=code;finalValue=value;pendingFold=false;folded=!!value;composing=false;paint();return;}
  if(value!==finalValue){
   finalValue=value;pendingFold=!!value;
   if(!value){folded=false;pendingFold=false;}
   foldConfirmed();paint();
  }
 }
 records.addEventListener('click',event=>{if(event.target.closest('.changes-toggle')){folded=!folded;pendingFold=false;paint();}});
 final.addEventListener('blur',foldConfirmed);
 final.addEventListener('input',()=>{if(!final.value.trim()){folded=false;pendingFold=false;paint();}});
 final.addEventListener('compositionstart',()=>{composing=true;});
 final.addEventListener('compositionend',()=>{composing=false;queueMicrotask(foldConfirmed);});
 new MutationObserver(()=>{
  if([...records.querySelectorAll('.changes-toggle')].some((button,index)=>
   button.getAttribute('aria-expanded')!==String(!folded)||!button.querySelector('.changes-toggle-icon')||
   button.querySelector('.changes-toggle-label')?.textContent!==(index?'추가 수정사항':'수정사항')))paint();
 }).observe(records,{childList:true,subtree:true});
 root.AiselEditorEnhancements={refresh,syncDesigner,paintChanges:paint,collapseChanges:()=>{folded=true;pendingFold=false;paint();}};const current=adapter.state();refresh(current.record,current.code,{loaded:true});paint();root.addEventListener('aisel-session-change',syncDesigner);
})(window);

// Both published editions edit the same Firebase workorder. Read-only staff use their separate projection.
(function mountOrderOutput(root) {
  'use strict';
  const d=root.document, editor=d.getElementById('editorView'), adapter=root.AiselEditorAdapter;
  if(!['staff','owner'].includes(d.documentElement.dataset.appEdition) || !adapter || !editor) return;
  const byId=id=>d.getElementById(id);
  const make=(tag,text)=>{const el=d.createElement(tag);if(text)el.textContent=text;return el;};
  function mountMaterialNotes(){
    const memo=byId('materials'),cell=memo.closest('.cell.mat'),title=cell.querySelector('.sec-title');
    const add=make('button','＋ 수정 추가'),draft=make('textarea'),history=make('div'),legacy=make('details');
    const records=byId('mobileSampleRecords');
    add.id='addMaterialNote';add.type='button';add.className='noprint';add.setAttribute('aria-controls','materialNoteDraft');
    title.append(add);
    draft.id='materialNoteDraft';draft.className='noprint';draft.hidden=true;
    draft.placeholder='새 주의사항을 입력하세요';draft.setAttribute('aria-label','새 주의사항');
    memo.before(draft);
    history.id='materialNoteHistory';history.className='noprint';memo.after(history);
    legacy.id='materialLegacyRecords';legacy.className='noprint';legacy.append(make('summary','이전 수정 기록'),records);
    history.after(legacy);
    let storageKey='',entry=null,busy=false,lastHistory='';
    function draftKey(code){
      const uid=root.AiselAccess?.session?.uid;
      return code&&uid?'aisel:material-note:'+uid+':'+code:'';
    }
    function persist(value,key=storageKey){
      if(!key)return;
      try{if(value?.text)sessionStorage.setItem(key,JSON.stringify(value));else sessionStorage.removeItem(key);}catch(_){}
    }
    function oldRecords(){
      legacy.hidden=![...records.children].some(card=>card.querySelector('textarea')?.value.trim()||card.querySelector('img'));
    }
    function render(){
      const {code,record}=adapter.state(),nextKey=draftKey(code);
      if(storageKey!==nextKey){
        storageKey=nextKey;entry=null;busy=false;legacy.open=false;
        try{
          const saved=nextKey&&JSON.parse(sessionStorage.getItem(nextKey));
          if(saved?.id && typeof saved.text==='string' && Number.isFinite(saved.at))entry=saved;
        }catch(_){}
        if(entry&&(record?.materialNoteRevision===entry.id||record?.materialNoteHistory?.[entry.id])){persist(null);entry=null;}
      }
      const editing=!!entry;
      draft.hidden=!editing;cell.toggleAttribute('data-new-note',editing);
      if(draft.value!==(entry?.text||''))draft.value=entry?.text||'';
      draft.readOnly=busy;add.disabled=busy;
      add.textContent=editing?'취소':'＋ 수정 추가';add.setAttribute('aria-expanded',String(editing));
      const rows=Object.entries(record?.materialNoteHistory||{}).filter(([id,row])=>id!==record?.materialNoteRevision&&typeof row?.text==='string'&&row.text.trim())
        .map(([,row])=>row).sort((a,b)=>(b.archivedAt||b.addedAt)-(a.archivedAt||a.addedAt));
      if(editing&&memo.value.trim())rows.unshift({text:memo.value});
      const signature=JSON.stringify(rows);
      if(signature!==lastHistory){
        lastHistory=signature;history.replaceChildren();
        for(const row of rows){
          const article=make('article'),date=row.archivedAt?new Date(row.archivedAt).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'}):'';
          article.append(make('small',date?date+' 보관':row.addedAt?'이전 내용':'기존 내용'),make('p',row.text));
          history.append(article);
        }
      }
      history.hidden=!rows.length;oldRecords();
    }
    add.addEventListener('click',()=>{
      render();
      if(busy)return;
      if(entry){persist(null);entry=null;render();return;}
      if(!memo.value.trim()){memo.focus();return;}
      if(!adapter.ready()||!adapter.state().code)return;
      entry={id:root.crypto.randomUUID(),at:Date.now(),text:''};
      render();draft.focus();
    });
    draft.addEventListener('input',()=>{
      if(entry){entry.text=draft.value;persist(entry);}
    });
    records.addEventListener('input',oldRecords);
    new MutationObserver(oldRecords).observe(records,{childList:true,subtree:true});
    async function commit(code,saveEntry){
      if(!entry||busy||draftKey(code)!==storageKey)return;
      const item={...entry,text:entry.text.trim()},key=storageKey;
      if(!item.text||item.text===memo.value.trim()){persist(null);entry=null;render();return;}
      busy=true;render();
      try{
        await saveEntry(code,item);
        persist(null,key);
        if(storageKey===key&&entry?.id===item.id)entry=null;
      }finally{if(storageKey===key){busy=false;render();}}
    }
    root.AiselMaterialNotes={commit,render};
    root.addEventListener('aisel-session-change',render);
    render();
  }
  mountMaterialNotes();
  function mountFactoryInstructions(){
    const host=make('div');host.id='factoryInstructionFields';host.className='noprint';
    byId('materials').closest('.cell.mat').append(host);
    const addSection=(title)=>{
      const box=make('section'),head=make('div'),label=make('strong',title);
      head.className='factory-field-heading';head.append(label);box.append(head);host.append(box);
      return {box,head};
    };
    const {box:messageBox}=addSection('공장 전달사항');
    const palette=make('div'),rich=make('div'),mirror=make('pre'),message=make('textarea');
    palette.className='factory-ink-tools';rich.className='factory-rich';
    mirror.setAttribute('aria-hidden','true');message.id='factoryMessage';message.setAttribute('aria-label','공장 전달사항');
    message.placeholder='공장에 전달할 내용을 입력하세요';message.rows=3;
    rich.append(mirror,message);messageBox.append(palette,rich);
    const inkNames={plain:'기본 검정',red:'강조 · 빨강',blue:'사이즈 가이드 · 파랑'};
    let runs=[],ink='plain',groups=[],cache={},activeCode;
    const read=(id,fallback)=>{
      try{return JSON.parse(byId(id).value||'null')??fallback;}catch(_){return fallback;}
    };
    function write(id,value){
      const field=byId(id),raw=JSON.stringify(value);
      if(field.value===raw)return;
      cache[id]=field.value=raw;field.dispatchEvent(new Event('input',{bubbles:true}));
    }
    function merge(parts){
      const result=[];
      for(const part of parts){
        if(!part||typeof part.text!=='string'||!part.text)continue;
        const color=Object.hasOwn(inkNames,part.color)?part.color:'plain';
        if(result.at(-1)?.color===color)result.at(-1).text+=part.text;
        else result.push({text:part.text,color});
      }
      return result;
    }
    function slice(parts,start,end){
      let offset=0;const result=[];
      for(const part of parts){
        const next=offset+part.text.length;
        if(start<next&&end>offset)result.push({color:part.color,text:part.text.slice(Math.max(0,start-offset),end-offset)});
        offset=next;
      }
      return result;
    }
    function paintMessage(){
      mirror.replaceChildren();
      for(const part of runs){
        const span=make('span',part.text);span.dataset.ink=part.color;mirror.append(span);
      }
      mirror.append(d.createTextNode('\u200b'));
      for(const btn of palette.children)btn.setAttribute('aria-pressed',String(btn.dataset.ink===ink));
    }
    for(const color of ['red','blue','plain']){
      const btn=make('button',inkNames[color]);btn.type='button';btn.dataset.ink=color;
      btn.addEventListener('mousedown',e=>e.preventDefault());
      btn.onclick=()=>{
        const a=message.selectionStart,b=message.selectionEnd;ink=color;
        if(b>a){
          runs=merge([...slice(runs,0,a),{text:message.value.slice(a,b),color},...slice(runs,b,Infinity)]);
          write('factoryMessageData',runs);
        }
        paintMessage();message.focus();message.setSelectionRange(a,b);
      };
      palette.append(btn);
    }
    let inputRange=null;
    message.addEventListener('beforeinput',()=>{inputRange=[message.selectionStart,message.selectionEnd];});
    message.addEventListener('input',()=>{
      const before=runs.map(p=>p.text).join(''),after=message.value;
      let a=0,b=before.length,c=after.length;
      if(inputRange&&before.slice(0,inputRange[0])===after.slice(0,inputRange[0])&&
        after.endsWith(before.slice(inputRange[1]))&&after.length>=inputRange[0]+before.length-inputRange[1]){
        a=inputRange[0];b=inputRange[1];c=after.length-before.length+b;
      }else{
        while(a<b&&a<c&&before[a]===after[a])a++;
        while(b>a&&c>a&&before[b-1]===after[c-1]){b--;c--;}
      }
      inputRange=null;
      runs=merge([...slice(runs,0,a),{text:after.slice(a,c),color:ink},...slice(runs,b,Infinity)]);
      paintMessage();write('factoryMessageData',runs);
    });
    message.addEventListener('scroll',()=>{mirror.scrollTop=message.scrollTop;mirror.scrollLeft=message.scrollLeft;});
    const {box:usageBox,head:usageHead}=addSection('요척'),more=make('button','＋ 요척 추가'),rows=make('div');
    more.type='button';more.id='addFactoryUsage';more.setAttribute('aria-label','요척 추가');usageHead.append(more);
    const hint=make('span','같은 요척을 쓰는 사이즈를 함께 선택해 주세요.');hint.className='factory-usage-hint';
    usageHead.insertBefore(hint,more);
    rows.id='factoryUsageRows';usageBox.append(rows);
    const sizes=['1번','2번','S','M','L','XL','2XL','3XL'];
    const blank=()=>({sizes:[],yards:''});
    function saveRows(){write('factoryUsageData',groups.filter(row=>row.sizes.length||row.yards.trim()));}
    function choices(){
      for(const [index,el] of [...rows.children].entries()){
        for(const btn of el.querySelectorAll('[data-size]')){
          const size=btn.dataset.size;
          btn.setAttribute('aria-pressed',String(groups[index].sizes.includes(size)));
          btn.disabled=groups.some((other,i)=>i!==index&&other.sizes.includes(size));
        }
      }
    }
    function drawRows(){
      rows.replaceChildren();
      groups.forEach((row,index)=>{
        const line=make('div'),chips=make('div'),amount=make('label'),input=make('input'),remove=make('button','×');
        line.className='factory-usage-row';chips.className='factory-size-choices';
        chips.setAttribute('role','group');chips.setAttribute('aria-label',(index+1)+'번째 요척 적용 사이즈');
        for(const size of sizes){
          const btn=make('button',size);btn.type='button';btn.dataset.size=size;
          btn.onclick=()=>{row.sizes=row.sizes.includes(size)?row.sizes.filter(s=>s!==size):sizes.filter(s=>s===size||row.sizes.includes(s));choices();saveRows();};chips.append(btn);
        }
        input.type='text';input.inputMode='decimal';input.placeholder='1.5';input.value=row.yards;
        input.setAttribute('aria-label',(index+1)+'번째 요척 야드 수');
        input.oninput=()=>{row.yards=input.value;saveRows();};
        amount.append(input,make('span','야드'));remove.type='button';remove.setAttribute('aria-label',(index+1)+'번째 요척 삭제');
        remove.onclick=()=>{groups.splice(index,1);if(!groups.length)groups.push(blank());drawRows();saveRows();};
        line.append(chips,amount,remove);rows.append(line);
      });choices();
    }
    more.onclick=()=>{
      let idx=groups.findIndex(row=>!row.sizes.length&&!row.yards.trim());
      if(idx<0){idx=groups.length;groups.push(blank());drawRows();}
      rows.children[idx]?.querySelector('button:not(:disabled)')?.focus();
    };
    const {box:suppliesBox}=addSection('부자재'),supplies=make('textarea');
    supplies.id='factorySupplies';supplies.rows=3;supplies.placeholder='예) 단추 11.5mm · 포그블루 · 4개';supplies.setAttribute('aria-label','부자재');
    supplies.oninput=()=>write('factorySuppliesData',supplies.value);suppliesBox.append(supplies);
    function refresh(){
      const code=adapter.state().code;
      if(code!==activeCode){cache={};ink='plain';inputRange=null;activeCode=code;}
      function changed(id){const raw=byId(id).value;if(cache[id]===raw)return false;cache[id]=raw;return true;}
      if(changed('factoryMessageData')){const value=read('factoryMessageData',[]);runs=merge(Array.isArray(value)?value:[]);message.value=runs.map(p=>p.text).join('');paintMessage();}
      if(changed('factoryUsageData')){const value=read('factoryUsageData',[]);groups=(Array.isArray(value)?value:[]).map(row=>({sizes:sizes.filter(s=>row?.sizes?.includes(s)),yards:String(row?.yards??'')}));if(!groups.length)groups=[blank()];drawRows();}
      if(changed('factorySuppliesData'))supplies.value=String(read('factorySuppliesData',''));
    }
    function formatSizes(list){
      const segments=[];let chunk=[];
      function flush(){if(chunk.length)segments.push(chunk.length>=3?chunk[0]+'~'+chunk.at(-1):chunk.join('·'));chunk=[];}
      for(const size of sizes){if(size==='S')flush();if(list.includes(size))chunk.push(size);else flush();}
      flush();return segments.join('·');
    }
    function usage(){
      return groups.filter(row=>row.sizes.length&&Number(row.yards.trim().replace(',','.'))>0).map(row=>formatSizes(row.sizes)+'　'+row.yards.trim().replace(',','.')+'야드').join('\n');
    }
    function validate(){
      const invalid=groups.findIndex(row=>(row.sizes.length||row.yards.trim())&&(!row.sizes.length||! /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(row.yards.trim())||Number(row.yards.replace(',','.'))<=0));
      if(invalid>=0){rows.children[invalid]?.querySelector('input')?.focus();throw Error((invalid+1)+'번째 요척의 사이즈와 야드 수를 입력해주세요.');}
    }
    function publicMessage(){
      const text=runs.map(p=>p.text).join(''),parts=[];let offset=0;
      for(const line of text.split('\n')){
        const safe=publicSpecLine(line);
        if(safe||!line.trim()){
          if(parts.length)parts.push({text:'\n',color:'plain'});
          parts.push(...(safe===line.trim()?slice(runs,offset,offset+line.length):[{text:safe,color:'plain'}]));
        }
        offset+=line.length+1;
      }
      return merge(parts);
    }
    refresh();
    return {refresh,usage,validate,publicMessage,messageRuns:()=>runs.map(({text,color})=>({text,color})),supplies:()=>supplies.value,has:id=>byId(id).value!==''};
  }

  const instructions=mountFactoryInstructions();root.AiselFactoryInstructions=instructions;
  const stage=byId('statusBar').querySelector('[data-status="order"]');
  const panel=byId('orderSizePanel'), save=byId('orderQuantityConfirm'), quantity=byId('newBtn');
  const factory=byId('factorySaveBtn'), saveWorkorder=byId('printBtn');
  const receipt=make('section'),heading=make('strong'),details=make('div'),actions=make('div');
  receipt.id='workorderOutput';receipt.className='noprint';heading.tabIndex=-1;heading.setAttribute('role','status');
  details.className='order-output-lines';actions.className='order-output-actions';
  factory.textContent='공장 PDF 인쇄';saveWorkorder.textContent='저장';
  const finalPdf=make('button','PDF 인쇄');
  finalPdf.id='finalPdfPrintBtn';finalPdf.type='button';finalPdf.className='btn ghost nav-btn';
  finalPdf.onclick=()=>openPdf(false);
  for(const el of [saveWorkorder,factory,finalPdf]){el.title=el.textContent;el.setAttribute('aria-label',el.textContent);actions.append(el);}
  receipt.append(actions);
  const history=make('section');
  history.className='order-history';history.setAttribute('aria-label','발주 내역');
  history.append(heading,details);panel.prepend(history);
  const historyEditor=root.AiselOrderHistory.mount(history,heading,adapter);
  const orderName=byId('orderSubmitName'),orderIdentity=make('div'),orderCode=make('span');
  orderIdentity.className='order-identity';orderName.before(orderIdentity);
  orderIdentity.append(make('span','품명'),orderName,make('span','품번'),orderCode);
  const bar=byId('statusBar'),flowBox=make('section');
  flowBox.id='productionOrderFlow';flowBox.className='noprint';
  (editor.querySelector('.editor-mobile-head')||bar).after(flowBox);
  flowBox.append(bar,panel,byId('orderSubmitBar'),receipt);
  stage.setAttribute('aria-controls','orderSizePanel');stage.setAttribute('aria-expanded','false');
  bar.setAttribute('aria-label','제작 상태');bar.setAttribute('role','group');
  const drop=bar.querySelector('[data-status="drop"]');drop.title='드롭 · 제작 중단';drop.setAttribute('aria-label','드롭 · 제작 중단');
  bar.querySelector('[data-status="pdp"]').hidden=true;
  bar.querySelector('[data-status="sale"]').hidden=false;
  enableStageSwipe(bar);
  function enableStageSwipe(track){
    const buttons=[...track.querySelectorAll('button:not([hidden])')];
    let drag=null,ignoreClick=false;
    function position(x){
      const first=buttons[0].getBoundingClientRect();
      return Math.max(0,Math.min(buttons.length-1,(x-first.left)/first.width-.5));
    }
    track.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0||!buttons.includes(event.target)||event.target.disabled)return;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY};ignoreClick=false;
    });
    track.addEventListener('pointermove',event=>{
      if(!drag||event.pointerId!==drag.id)return;
      if(!track.hasAttribute('data-dragging')){
        const dx=Math.abs(event.clientX-drag.x),dy=Math.abs(event.clientY-drag.y);
        if(dy>8&&dy>=dx){drag=null;return;}
        if(dx<8||dx<=dy)return;
        track.setPointerCapture(event.pointerId);track.setAttribute('data-dragging','');
      }
      track.style.setProperty('--stage-drag',position(event.clientX)*100+'%');
    });
    function finish(event){
      if(!drag||event.pointerId!==drag.id)return;
      const moved=track.hasAttribute('data-dragging');drag=null;
      track.removeAttribute('data-dragging');track.style.removeProperty('--stage-drag');
      if(!moved)return;
      ignoreClick=true;
      const bounds=track.getBoundingClientRect();
      if(event.type!=='pointerup'||event.clientY<bounds.top||event.clientY>bounds.bottom)return;
      const target=buttons[Math.round(position(event.clientX))];
      if(!target.disabled&&target.getAttribute('aria-pressed')!=='true')target.click();
    }
    track.addEventListener('pointerup',finish);
    track.addEventListener('pointercancel',finish);
    track.addEventListener('lostpointercapture',finish);
    track.addEventListener('pointerleave',()=>{if(!track.hasAttribute('data-dragging'))drag=null;});
    track.addEventListener('click',event=>{
      if(ignoreClick&&event.detail){ignoreClick=false;event.stopImmediatePropagation();}
    },true);
  }
  const statusNote=make('span');statusNote.id='productionStatusNote';statusNote.setAttribute('role','status');bar.after(statusNote);
  const style=make('style');style.textContent=`
  @media screen{
    html:root body #editorView#editorView #newBtn,html:root body #editorView#editorView #generateNameBtn,html:root body #editorView#editorView #cafe24RegisterBtn,html:root body #editorView .toolbar a[title="대표 디자인 점검 시트 열기"],
    html:root body #editorView #orderQuantityApply,
    html:root body #editorView#editorView #saveBtn:not([data-save-state="error"]):not([data-save-state="pending-code"]):not([data-save-state="index-error"]):not([data-save-state="sheet-error"]),
    html:root body #editorView:not([data-quantity-open]) #orderSizePanel,html:root body #editorView:not([data-quantity-open]) #orderSubmitBar{display:none!important}
    html:root body #editorView #workorderOutput{display:grid;gap:6px;padding:10px 12px;background:#fff;border:1px solid #d4dcdf;border-radius:6px;margin:6px 0;color:#253444;scroll-margin-block:20px}
    #workorderOutput strong:empty,#workorderOutput .order-output-lines:empty{display:none}
    #workorderOutput .order-output-lines{white-space:pre-line;font-size:13px;line-height:1.55}
    #workorderOutput .order-output-actions{display:flex;gap:6px;flex-wrap:wrap}
    html:root body #editorView #workorderOutput .order-output-actions button{display:inline-flex!important;justify-content:center;align-items:center;flex:1 1 120px;min-height:36px;margin:0;padding:4px 9px}
    #orderFabricPosition .fabric-variant-base{display:flex;flex-direction:column;gap:6px;background:white;padding:8px;border:1px solid #d4dcdf;border-radius:6px}
    #orderFabricPosition .designer{display:flex;gap:4px}#orderFabricPosition .designer .k{display:none}
    #orderFabricPosition .designer input{min-width:0;flex:1}
    #orderFabricPosition .fabric-variant-color{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
    #orderFabricPosition .fabric-variant-title{display:none!important}
    html:root body #editorView #orderFabricPosition :is(.fabric-variant-add,.copygen-add-color){width:auto!important;min-width:0!important;padding:0 6px!important;white-space:nowrap;font-size:12px!important}
    html:root body #editorView #orderFabricPosition .fabric-variant-add::after{content:" 원단 추가"}
    html:root body #editorView #orderFabricPosition .copygen-add-color::after{content:" 컬러 추가"}
    html:root body #editorView #orderFabricPosition #colorSwatches{grid-template-columns:repeat(8,minmax(0,1fr));width:100%}
    html:root body #editorView #orderFabricPosition .copygen-add-color{grid-column:1/-1;justify-self:end;border-radius:4px}
    #orderFabricPosition .fabric-actions-bottom{display:flex;align-items:center;justify-content:flex-end;gap:5px}
    .fabric-actions-bottom:empty{display:none}
  }
  @media screen and (max-width:600px){html:root body #editorView #orderFabricPosition~#mobileMeetingSummary{display:none!important}}
  @media screen {
    html:root body #editorView #productionOrderFlow,html:root body #editorView #productionOrderFlow *{box-sizing:border-box}
    html:root body #editorView #productionOrderFlow{display:flex;flex-direction:column;width:100%;min-width:0;margin:0;padding:8px 10px;gap:5px;background:#fff;border:1px solid #d4dcdf;border-top:0;overflow:visible}
    html:root body #editorView #productionOrderFlow :is(#statusBar,#workorderOutput,#orderSizePanel,#orderSubmitBar,#orderFabricPosition){width:100%;max-width:100%;min-width:0;margin:0;position:static}
    html:root body #editorView #productionOrderFlow #statusBar{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;padding:0;border:0}
    html:root body #editorView #productionOrderFlow #statusBar button{width:100%;min-width:0;min-height:33px;padding:3px}
    html:root body #editorView #productionOrderFlow #statusBar [hidden],html:root body #editorView #productionOrderFlow .order-quantity-bulk,html:root body #editorView #productionOrderFlow #orderSizeContext{display:none!important}
    #productionStatusNote:empty{display:none}#productionStatusNote{font-size:12px;color:#745448}
    html:root body #editorView #productionOrderFlow #workorderOutput{padding:0;border:0;margin:0}
    #productionOrderFlow .order-output-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
    html:root body #editorView #productionOrderFlow #workorderOutput button{width:100%;min-width:0;padding:3px}
    html:root body #editorView #productionOrderFlow .fabric-variant-base{padding:6px 0 0;display:flex;flex-direction:column;gap:4px;border:0;border-top:1px solid #d4dcdf;border-radius:0;min-width:0}
    html:root body #editorView #productionOrderFlow .fabric-topline{order:-5;display:flex;align-items:flex-start;gap:4px}
    html:root body #editorView #productionOrderFlow #productColors{flex:1;min-width:0;width:auto;margin:0;padding:0}
    html:root body #editorView #productionOrderFlow #productColors :is(.copygen-card,#colorPicker,.color-heading){min-width:0;width:100%;max-width:100%;margin:0;padding:0;border:0}
    html:root body #editorView #productionOrderFlow #colorSwatches{display:flex;flex-wrap:wrap;gap:4px}
    html:root body #editorView #productionOrderFlow #selectedColors{position:static;display:flex;flex-wrap:wrap}
    html:root body #editorView #productionOrderFlow .fabric-actions-bottom{position:static;display:flex;flex:0 0 auto;gap:3px;margin:0;padding:0}
    html:root body #editorView #productionOrderFlow :is(.fabric-variant-add,.fabric-variant-remove){position:static;display:inline-flex;align-items:center;justify-content:center;height:30px;width:auto!important;min-width:0!important;padding:0 6px!important;border:1px solid #d4dcdf;border-radius:4px;white-space:nowrap}
    html:root body #editorView #productionOrderFlow .fabric-variant-add::after{content:none}
    html:root body #editorView #productionOrderFlow .fabric-variant-base>.designer,html:root body #editorView #productionOrderFlow .fabric-variant-fields{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-flow:row;gap:2px 4px;align-items:end;margin:0!important;width:100%;min-width:0}
    html:root body #editorView #productionOrderFlow .fabric-variant-base>.designer:has(#blend){grid-template-columns:minmax(0,1fr);margin:0}
    html:root body #editorView #productionOrderFlow .fabric-field-label{font-size:11px;line-height:1.3;color:#546272;display:block}
    html:root body #editorView #productionOrderFlow .designer>input,html:root body #editorView #productionOrderFlow .fabric-variant-fields input{width:100%!important;min-width:0!important;margin:0!important;padding:5px;max-width:100%;box-sizing:border-box}
    html:root body #editorView #productionOrderFlow input::placeholder{color:#929aa4}
    html:root body #editorView #productionOrderFlow .fabric-variant-fields label{min-width:0}
    html:root body #editorView #productionOrderFlow .fabric-variant-fields label:last-child{grid-column:1/-1}
    html:root body #editorView #productionOrderFlow .fabric-variant-base>.fabric-variant-color.fabric-single{display:none!important}
    html:root body #editorView #productionOrderFlow .fabric-variant-list:empty{display:none}
    html:root body #editorView #productionOrderFlow .fabric-variant-base>.designer:has(#fabricSampleColor)>:is(input,label){position:static!important;float:none;align-self:start;box-sizing:border-box}
    html:root body #editorView #productionOrderFlow .fabric-variant-base>.designer:has(#fabricSampleColor)>.k{display:none!important}
    html:root body #editorView #productionOrderFlow :is(#fabricSupplierField,#fabricNameField,#fabricSampleColor,#blend){display:block!important;height:36px!important;min-height:36px!important;max-height:36px!important;line-height:normal!important;border:1px solid #d4dcdf;border-radius:4px}
    html:root body #editorView #productionOrderFlow .designer:has(#fabricSampleColor)>input{grid-row:2}
    html:root body #editorView #productionOrderFlow .designer:has(#fabricSampleColor)>label{grid-row:1}
    #productionOrderFlow :is(#fabricSupplierField,label[for="fabricSupplierField"]){grid-column:1}
    #productionOrderFlow :is(#fabricNameField,label[for="fabricNameField"]){grid-column:2}
    #productionOrderFlow :is(#fabricSampleColor,label[for="fabricSampleColor"]){grid-column:3}
    #productionOrderFlow #productColors .color-heading{display:flex!important;flex-wrap:wrap;align-items:center;gap:4px}
    #productionOrderFlow #productColors .color-heading #selectedColors{order:-1;width:100%;margin:0}
    #productionOrderFlow #productColors .color-heading #selectedColors:empty{display:none!important}
    #productionOrderFlow .order-quantity-grid{grid-template-columns:repeat(auto-fit,minmax(80px,1fr));max-width:100%}
    #productionOrderFlow .order-quantity-grid input{min-width:0;max-width:100%}
    html:root body #editorView #productionOrderFlow~#mobileMeetingSummary{display:none!important}
    html:root body #editorView .toolbar:not(:has(#saveBtn[data-save-state="error"],#saveBtn[data-save-state="pending-code"],#saveBtn[data-save-state="index-error"],#saveBtn[data-save-state="sheet-error"])):empty{display:none}
  }
  @media print{body.factory-print-mode #sheet #costCell,body.factory-print-mode #sheet #costCell *{visibility:hidden!important}}
  `;
  style.textContent+=`
  @media screen {
    html:root body #editorView#editorView{--workorder-editor-line:#dedede}
    html:root body #editorView#editorView > #workorderActionNotice{box-sizing:border-box;width:100%;margin:0;padding:3px 7px 5px;font:inherit;font-size:12px;line-height:1.4;overflow-wrap:anywhere}
    html:root body #editorView#editorView .editor-mobile-head{
      display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;gap:3px 4px!important;position:relative;
      box-sizing:border-box;width:100%;min-height:0!important;padding:6px 7px!important;border:1px solid var(--workorder-editor-line);border-bottom:0;border-radius:0!important;margin:0!important
    }
    html:root body #editorView#editorView .editor-mobile-head .editor-mobile-title{grid-column:1/-1;grid-row:1}
    html:root body #editorView#editorView .editor-mobile-head .editor-mobile-caption{
      display:flex;align-items:center;grid-column:1!important;grid-row:2!important;gap:3px!important;min-width:0;flex-wrap:nowrap;margin:0!important;padding:0!important
    }
    html:root body #editorView#editorView .editor-mobile-head :is(.code-edit-button,#mobileProductCode){font-size:12px!important;white-space:nowrap;padding-inline:1px!important;margin:0!important}
    html:root body #editorView#editorView .editor-mobile-head #refPanel{
      grid-column:2!important;grid-row:2!important;align-self:center;position:static!important;display:grid!important;grid-template-columns:max-content auto 30px!important;gap:3px!important;
      width:auto!important;max-width:100%;min-width:0!important;border:0!important;padding:0!important;margin:0!important
    }
    html:root body #editorView#editorView .editor-mobile-head #refPanel :is(.ref-icon-btn,#refAddBtn){width:30px!important;min-width:30px!important;max-width:30px!important;height:30px!important;flex:0 0 30px!important;box-sizing:border-box;padding:0!important}
    html:root body #editorView#editorView .editor-mobile-head #refPanel #refLinksList .ref-short-link{flex:0 0 auto!important;box-sizing:border-box;height:30px!important;display:inline-flex!important;align-items:center;justify-content:center;width:auto!important;min-width:54px!important;max-width:none!important;padding:0 5px!important;white-space:nowrap;font:500 12px/16px var(--aisel-font,system-ui,sans-serif)!important;gap:3px!important}
    html:root body #editorView#editorView .editor-mobile-head:has(.ref-link-row.is-editing) #refPanel{grid-column:1/-1!important;grid-row:3!important;grid-template-columns:minmax(8em,1fr) auto 30px!important;width:100%!important}
    html:root body #editorView#editorView .editor-mobile-head #nameReviewPanel.name-review-required{grid-column:1/-1;grid-row:4}
    #catalogHeaderStatus{padding:2px 3px;white-space:nowrap;background:transparent;border:0;box-shadow:none;font-weight:500;line-height:1.35;color:#475463;font-family:inherit;font-size:11px;cursor:pointer}
    #catalogHeaderDetails{grid-column:1/-1;grid-row:5;min-width:0}#catalogHeaderDetails:empty,#catalogHeaderStatus[hidden],#catalogHeaderDetails[hidden]{display:none!important}
    html:root body #editorView#editorView #productionOrderFlow{gap:0;padding:0!important;margin:0;border:1px solid var(--workorder-editor-line);border-radius:0}
    html:root body #editorView#editorView #productionOrderFlow :where(#statusBar,.order-output-actions){display:grid!important;gap:0!important;padding:0;border:0;background:white}
    html:root body #editorView#editorView #productionOrderFlow #workorderOutput{gap:0}
    html:root body #editorView#editorView #productionOrderFlow :where(#statusBar,.order-output-actions) button{
      font-family:inherit!important;font-size:13px!important;font-weight:600!important;line-height:18px!important;letter-spacing:0!important;
      color:#253444!important;height:38px!important;min-height:38px!important;max-height:38px!important;min-width:0!important;border:0!important;border-radius:0!important;
      border-bottom:1px solid #ccd1d5!important;background:#fff!important;box-shadow:none!important;padding:0 3px!important;margin:0!important
    }
    html:root body #editorView#editorView #productionOrderFlow #statusBar button:not([hidden])+button:not([hidden]),
    html:root body #editorView#editorView #productionOrderFlow #statusBar button[data-status=drop]{border-left:1px solid #ccd1d5!important}
    html:root body #editorView#editorView #productionOrderFlow #statusBar button[aria-pressed=true]{background:#e6ebef!important}
    html:root body #editorView#editorView #productionOrderFlow .order-output-actions{
      gap:6px!important;padding:6px 7px!important;
    }
    html:root body #editorView#editorView #productionOrderFlow .order-output-actions button{
      border:1px solid var(--workorder-editor-line)!important;border-radius:4px!important;background:#fff!important
    }
    html:root body #editorView#editorView #productionOrderFlow .order-output-actions button:hover{background:#f4f6f8!important}
    html:root body #editorView#editorView #productionOrderFlow .order-output-actions button:active{background:#e6ebef!important}
    html:root body #editorView#editorView #productionOrderFlow .order-output-actions button:focus-visible{outline:2px solid #6a7b8c;outline-offset:1px}
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition{border-top:1px solid var(--workorder-editor-line)}
    html:root body #editorView#editorView #productionOrderFlow .fabric-topline{
      display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px 6px
    }
    html:root body #editorView#editorView #productionOrderFlow .fabric-topline>#selectedColors{
      grid-column:1;grid-row:1;display:flex;flex-wrap:wrap;align-items:center;min-width:0;gap:4px;margin:0;padding:0;border:0
    }
    html:root body #editorView#editorView #productionOrderFlow #selectedColors .copygen-color-chip{
      display:inline-flex;align-items:center;gap:2px;width:auto;max-width:100%;min-height:24px;padding:0 5px;font-size:12px;line-height:18px;
      border:0;border-radius:3px;background:var(--workorder-color-bg)!important;color:var(--workorder-color-text)!important
    }
    html:root body #editorView#editorView #productionOrderFlow #selectedColors .copygen-color-chip button{display:inline-flex;align-items:center;justify-content:center;width:24px;min-width:24px;height:24px!important;min-height:24px!important;margin:0;padding:0;color:inherit;font-size:13px;line-height:1;border:0;background:transparent}
    html:root body #editorView#editorView #productionOrderFlow .fabric-topline>.fabric-actions-bottom{grid-column:2;grid-row:1;justify-self:end}
    html:root body #editorView#editorView #productionOrderFlow .fabric-topline>#productColors{grid-column:1/-1;grid-row:2;width:100%}
    html:root body #editorView#editorView #productionOrderFlow #colorSwatches{flex:1 1 auto;min-width:0;display:flex!important;flex-wrap:wrap!important;overflow:visible!important;max-width:100%}
    html:root body #editorView#editorView #productionOrderFlow #colorSwatches .copygen-add-color{
      flex:0 0 auto;width:auto!important;min-width:68px!important;padding-inline:5px!important;gap:2px;
      border:1px solid #ccd3da;border-radius:4px;white-space:nowrap
    }
    html:root body #editorView #sheet .detail2>.cell.mat{height:auto!important;max-height:none!important;overflow:visible!important}
    html:root body #editorView #sheet .cell.mat>.sec-title{display:flex!important;align-items:center;justify-content:space-between;gap:8px}
    html:root body #editorView #addMaterialNote{flex:none;min-height:30px;padding:3px 9px;border:1px solid var(--workorder-editor-line,#dedcd6);border-radius:4px;background:#fff;color:inherit;font:inherit;font-size:13px;white-space:nowrap}
    html:root body #editorView #sheet .cell.mat[data-new-note]>#materials,
    html:root body #editorView #sheet #materialNoteDraft[hidden],
    html:root body #editorView #sheet #materialNoteHistory[hidden],
    html:root body #editorView #sheet #materialLegacyRecords[hidden],
    html:root body #editorView #desktopRecordNote{display:none!important}
    html:root body #editorView #sheet .cell.mat>#materialNoteDraft{box-sizing:border-box;width:100%;min-height:125px;height:160px;padding:10px;border:1px solid #dedcd6;border-radius:4px;font:inherit;line-height:1.6;resize:vertical;color:inherit;background:white}
    #materialNoteHistory article,#materialLegacyRecords{margin-top:8px;padding-top:8px;border-top:1px solid #dedcd6}
    #materialNoteHistory small,#materialLegacyRecords summary{color:#656765;font-size:13px}
    #materialNoteHistory p{margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}
    #materialLegacyRecords summary{cursor:pointer}
    html:root body #editorView #materialLegacyRecords[open]>#mobileSampleRecords{display:block!important}
    html:root body #editorView#editorView #mobileSampleRecords.changes-folded .mobile-change-text{display:none!important}
    html:root body #editorView#editorView #mobileSampleRecords.changes-folded .changes-toggle-icon{transform:rotate(-90deg)}
    #workorderOutput strong:not(:empty),#workorderOutput .order-output-lines:not(:empty),#productionStatusNote:not(:empty){padding:3px 8px}
    html:root body #editorView#editorView #orderFabricPosition .fabric-variant-base{gap:4px;padding:6px 7px!important;margin:0!important;border:0!important;border-radius:0!important}
    html:root body #editorView#editorView #productionOrderFlow #productColors :is(.color-heading,.copygen-card,#colorPicker,#colorSwatches,#selectedColors){border:0!important;box-shadow:none!important;border-radius:0!important;outline:0}
    html:root body #editorView#editorView #productionOrderFlow .fabric-actions-bottom .fabric-variant-add{width:85px!important;min-width:85px!important;flex:0 0 85px!important;padding:0 4px!important}
    html:root body #editorView#editorView #productionOrderFlow .fabric-variant-remove{width:30px!important;min-width:30px!important;padding:0!important}
    html:root body #editorView#editorView #productionOrderFlow .fabric-variant-base>.designer:has(#fabricSampleColor),
    html:root body #editorView#editorView #productionOrderFlow .fabric-variant-fields{grid-template-columns:minmax(0,72fr) minmax(0,114fr) minmax(0,150fr)!important;gap:0 4px!important}
    html:root body #editorView#editorView #productionOrderFlow .fabric-field-label{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden;clip-path:inset(50%);padding:0;white-space:nowrap}
    html:root body #editorView#editorView #productionOrderFlow .fabric-variant-fields label:has(input){position:static;width:auto;height:auto;clip-path:none;overflow:visible}
    html:root body #editorView#editorView #productionOrderFlow .designer:has(#fabricSampleColor)>input{grid-row:1!important}
    html:root body #editorView#editorView #productionOrderFlow .fabric-variant-base :is(input,.fabric-variant-fields input){font:400 12px/1.3 inherit;font-family:inherit!important;font-size:12px!important;letter-spacing:0!important;border-radius:2px!important;padding:4px!important}
    html:root body #editorView#editorView .toolbar:has(.tb-row):not(:has(.toolbar-fields:not([hidden]) :focus,#saveBtn[data-save-state="error"],#saveBtn[data-save-state="pending-code"],#saveBtn[data-save-state="index-error"],#saveBtn[data-save-state="sheet-error"])){min-height:0!important;padding-block:0!important;margin-block:0!important;border-block:0!important}
    html:root body #editorView#editorView .toolbar .tb-row:not(:has(#saveBtn[data-save-state="error"],#saveBtn[data-save-state="pending-code"],#saveBtn[data-save-state="index-error"],#saveBtn[data-save-state="sheet-error"])){min-height:0!important;height:auto;grid-template-areas:none!important;grid-template-rows:none!important;grid-auto-rows:auto!important;row-gap:0!important;padding:0!important;margin:0!important;border:0!important}
    html:root body #editorView#editorView #sheet .sizespec .ss-addrow{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:0!important;padding:0!important;border:1px solid #ccd1d5;border-radius:0!important}
    html:root body #editorView#editorView #sheet .sizespec .ss-addrow button{width:100%;padding:0 2px!important;border:0!important;border-radius:0!important;white-space:nowrap;min-height:32px!important;font-size:12px!important}
    html:root body #editorView#editorView #sheet .sizespec .ss-addrow button+button{border-left:1px solid #ccd1d5!important}
    html:root body #editorView#editorView #sheet .sizespec :is(table,th,td){border-radius:0!important;border-collapse:collapse}
    html:root body #editorView#editorView #sheet .sizespec table input{border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}
    #editorView[data-spec-folded] #sheet .sizespec [data-empty-spec]{display:none!important}
  }
  #factoryMainSheet{display:none}
  @media print{
    #sheet.final-workorder-sheet>.detail2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch}
    #sheet.final-workorder-sheet>.detail2>:is(.cell.mat,.sizespec){box-sizing:border-box;min-width:0;min-height:145mm!important;height:auto!important;overflow:visible!important}
    #sheet.final-workorder-sheet .sizespec .ss-table-wrap{flex:0 0 auto;width:100%;min-width:0}
    #sheet.final-workorder-sheet .sizespec table{width:100%!important;table-layout:fixed}
    #sheet.final-workorder-sheet>.meta>.final-fabric{padding:0!important;row-gap:0;grid-template-rows:repeat(2,minmax(0,1fr))}
    #sheet.final-workorder-sheet .final-fabric-line{display:grid;grid-template-columns:48px minmax(0,1fr);min-height:24px;align-items:stretch}
    #sheet.final-workorder-sheet .final-fabric-line+.final-fabric-line{border-top:1px solid #000}
    #sheet.final-workorder-sheet .final-fabric-line>*{align-content:center;padding:3px 5px;font-size:11px;line-height:1.25;overflow-wrap:anywhere}
    #sheet.final-workorder-sheet .final-fabric-line>strong{border-right:1px solid #000;text-align:center;white-space:nowrap}
    #sheet .sizespec [data-empty-spec]{display:none!important}
    #sheet .sizespec[data-no-measurements] .ss-table-wrap{display:none!important}
    body.aisel-print-ready:not(.factory-print-mode):not(.meeting-print-mode) #sheet:not(.final-workorder-sheet) .sizespec[data-no-measurements]{display:none!important}
    body.aisel-print-ready:not(.factory-print-mode):not(.meeting-print-mode) #sheet:not(.final-workorder-sheet) .detail2:not(:has(.sizespec:not([data-no-measurements])))>.cell.mat{grid-column:1/-1!important}
    body.factory-print-mode:not(.meeting-print-mode) #sheet#sheet{width:190mm!important;max-width:190mm!important;padding:0!important;border:0!important;overflow:visible!important;box-shadow:none!important;background:white!important}
    body.factory-print-mode:not(.meeting-print-mode) #sheet#sheet:has(>#factoryMainSheet)>:not(#factoryMainSheet){display:none!important}
    body.factory-print-mode:not(.meeting-print-mode) #sheet #factoryMainSheet{display:block!important;box-sizing:border-box;width:100%;font:11pt/1.3 "Noto Sans CJK KR","Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif;color:#000}
    ${factoryPrintCss('#factoryMainSheet')}
  }

  @media screen {
    #productionOrderFlow #orderSizeOptions:not([hidden]){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0}
    #productionOrderFlow #orderSizeOptions [data-order-preset]{min-width:0;margin:0;border-radius:0}
    #productionOrderFlow #orderSizeOptions [data-order-preset]+[data-order-preset]{border-left:0}
  }
  @media screen {
    html:root body #editorView#editorView #productionOrderFlow #statusBar#statusBar{
      width:calc(100% - 14px);margin:6px 7px 0;padding:2px;gap:2px!important;
      border:1px solid var(--workorder-editor-line);border-radius:6px;background:#faf9f8
    }
    html:root body #editorView#editorView #productionOrderFlow #statusBar#statusBar button.status-btn[data-status]{
      border:1px solid transparent!important;border-radius:4px!important;background:transparent!important;
      color:#565656!important;box-shadow:none!important
    }
    html:root body #editorView#editorView #productionOrderFlow #statusBar#statusBar button.status-btn[aria-pressed=true]{
      border-color:#cfcecc!important;background:#f0f0ef!important;color:#414345!important;box-shadow:none!important
    }
    html:root body #editorView#editorView #productionOrderFlow #statusBar button:focus-visible{outline:2px solid #8d8980;outline-offset:-3px}
    html:root body #editorView#editorView #productionOrderFlow #orderQuantityRows .order-quantity-grid{
      display:grid!important;grid-template-columns:repeat(auto-fill,minmax(94px,108px))!important;justify-content:start;gap:6px 12px
    }
    html:root body #editorView#editorView #productionOrderFlow #orderQuantityRows .order-quantity-grid label{
      display:grid;grid-template-columns:max-content minmax(40px,54px);justify-content:start;align-items:center;gap:5px;margin:0
    }
    html:root body #editorView#editorView #productionOrderFlow #orderQuantityRows .order-quantity-grid input{width:100%;max-width:54px;min-width:0}
    html:root body #editorView#editorView[data-quantity-open] #productionOrderFlow #orderSubmitBar:not([hidden]){
      display:grid!important;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;
      gap:6px 8px;padding:8px!important;border:0;border-top:1px solid #dcdad5;border-radius:0;background:#fff
    }
    html:root body #editorView#editorView #productionOrderFlow #orderSubmitBar .order-submit-summary{display:contents}
    #orderSubmitBar .order-identity{grid-column:1/-1;grid-row:1;display:grid;grid-template-columns:2.6em minmax(0,1fr);align-items:baseline;gap:2px 8px}
    #orderSubmitBar .order-identity>span:nth-child(odd){color:#666963;font-size:11px;font-weight:600}
    #orderSubmitBar .order-identity>span:last-child{font-size:12px;font-variant-numeric:tabular-nums;color:#5b6063}
    html:root body #editorView#editorView #productionOrderFlow #orderSubmitQuantities{grid-column:1;grid-row:2;min-width:0;font-size:12px;line-height:1.4;overflow-wrap:anywhere}
    html:root body #editorView#editorView #productionOrderFlow #orderQuantityTotal{grid-column:2;grid-row:2;justify-self:end;white-space:nowrap;font-size:12px;font-weight:600}
    html:root body #editorView#editorView #productionOrderFlow #orderQuantityConfirm{
      grid-column:3;grid-row:2;width:auto;min-width:48px;min-height:34px;padding:0 10px;border:1px solid #474841;
      border-radius:4px;background:#494b44;color:white;font:inherit;font-size:12px;font-weight:600;line-height:1.25
    }
    html:root body #editorView#editorView #productionOrderFlow #orderQuantityConfirm:disabled{border-color:#d1d0ca;background:#e9e8e4;color:#767770}
    html:root body #editorView#editorView #productionOrderFlow .fabric-topline{
      display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;column-gap:5px;row-gap:2px
    }
    html:root body #editorView#editorView #productionOrderFlow .fabric-topline>#selectedColors{grid-column:1/-1;grid-row:1}
    html:root body #editorView#editorView #productionOrderFlow .fabric-topline>#selectedColors:empty{display:none}
    html:root body #editorView#editorView #productionOrderFlow .fabric-topline>#productColors{grid-column:1;grid-row:2}
    html:root body #editorView#editorView #productionOrderFlow .fabric-topline>.fabric-actions-bottom{
      grid-column:2;grid-row:2;display:flex!important;gap:3px;height:29px;align-items:center;justify-self:end
    }
    html:root body #editorView#editorView #productionOrderFlow #productColors,
    html:root body #editorView#editorView #productionOrderFlow #productColors > .copygen-card,
    html:root body #editorView#editorView #productionOrderFlow #productColors .color-heading{
      display:block!important;box-sizing:border-box!important;width:100%!important;max-width:100%!important;
      min-width:0!important;min-height:0!important;height:auto!important;padding:0!important;margin:0!important;
      border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important
    }
    html:root body #editorView#editorView #productionOrderFlow #productColors .color-heading:empty{display:none!important}
    html:root body #editorView#editorView #productionOrderFlow #productColors :is(.color-heading,.copygen-card)::before,
    html:root body #editorView#editorView #productionOrderFlow #productColors :is(.color-heading,.copygen-card)::after{content:none!important}
    html:root body #editorView#editorView #productionOrderFlow #productColors .color-heading h2{display:none!important}
    html:root body #editorView#editorView #productionOrderFlow #productColors #colorSwatches{
      display:grid!important;grid-template-columns:repeat(9,minmax(0,1fr))!important;align-items:center;
      gap:0!important;min-width:0;width:100%;height:29px;margin:0!important;padding-block:0!important;overflow:visible!important
    }
    html:root body #editorView#editorView #productionOrderFlow #productColors #colorSwatches .copygen-swatch-btn{
      display:flex;align-items:center;justify-content:center;width:100%!important;min-width:0!important;max-width:none;
      padding:0!important;margin:0!important;grid-column:auto;justify-self:stretch;height:29px;line-height:1
    }
    html:root body #editorView#editorView #productionOrderFlow #productColors #colorSwatches .color-dot{
      width:min(100%,22px);height:auto;aspect-ratio:1;max-width:22px;flex:none;box-sizing:border-box
    }
    html:root body #editorView#editorView #productionOrderFlow #colorSwatches .copygen-add-color{
      border:0;border-radius:3px;font-size:17px!important;color:#575b55;background:transparent
    }
    html:root body #editorView#editorView #productionOrderFlow #colorSwatches .copygen-add-color::after,
    html:root body #editorView#editorView #productionOrderFlow .fabric-actions-bottom .fabric-variant-add::after{content:none!important}
    html:root body #editorView#editorView #productionOrderFlow .fabric-actions-bottom .fabric-variant-add{
      width:58px!important;min-width:58px!important;flex:0 0 58px!important;height:28px!important;min-height:28px!important;line-height:1;padding:0 2px!important
    }
    html:root body #editorView#editorView #productionOrderFlow .fabric-actions-bottom .fabric-variant-remove{
      width:28px!important;min-width:28px!important;flex:0 0 28px!important;height:28px!important;min-height:28px!important;padding:0!important
    }
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition :is(input[type=text],input:not([type])){
      font-family:inherit!important;font-weight:400!important;color:#555a5d!important;-webkit-text-fill-color:#555a5d!important
    }
    html:root body #editorView#editorView #orderFabricPosition :is(#fabricSupplierField,#fabricNameField,#fabricSampleColor,#blend,.fabric-variant-fields input){
      border-color:var(--workorder-editor-line)!important
    }
    html:root body #editorView#editorView #productionOrderFlow .fabric-topline:has(>#selectedColors:empty)>:is(#productColors,.fabric-actions-bottom){grid-row:1}
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition input::placeholder{
      color:#92989d!important;-webkit-text-fill-color:#92989d!important;opacity:1
    }
  }
  @media print {
    #factoryMainSheet .fm-meta th:nth-child(3){width:19mm}
    #factoryMainSheet .fm-measures td{white-space:normal;word-break:keep-all;overflow-wrap:normal}
    #factoryMainSheet .fm-grid.wide .fm-measures td{font-size:9.5pt;padding-inline:.25mm}
    #sheet .sizespec[data-many-sizes] td:not(.part-cell) .print-table-value{font-size:8pt!important;white-space:normal!important;word-break:keep-all!important;overflow-wrap:normal!important;padding-inline:0!important}
  }
`;
  style.textContent+=`  @media screen{
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition .designer:has(#workorderFabricWidth){
      display:grid!important;grid-template-columns:minmax(0,26fr) minmax(0,45fr) minmax(0,29fr)!important;gap:2px 5px!important}
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition .designer:has(#fabricSampleColor){
      display:grid!important;grid-template-columns:minmax(0,40fr) minmax(0,60fr)!important;gap:2px 5px!important}
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-field-label{
      position:static!important;width:auto!important;height:auto!important;overflow:visible;clip-path:none!important;font-size:12px;font-weight:500}
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition .designer>label{grid-row:1!important}
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition .designer>:is(input,textarea){grid-row:2!important}
    html:root body #editorView#editorView #orderFabricPosition :is(#workorderFabricWidth,label[for="workorderFabricWidth"]){grid-column:3!important}
    html:root body #editorView#editorView #orderFabricPosition :is(#blend,label[for="blend"]){grid-column:1!important}
    html:root body #editorView#editorView #orderFabricPosition :is(#fabricSampleColor,label[for="fabricSampleColor"]){grid-column:2!important}
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition :is(#fabricSupplierField,#fabricNameField,#workorderFabricWidth,#blend,#fabricSampleColor,.fabric-variant-fields input,.fabric-variant-fields textarea,.fabric-part-input){
      box-sizing:border-box;width:100%!important;min-width:0!important;font-family:inherit!important;font-size:14px!important;line-height:1.35!important;border:1px solid #dedcd6!important;border-radius:3px!important;background:#fff!important;padding:6px!important;height:36px!important}
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition :is(#fabricSupplierField,#fabricNameField,#workorderFabricWidth,#blend,#fabricSampleColor,.fabric-variant-fields input,.fabric-variant-fields textarea,.fabric-part-input):placeholder-shown {background-color:#f7ecee!important}
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition :is(#fabricSampleColor,.fabric-variant-fields textarea){
      height:auto!important;min-height:36px!important;max-height:none!important;resize:vertical;field-sizing:content}
    html:root body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-fields{grid-template-columns:repeat(12,minmax(0,1fr))!important;align-items:start;gap:4px!important}
    #orderFabricPosition .fabric-variant-fields [data-property=supplier]{grid-column:span 3}
    #orderFabricPosition .fabric-variant-fields [data-property=name]{grid-column:span 5}
    #orderFabricPosition .fabric-variant-fields [data-property=width]{grid-column:span 4}
    #orderFabricPosition .fabric-variant-fields [data-property=blend]{grid-column:span 5}
    html:root body #editorView #orderFabricPosition .fabric-variant-fields [data-property=sampleColor]{grid-column:span 7}
    html:root body #editorView #sheet>.detail2:has(#factoryInstructionFields){grid-template-columns:minmax(0,1fr)!important}
    #editorView #factoryInstructionFields{display:grid;gap:12px;margin-top:12px;min-width:0}
    #factoryInstructionFields>section{padding-top:9px;border-top:1px solid #dedcd6;min-width:0}
    #factoryInstructionFields .factory-field-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;min-height:28px}
    #factoryInstructionFields :is(button,input,textarea){font:inherit}
    #factoryInstructionFields button{border:1px solid #dedcd6;background:#fff;color:#383a3b;border-radius:4px;min-height:32px;padding:3px 8px;font-size:13px;cursor:pointer}
    #factoryInstructionFields .factory-ink-tools{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:5px}
    #factoryInstructionFields button[aria-pressed=true]{background:#efeeec;border-color:#888681;font-weight:600}
    #factoryInstructionFields button:disabled{opacity:.35;cursor:default}
    #factoryInstructionFields .factory-rich{position:relative;min-height:92px;border:1px solid #dedcd6;border-radius:4px;background:white;overflow:hidden}
    html:root body #editorView #sheet #factoryInstructionFields .factory-rich :is(pre,textarea){
      box-sizing:border-box;width:100%!important;margin:0!important;border:0!important;padding:8px!important;
      font:400 15px/1.5 inherit;font-family:inherit!important;font-size:15px!important;font-weight:400!important;
      line-height:1.5!important;letter-spacing:normal!important;white-space:pre-wrap!important;overflow-wrap:anywhere;word-break:normal;tab-size:4}
    #factoryInstructionFields pre{min-height:92px;pointer-events:none}
    html:root body #editorView #sheet #factoryInstructionFields textarea#factoryMessage{
      position:absolute;inset:0;height:100%!important;min-height:0!important;max-height:none!important;resize:none;overflow:hidden;
      color:transparent!important;-webkit-text-fill-color:transparent!important;caret-color:#212121;background:transparent!important}
    #factoryInstructionFields #factoryMessage::placeholder{color:#858587;-webkit-text-fill-color:#858587}
    #factoryInstructionFields .factory-rich:focus-within{outline:1px solid #8c8a86}
    #factoryInstructionFields [data-ink=red]{color:#bd2735}
    #factoryInstructionFields [data-ink=blue]{color:#2059aa}
    #factoryInstructionFields [data-ink=plain]{color:#000}
    html:root body #editorView #sheet #factoryInstructionFields #factorySupplies{box-sizing:border-box;width:100%;min-height:70px!important;height:80px!important;border:1px solid #dedcd6;border-radius:4px;padding:8px;font-size:15px;resize:vertical}
    #factoryInstructionFields .factory-usage-row{display:grid;grid-template-columns:minmax(0,1fr) 83px 28px;gap:5px;align-items:center;margin-top:5px}
    #factoryInstructionFields .factory-size-choices{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px}
    #factoryInstructionFields .factory-size-choices button{padding:1px 2px;min-width:0}
    #factoryInstructionFields .factory-usage-row label{display:flex;gap:3px;align-items:center;font-size:12px;white-space:nowrap}
    #factoryInstructionFields .factory-usage-row input{box-sizing:border-box;min-width:0;width:100%;height:32px;padding:3px;border:1px solid #dedcd6;border-radius:4px}
    @media(min-width:900px){#factoryInstructionFields .factory-size-choices{grid-template-columns:repeat(8,minmax(0,1fr))}}
  }
  @media print{
    #factoryMainSheet .fm-notes{min-height:49mm;flex:none;border-top:.6pt solid #777;padding:3mm;print-color-adjust:exact;-webkit-print-color-adjust:exact}
    #factoryMainSheet .fm-notes [data-ink=red]{color:#bd2735!important}
    #factoryMainSheet .fm-notes [data-ink=blue]{color:#2059aa!important}
    #factoryMainSheet .fm-notes [data-ink=plain]{color:#000!important}
  }
`;
  style.textContent+=`
  @media screen {
    /* Keep the underlying workorder and its print layout in their original document order. */
    html[data-app-edition] #editorView {--editor-control-height:32px;--editor-inset:8px;--editor-text:#34383c;--editor-muted:#6c727c;--editor-hint-size:11px;--editor-title-size:13px;--editor-row-gap:8px;--editor-active:#f0f0ef}
    html:root[data-app-edition] body #editorView #sheet>.photos {
      display:grid!important;grid-template-columns:minmax(0,40fr) minmax(0,60fr)!important;
      grid-template-rows:auto auto auto!important;align-items:start;gap:var(--editor-row-gap) 6px!important;
      padding:8px var(--editor-inset)!important;height:auto!important;max-height:none!important}
    html:root[data-app-edition] body #editorView #sheet>.photos>.photos-right,
    html:root[data-app-edition] body #editorView #sheet>.photos #costCell,
    html:root[data-app-edition] body #editorView #sheet #costCell>.size-cost-heading {display:contents!important}
    html:root[data-app-edition] body #editorView #sheet>.photos>.photos-right::before {content:none!important}
    html:root[data-app-edition] body #editorView #sheet>.photos>#ph1 {
      grid-area:1/1/3/2;align-self:stretch;display:flex!important;flex-direction:column;align-items:stretch;
      box-sizing:border-box;min-width:0;width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;
      padding:0 6px 0 0!important;border:0!important;border-right:1px solid var(--workorder-editor-line)!important}
    html:root[data-app-edition] body #editorView #sheet #ph1>.tag {order:0;position:static!important;margin:0 0 4px!important;min-height:24px!important;height:24px!important}
    html:root[data-app-edition] body #editorView #sheet #ph1>:is(img,.ph) {order:1;width:100%!important;height:clamp(136px,36vw,150px)!important;max-height:150px!important;object-fit:contain!important;position:static!important;margin:0!important}
    html:root[data-app-edition] body #editorView #sheet #ph1>.photo-src {order:2;position:static!important;display:flex!important;flex-flow:row nowrap!important;gap:2px!important;width:100%!important;margin:4px 0 0!important;transform:none}
    html:root[data-app-edition] body #editorView #sheet #ph1>.photo-src>button {flex:1 1 auto;width:auto!important;min-width:0!important;max-width:none!important;height:26px!important;min-height:26px!important;padding:0!important;font-size:10px!important;white-space:nowrap}
    html:root[data-app-edition] body #editorView #sheet #costCell>.size-cost-heading>span:first-child {grid-area:1/2/2/-1;justify-self:start;display:flex;align-items:center;min-height:28px!important;height:28px!important}

    html:root[data-app-edition] body #editorView#editorView #sheet #costCell>.cost-fixed {
      grid-area:2/2/3/-1;display:flex!important;flex-direction:column;min-width:0;gap:var(--editor-row-gap)!important;margin:0!important;--aisel-cost-summary-width:calc(100% - 44px)}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-fixed>.total-row {order:-2}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-fixed>#ownerRetailRow {order:-1}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-fixed>:is(.fixed-row,.total-row,#ownerRetailRow) {
      box-sizing:border-box;height:30px!important;min-height:30px!important;padding-block:0!important;margin:0!important;column-gap:0!important;
      grid-template-columns:44px minmax(0,1fr)!important;align-items:center!important}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-fixed>#ownerRetailRow {grid-template-columns:44px minmax(0,1fr)!important;height:auto!important;row-gap:0!important}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-fixed>.fixed-loss-row {height:24px!important;min-height:24px!important}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-fixed :is(#totalView,#targetThreshold,.mobile-retail-unit,.nego-fixed,.cost-pair,.cost-pair input) {
      box-sizing:border-box;height:30px!important;min-height:30px!important;padding-block:0!important;margin-block:0!important}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-fixed :is(#totalView,.mobile-retail-unit) {align-content:center}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-fixed .k,html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-fixed label {white-space:nowrap}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell #costSizeNote {
      grid-area:1/2/2/-1;justify-self:end;align-self:start;box-sizing:border-box;height:28px!important;min-height:28px!important;padding:6px 0!important;line-height:16px!important;min-width:0!important;width:min(124px,calc(100% - 62px))!important;
      max-width:100%!important;margin:0!important;text-align:right!important}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell>.lines-scroll {grid-area:3/1/4/-1;min-width:0;width:100%;margin:0!important}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .size-cost-actions {display:block;margin-top:14px}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .size-cost-actions>.size-cost-add {
      display:block!important;box-sizing:border-box;width:100%!important;max-width:none!important;min-width:0!important;white-space:nowrap!important;height:28px!important;margin:0!important;border:1px solid var(--workorder-editor-line)!important;
      border-radius:3px;background:#f5f5f4!important;color:var(--editor-text)!important;font:600 12px/16px var(--aisel-font);cursor:pointer}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-table .h-nm #addLine,
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-table .size-cost-add-line {
      display:inline-flex!important;align-items:center;justify-content:center;vertical-align:middle;white-space:nowrap;
      width:auto!important;min-width:0!important;height:20px!important;min-height:20px!important;margin:0 0 0 4px!important;padding:0 3px!important;
      background:white!important;color:var(--editor-text)!important;border:1px solid var(--workorder-editor-line)!important;border-radius:3px;font:500 10px/1 var(--aisel-font,sans-serif)!important}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-table .h-nm #addLine::after {content:none!important}
    html:root[data-app-edition] body #editorView #sheet :is(#negotiationOrphans,.size-cost-list) {grid-column:1/-1}
    html:root[data-app-edition] body #editorView #sheet :is(#costCell,.size-cost-card) .cost-col-name {width:28%!important}
    html:root[data-app-edition] body #editorView #sheet :is(#costCell,.size-cost-card) .cost-col-unit {width:auto!important}
    html:root[data-app-edition] body #editorView #sheet :is(#costCell,.size-cost-card) .cost-col-qty {width:11%!important}
    html:root[data-app-edition] body #editorView #sheet :is(#costCell,.size-cost-card) .cost-col-amount {width:16%!important}
    html:root[data-app-edition] body #editorView #sheet :is(#costCell,.size-cost-card) .cost-col-delete {width:23px!important}
    html:root[data-app-edition] body #editorView #sheet #costCell .cost-table .nm {width:100%!important;min-width:0!important}
    html:root[data-app-edition] body #editorView #sheet .detail2>.cell.mat {padding-inline:var(--editor-inset)!important}
    html:root[data-app-edition] body #editorView #sheet .sizespec:has(#sizeSpecRows)>.sec-title,
    html:root[data-app-edition] body #editorView #sheet .detail2>.cell.mat:has(>#materials)>.sec-title,
    html:root[data-app-edition] body #editorView #sheet #costCell>.size-cost-heading>span:first-child,
    html:root[data-app-edition] body #editorView #sheet #ph1>.tag,
    html:root[data-app-edition] body #editorView #sheet #factoryInstructionFields .factory-field-heading strong {
      font-size:var(--editor-title-size)!important;font-weight:600!important;color:var(--editor-text)!important;line-height:1.5!important}
    html:root[data-app-edition] body #editorView #sheet .cell.mat :is(#materialNoteHistory,#materialLegacyRecords) {font-family:inherit!important;font-size:var(--editor-hint-size)!important;line-height:1.5!important}
    html:root[data-app-edition] body #editorView #sheet .cell.mat :is(#materials,#materialNoteDraft,#factorySupplies),
    html:root[data-app-edition] body #editorView #sheet #factoryInstructionFields .factory-rich :is(textarea,pre) {font-family:inherit!important;font-size:calc(var(--editor-hint-size) + 1pt)!important;line-height:1.5!important}
    html:root[data-app-edition] body #editorView #sheet .cell.mat :is(#materials,#materialNoteDraft,#factorySupplies) {color:var(--editor-text)!important}
    html:root[data-app-edition] body #editorView #sheet .cell.mat textarea::placeholder {font-size:var(--editor-hint-size)!important;opacity:1;color:var(--editor-muted)!important;-webkit-text-fill-color:var(--editor-muted)}
    html:root[data-app-edition] body #editorView #sheet #factoryInstructionFields {gap:0!important;margin:6px calc(0px - var(--editor-inset)) 0!important;align-self:stretch;width:auto!important}
    html:root[data-app-edition] body #editorView #sheet #factoryInstructionFields>section {padding:8px var(--editor-inset)!important;border-top:1px solid var(--workorder-editor-line)}
    #factoryInstructionFields .factory-field-heading {min-height:22px;margin-bottom:5px}
    #factoryInstructionFields>.factory-field-heading,#factoryInstructionFields .factory-ink-tools {gap:4px}
    #factoryInstructionFields button[aria-pressed=true] {background:var(--editor-active);border-color:#a5a5a2;color:var(--editor-text)}
    #factoryInstructionFields [data-ink=plain] {color:#000}
    #factoryInstructionFields .factory-ink-tools button[data-ink=red] {color:#b32f3b}
    #factoryInstructionFields .factory-ink-tools button[data-ink=blue] {color:#285b99}
    #factoryInstructionFields .factory-ink-tools button[data-ink=plain] {color:#000}
    #factoryInstructionFields .factory-field-heading:has(.factory-usage-hint) {justify-content:flex-start;gap:6px}
    #factoryInstructionFields .factory-usage-hint {min-width:0;margin-right:auto;padding:1px 4px;border-radius:2px;background:#e5ecdc;color:#435239;font-size:11px;line-height:1.45;word-break:keep-all}
    #factoryInstructionFields .factory-usage-row {display:grid;grid-template-columns:minmax(0,1fr) auto 20px;gap:4px;align-items:center;min-width:0;margin-top:0;padding:5px 0}
    #factoryInstructionFields .factory-usage-row+.factory-usage-row {border-top:1px solid #e9e8e6}
    #factoryInstructionFields .factory-size-choices {min-width:0;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:2px}
    html:root[data-app-edition] body #editorView #sheet #factoryInstructionFields button,
    html:root[data-app-edition] body #editorView #sheet #addMaterialNote {font-size:var(--editor-hint-size)!important;min-height:28px!important}
    #factoryInstructionFields .factory-usage-row label {display:inline-flex;align-items:center;gap:2px;margin:0 0 0 6px;font-size:11px;color:var(--editor-muted)}
    #factoryInstructionFields .factory-usage-row input {width:36px;height:28px;text-align:center;font-size:12px}
    #factoryInstructionFields .factory-usage-row label>span {white-space:nowrap}
    html:root[data-app-edition] body #editorView #sheet #factoryInstructionFields .factory-usage-row>button {width:20px;padding:0}
    #factoryInstructionFields .factory-size-choices button {width:100%;box-sizing:border-box;white-space:nowrap;padding-inline:0}
    #factoryInstructionFields .factory-size-choices button[aria-pressed=true] {box-shadow:none;border:1px solid #a5a5a2;background:var(--editor-active);color:#414345}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #statusBar#statusBar {
      grid-template-columns:repeat(4,minmax(0,1fr))!important;box-sizing:border-box;position:relative;isolation:isolate;width:calc(100% - 2 * var(--editor-inset));margin:5px var(--editor-inset) 0;
      padding:3px!important;gap:0!important;column-gap:0!important;border:1px solid #d1d3d3!important;border-radius:22px!important;background:#f0f0ef!important;touch-action:pan-y;user-select:none}
    #productionOrderFlow #statusBar::before {content:'';position:absolute;pointer-events:none;inset:3px auto 3px 3px;width:calc((100% - 6px)/4);
      border:1px solid #a8adad;box-sizing:border-box;border-radius:18px;background:white;transform:translateX(var(--stage-drag,var(--stage-offset,0%)));transition:transform .14s ease}
    #productionOrderFlow #statusBar:has(>[data-status=order][aria-pressed=true]) {--stage-offset:100%}
    #productionOrderFlow #statusBar:has(>[data-status=sale][aria-pressed=true]) {--stage-offset:200%}
    #productionOrderFlow #statusBar:has(>[data-status=drop][aria-pressed=true]) {--stage-offset:300%}
    #productionOrderFlow #statusBar:not(:has(>button:not([hidden])[aria-pressed=true]))::before {opacity:0}
    #productionOrderFlow #statusBar[data-dragging]::before {transition:none}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #statusBar#statusBar button.status-btn[data-status] {
      position:relative;z-index:1;min-width:0!important;margin:0!important;border:0!important;border-radius:18px!important;
      background:transparent!important;box-shadow:none!important;color:#6c727c!important;font-weight:500!important;touch-action:pan-y}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #statusBar#statusBar button.status-btn[aria-pressed=true] {color:#34383c!important;font-weight:700!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow .order-output-actions {gap:6px!important;padding:5px var(--editor-inset)!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-base {padding:6px var(--editor-inset)!important;gap:var(--editor-row-gap)!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .designer>:is(input,textarea) {grid-row:1!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow :is(#statusBar,.order-output-actions) button,
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition :is(#fabricSupplierField,#fabricNameField,#workorderFabricWidth,#blend,#fabricSampleColor,.fabric-variant-fields input,.fabric-variant-fields textarea,.fabric-part-input) {
      height:var(--editor-control-height)!important;min-height:var(--editor-control-height)!important;max-height:var(--editor-control-height)!important;box-sizing:border-box;padding-block:3px!important;line-height:1.35!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition :is(#fabricSampleColor,.fabric-variant-fields textarea) {overflow-y:auto;resize:none}
    /* All action and fabric rows share the same three tracks and edge inset. */
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow {
      --editor-tracks:repeat(3,minmax(0,1fr));--editor-column-gap:6px;border-bottom:0!important;
    }
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow .order-output-actions,
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .designer:has(#workorderFabricWidth,#fabricSampleColor),
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-fields {
      grid-template-columns:var(--editor-tracks)!important;column-gap:var(--editor-column-gap)!important;
    }
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-fields>[data-property] {grid-column:auto!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow :is(#statusBar,.order-output-actions) button,
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition :is(#fabricSupplierField,#fabricNameField,#workorderFabricWidth,#blend,#fabricSampleColor,.fabric-variant-fields input,.fabric-variant-fields textarea,.fabric-part-input) {
      font-size:var(--editor-hint-size)!important;
    }
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow .order-output-actions button {white-space:normal!important;line-height:1.2!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition input::placeholder,
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition textarea::placeholder {font-size:var(--editor-hint-size)!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .designer:has(#fabricSampleColor) {
      grid-template-columns:minmax(0,3fr) minmax(0,2fr)!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-fields {
      grid-template-columns:repeat(15,minmax(0,1fr))!important;gap:var(--editor-row-gap) var(--editor-column-gap)!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-fields>[data-property] {
      grid-column:span 5!important;box-sizing:border-box;min-width:0;padding:0!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-fields>[data-property=blend] {grid-column:span 9!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-fields>[data-property=sampleColor] {grid-column:span 6!important;padding-right:0}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-fields>[data-property=width] {padding-right:0}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition :is(#fabricSupplierField,#fabricNameField,#workorderFabricWidth,#blend,#fabricSampleColor,.fabric-variant-fields input,.fabric-variant-fields textarea,.fabric-part-input) {
      line-height:16px!important;padding-block:7px!important;box-sizing:border-box}
    html:root[data-app-edition] body #editorView #sheet .cell.mat :is(#materials,#materialNoteDraft) {
      box-sizing:border-box;height:147px!important;min-height:147px!important;overflow-y:auto}
    html:root[data-app-edition] body #editorView #sheet #factoryInstructionFields .factory-usage-row input {
      box-sizing:border-box;height:24px!important;min-height:24px!important;max-height:24px!important;padding-block:0!important;line-height:20px!important;background-color:#f7f6f4!important;border-color:#cec9c2!important}
    html:root[data-app-edition] body #editorView #sheet .sizespec:has(#sizeSpecRows)>.sec-title {
      display:flex!important;justify-content:space-between;align-items:center;gap:6px}
    html:root[data-app-edition] body #editorView #sheet .sizespec :is(.unit-note,#toggleUnitBtn) {display:none!important}
    html:root[data-app-edition] body #editorView #sheet #partHeaderLabel {font-size:0!important}
    html:root[data-app-edition] body #editorView #sheet #partHeaderLabel::after {content:"부위";font:600 11px/16px var(--aisel-font)}

    html:root body #editorView#editorView .editor-mobile-head .editor-mobile-title {column-gap:5px!important;align-items:center}
    html:root body #editorView#editorView .editor-mobile-head .editor-mobile-title:has(>#firstProductName:not([hidden])) {
      grid-template-columns:var(--aisel-identity-label-width,24px) minmax(0,1.65fr) minmax(0,1fr) auto!important;
    }
    html:root body #editorView#editorView .editor-mobile-head .editor-mobile-title #mobileProductName {
      box-sizing:border-box;min-width:0!important;min-height:32px!important;height:auto!important;
      padding:6px 8px!important;font-size:14px!important;font-weight:600!important;line-height:20px!important;
      word-break:keep-all;white-space:normal!important;overflow-wrap:anywhere;text-align:left;
    }
    html:root body #editorView#editorView .editor-mobile-head .editor-mobile-title #pumMyeong.mobile-title-input {
      min-height:32px!important;height:34px!important;min-width:0!important;box-sizing:border-box;padding:4px 6px!important;
      font-size:16px!important;font-weight:500!important;
    }
    html:root body #editorView#editorView .editor-mobile-head #firstProductName:not([hidden]) {
      display:flex;align-items:center;min-width:0;box-sizing:border-box;grid-column:3;grid-row:1;
      padding:0 2px 0 4px;text-align:left;color:#53606a;word-break:keep-all;overflow-wrap:anywhere;
    }
    html:root body #editorView #firstProductName[hidden],html:root body #galleryGrid .gcard-code-row[hidden],
    html:root body #galleryGrid .gcard-designer-name[hidden]{display:none!important}
    html:root body #editorView #firstProductName>span{font-size:12px!important;line-height:17px!important;font-weight:500;white-space:normal}
    html:root body #galleryView #galleryGrid .gcard-info .gcard-code-row:not([hidden]) {
      height:auto!important;min-height:16px;white-space:normal;align-items:baseline;flex-wrap:wrap;overflow:visible!important;
    }
    html:root body #galleryView #galleryGrid .gcard-info .gcard-designer-name {
      min-width:0;font-size:12px!important;line-height:17px!important;font-weight:400!important;color:#66717b;
      word-break:keep-all;overflow-wrap:anywhere;white-space:normal;
    }
    html:root body #editorView#editorView .editor-mobile-head :is(.editor-mobile-title,.editor-mobile-caption)>.editor-identity-label {box-sizing:border-box;width:24px;min-width:24px;flex:0 0 24px}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition :is(#workorderFabricWidth,#blend,#fabricSampleColor,[data-property=width] input,[data-property=blend] input,[data-property=sampleColor] textarea) {font-size:12px!important;color:#555a5d!important;-webkit-text-fill-color:#555a5d!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition :is(#workorderFabricWidth,#blend,#fabricSampleColor,[data-property=width] input,[data-property=blend] input,[data-property=sampleColor] textarea)::placeholder {font-size:12px!important;color:#787e84!important;-webkit-text-fill-color:#787e84!important;opacity:1}
    html:root[data-app-edition] body #editorView #sheet .sizespec:has(#sizeSpecRows)>.sec-title {justify-content:flex-start!important;gap:16px!important;width:100%;min-height:40px}
    #measureUnitSwitch {box-sizing:border-box;position:relative;isolation:isolate;display:inline-grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch;
      width:132px;min-height:36px;flex:none;gap:6px;padding:3px;border:1px solid #d1d3d3;border-radius:20px;background:#f0f0ef;touch-action:pan-y;user-select:none}
    #measureUnitSwitch::before {content:'';position:absolute;z-index:-1;top:3px;bottom:3px;left:3px;width:calc(50% - 6px);box-sizing:border-box;
      border:1px solid #a8adad;border-radius:16px;background:#fff;transform:translateX(var(--unit-drag,var(--unit-rest,0px)));transition:transform .14s ease;pointer-events:none}
    #measureUnitSwitch[data-unit=inch] {--unit-rest:calc(100% + 6px)}
    #measureUnitSwitch[data-dragging]::before {transition:none}
    html:root[data-app-edition] body #editorView #sheet #measureUnitSwitch button {
      display:grid;place-items:center;min-width:0;min-height:28px;margin:0;padding:0;border:0;border-radius:16px;
      background:transparent;color:#6c727c;font:500 12px/16px var(--aisel-font);cursor:pointer;touch-action:pan-y}
    html:root[data-app-edition] body #editorView #sheet #measureUnitSwitch button[aria-pressed=true] {color:#34383c;font-weight:700}
    #measureUnitSwitch button:focus-visible {outline:2px solid #767a78;outline-offset:-2px}

    html:root[data-app-edition] body #editorView#editorView #sheet .sizespec .ss-addrow {
      display:flex!important;justify-content:flex-end;align-items:center;border:0!important;padding:0 4px 0 0!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-list {width:100%;min-width:0;padding:0!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-card {padding:8px 0 4px!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-card>.size-cost-heading {
      min-height:28px;justify-content:space-between;gap:8px;margin:0 0 var(--editor-row-gap)}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-heading>strong {font:600 var(--editor-title-size)/1.5 var(--aisel-font);color:var(--editor-text)}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-card .size-cost-note {
      flex:0 1 160px;width:160px;max-width:60%;padding:5px 6px;text-align:right}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-summary {
      display:grid;gap:var(--editor-row-gap);width:100%;min-width:0;margin:0 0 var(--editor-row-gap)}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-summary>:is(.size-cost-fixed,.size-cost-sum) {
      display:grid;grid-template-columns:44px minmax(0,1fr);align-items:center;box-sizing:border-box;height:30px;
      padding:0;margin:0;gap:0;border:0;font:600 12px/16px var(--aisel-font);color:var(--editor-text)}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-summary>.size-cost-fixed:last-child {height:24px}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-summary :is(.size-cost-total,.size-cost-fixed>span:last-child) {
      text-align:right;font:400 var(--aisel-cost-value-font,14px)/20px var(--aisel-font);padding-inline:6px}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-summary .size-cost-total {
      display:grid;align-items:center;box-sizing:border-box;height:30px;border:1px solid var(--workorder-editor-line);border-radius:3px}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-summary .size-cost-fixed>div {width:100%;min-width:0}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-summary :is(.cost-pair,.cost-pair input) {
      box-sizing:border-box;height:30px!important;min-height:30px!important;margin:0!important;padding-block:0!important;text-align:center}
    html:root[data-app-edition] body #editorView#editorView #sheet :is(#costCell,.size-cost-card) :is(.cost-table,.size-cost-table) {
      width:100%!important;margin:0!important;table-layout:fixed;border-collapse:collapse!important;border-spacing:0}
    html:root[data-app-edition] body #editorView#editorView #sheet :is(#costCell,.size-cost-card) :is(.cost-table,.size-cost-table) :is(th,td) {
      box-sizing:border-box;width:auto!important;padding:0!important;vertical-align:middle;text-align:center;border:1px solid var(--workorder-editor-line)!important}
    html:root[data-app-edition] body #editorView#editorView #sheet :is(#costCell,.size-cost-card) :is(.cost-table,.size-cost-table) th {
      height:26px!important;background:#fff;font:600 12px/16px var(--aisel-font)!important}
    html:root[data-app-edition] body #editorView#editorView #sheet :is(#costCell,.size-cost-card) :is(.cost-table,.size-cost-table) tbody td {height:40px}
    html:root[data-app-edition] body #editorView#editorView #sheet :is(#costCell,.size-cost-card) :is(.cost-table,.size-cost-table) input {
      box-sizing:border-box;width:100%;min-width:0;height:36px!important;min-height:36px!important;padding:0 2px!important;
      text-align:center;font:400 var(--aisel-cost-value-font,14px)/24px var(--aisel-font)!important}
    html:root[data-app-edition] body #editorView#editorView #sheet :is(#costCell,.size-cost-card) :is(.nm,.size-cost-name) {
      display:block;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}
    html:root[data-app-edition] body #editorView#editorView #sheet :is(#costCell,.size-cost-card) td:first-child:focus-within {
      outline:1px solid #81878b;outline-offset:-1px}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-table :is(.cost-pair,.size-cost-amount) {
      font:400 var(--aisel-cost-value-font,14px)/24px var(--aisel-font);text-align:center}
    html:root[data-app-edition] body #editorView#editorView #sheet :is(#costCell,.size-cost-card) :is(.cost-table,.size-cost-table) .cost-pair {
      box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr) 6px minmax(0,1fr)!important;align-items:center;
      height:40px!important;min-height:40px!important;padding:2px 0!important;gap:1px!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-card {--aisel-cost-value-font:13px}
    @media(max-width:359px){html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-card {--aisel-cost-value-font:12px}}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-summary .cost-pair {
      display:grid;grid-template-columns:minmax(0,1fr) 7px minmax(0,1fr);align-items:center;gap:4px;padding-inline:0}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-summary .cost-pair input {font-size:var(--aisel-cost-value-font)!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-table .cost-pair input::placeholder {font-size:11px}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-table .size-cost-qty::placeholder {font-size:9px}
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-footer {
      display:flex;justify-content:flex-end;margin-top:4px}
    html:root[data-app-edition] body #editorView#editorView #sheet #costCell .cost-fixed :is(.k,#ownerRetailRow>:first-child),
    html:root[data-app-edition] body #editorView#editorView #sheet .size-cost-summary>div>span:first-child {
      font:600 12px/16px var(--aisel-font)!important;color:var(--editor-text)!important}
    html:root[data-app-edition] body #editorView#editorView #sheet :is(#factoryUsageRows .factory-usage-row>button,#costLines .del,.size-cost-table .size-cost-delete) {
      display:inline-flex!important;align-items:center;justify-content:center;box-sizing:border-box;
      min-width:0!important;height:28px!important;min-height:28px!important;padding:0!important;margin:0!important;
      border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;
      color:#727880!important;font:400 20px/1 var(--aisel-font)!important;cursor:pointer}
    @media screen {
html:root[data-app-edition] body #editorView#editorView #refPanel #refLinksList .ref-link-row.is-editing input[type=text],
html:root[data-app-edition] body #editorView#editorView #productColors #addColorRow #newColorInput {
  box-sizing:border-box;width:100%;min-width:0;height:32px!important;min-height:32px!important;max-height:32px!important;
  padding:4px 8px!important;border:1px solid #d9d9d9!important;border-radius:4px!important;
  background:#f7f7f6!important;color:#34383c!important;font:400 13px/20px var(--aisel-font,system-ui,sans-serif)!important;
}
html:root[data-app-edition] body #editorView#editorView :is(#refPanel #refLinksList .ref-link-row.is-editing input[type=text],#productColors #addColorRow #newColorInput):focus {
  background:#fff!important;border-color:#8a96a5!important;outline:2px solid #8a96a5!important;outline-offset:2px!important;
}
html:root[data-app-edition] body #editorView#editorView #productColors #addColorRow #newColorConfirm {
  height:32px!important;min-height:32px!important;padding:3px 10px!important;border:1px solid #dedcd6!important;border-radius:4px!important;
  color:#383a3b!important;background:#fff!important;font:500 12px/16px var(--aisel-font,system-ui,sans-serif)!important;
}
html:root body #editorView#editorView :is(#mobileProductCode,#codeView).code-pending {
  color:#87485f!important;background:#f6ecef;border-radius:4px;
}
@media(max-width:400px) {
  html:root[data-app-edition] body #editorView#editorView .editor-mobile-head .editor-mobile-caption {flex-wrap:wrap!important}
}
html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #statusBar#statusBar:has(>#meetingPlanButton:not([hidden])) {
  grid-template-columns:repeat(5,minmax(0,1fr))!important;
}
#productionOrderFlow #statusBar:has(>#meetingPlanButton:not([hidden]))::before {width:calc((100% - 6px)/5)}
html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #statusBar#statusBar #meetingPlanButton {
  position:relative;min-width:0;z-index:1;cursor:pointer;border:0!important;border-left:1px solid #d2d5d6!important;
  background:transparent!important;color:#55595d!important;border-radius:0 16px 16px 0;font:500 11px/16px var(--aisel-font,system-ui,sans-serif)!important;
}
html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #statusBar#statusBar #meetingPlanButton[aria-pressed=true] {
  background:#e3e6e8!important;color:#34383c!important;font-weight:700!important;
}
#meetingPlanButton[hidden],.agenda-entry[hidden]{display:none!important}
.agenda-entry,.agenda-panel button{font:500 12px/1.4 var(--aisel-font,system-ui,sans-serif);color:#34383c;background:#fff;border:1px solid #dedede;border-radius:4px;padding:4px 9px;min-height:28px;cursor:pointer}
#galleryAgenda{display:block;margin:4px 0 6px auto}
.agenda-panel{box-sizing:border-box;width:min(94vw,420px);max-height:80dvh;overflow:auto;padding:16px;border:1px solid #dedede;border-radius:8px;color:#34383c;background:#fff}
.agenda-panel::backdrop{background:#34383c36}.agenda-panel header{display:flex;align-items:center;justify-content:space-between;gap:8px}
.agenda-panel h2{margin:0;font:600 16px/1.4 var(--aisel-font,system-ui,sans-serif)}
.agenda-panel ul{list-style:none;padding:0;margin:10px 0 0}.agenda-panel li+li{border-top:1px solid #e4e4e4}
.agenda-panel li button{display:block;width:100%;padding:9px 4px;border:0;text-align:left}.agenda-panel li small{display:block;color:#686d72}

    html:root[data-app-edition] body #editorView#editorView #sheet .cell.mat #addMaterialNote{background:#fff!important;border-color:#dedcd6!important;color:#383a3b!important}
    }
    html:root[data-app-edition] body #editorView#editorView #sheet :is(#addFactoryUsage,#addMaterialNote,#addSizeSpecRow),
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-add {
      display:inline-flex!important;align-items:center;justify-content:center;box-sizing:border-box;
      flex:0 0 auto!important;width:72px!important;min-width:72px!important;height:30px!important;min-height:30px!important;
      margin:0!important;padding:3px 8px!important;white-space:nowrap;border:1px solid #dedcd6!important;border-radius:4px!important;
      background:#fff!important;color:#383a3b!important;font:400 11px/16px var(--aisel-font)!important;cursor:pointer}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-list:not(:empty) {
      display:grid;gap:var(--editor-row-gap);min-width:0;width:100%;margin:0}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-row {
      display:grid;gap:var(--editor-row-gap);min-width:0;margin:0;padding:var(--editor-row-gap) 0 0;border:0;border-top:1px solid var(--workorder-editor-line)}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-row>.fabric-variant-color {
      display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:0}


    html:root body #editorView#editorView .editor-mobile-head #mobileProductCode {flex:0 1 auto!important;width:auto!important;min-width:0!important}
    html:root body #editorView#editorView .editor-mobile-head #catalogHeaderStatus {margin-inline-start:auto!important;flex:none}
    html:root[data-app-edition] body #editorView#editorView #sheet .manual-modified-date-row {column-gap:4px!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .manual-modified-date-row>.mod-label {
      width:auto!important;flex:0 0 auto!important;margin:0!important;color:#34383c!important;font-weight:700!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .manual-modified-date-row>.header-date-control {padding-inline-start:0!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition :is(#fabricSupplierField,#fabricNameField,#workorderFabricWidth,#blend,#fabricSampleColor,.fabric-variant-fields input,.fabric-variant-fields textarea,.fabric-part-input) {
      height:28px!important;min-height:28px!important;max-height:28px!important;padding-block:5px!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .sizespec:has(#sizeSpecRows) {grid-template-rows:auto auto;row-gap:4px!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .sizespec:has(#sizeSpecRows)>.sec-title {grid-row:1;margin-bottom:0!important;min-height:36px}
    html:root[data-app-edition] body #editorView#editorView #sheet .sizespec>.ss-addrow {display:none!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .sizespec>.ss-table-wrap {grid-row:2!important;margin:0!important;max-width:100%;overflow-x:auto}
    html:root[data-app-edition] body #editorView#editorView #sheet .sizespec th.part-h {width:78px!important;min-width:0!important;white-space:nowrap;padding-inline:1px!important}
    html:root[data-app-edition] body #editorView#editorView #sheet #sizeSpecHead #addSizeSpecRow {
      width:auto!important;min-width:0!important;height:20px!important;min-height:20px!important;vertical-align:middle;
      margin:0 0 0 3px!important;padding:0 2px!important;gap:1px;line-height:1!important;font-size:10px!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .sizespec:has(.colhead:nth-of-type(n+4)) th.part-h {width:48px!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .sizespec:has(.colhead:nth-of-type(n+4)) #addSizeSpecRow span {display:none}
    html:root[data-app-edition] body #editorView#editorView #sheet .sizespec th.colhead .ss-col-del {box-sizing:border-box;width:22px!important;min-width:22px!important;max-width:22px!important;height:28px!important;min-height:28px!important;margin:0!important;padding:0!important;font-size:16px!important;line-height:1}
    html:root[data-app-edition] body #editorView#editorView #sheet .sizespec th.colhead .ss-colname {padding-inline:1px 22px!important}
    html:root[data-app-edition] body #editorView#editorView #sheet .sizespec:has(.colhead:nth-of-type(7)) .ss-table-wrap table {min-width:max(354px,var(--size-table-min))!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderSizePanel:not([hidden]) {box-sizing:border-box;min-width:0;max-width:100%;gap:6px;padding:6px 8px!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderSizeOptions:not([hidden]) {grid-template-columns:repeat(4,minmax(0,1fr));margin:0}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderQuantityEditor {min-width:0;max-width:100%}
    #productionOrderFlow #customOrderSizeField:not([hidden]) {display:flex;align-items:center;gap:5px;font-size:12px;margin-bottom:6px}
    #productionOrderFlow #customOrderSizes {flex:1;min-width:0;padding:4px 6px;font-size:13px}
    #productionOrderFlow #orderQuantityRows {display:block;min-width:0;max-width:100%;overflow-x:auto;border:1px solid #dedcd6;border-radius:3px}
    #productionOrderFlow #orderQuantityRows:empty {border:0}
    #orderQuantityRows .order-quantity-table {width:100%;min-width:100%;border-spacing:0;table-layout:auto;font-size:12px}
    #orderQuantityRows .order-quantity-table :is(th,td) {min-width:48px;padding:3px;border:0;border-right:1px solid #e1dfda;border-bottom:1px solid #e1dfda;text-align:center}
    #orderQuantityRows .order-quantity-table tr>:last-child {border-right:0}
    #orderQuantityRows .order-quantity-table tbody tr:last-child>* {border-bottom:0}
    #orderQuantityRows .order-quantity-table th {background:#f7f7f5;white-space:nowrap;font-weight:600}
    #orderQuantityRows .order-quantity-table tr>th:first-child {position:sticky;left:0;z-index:1;min-width:54px;max-width:7em;white-space:normal;overflow-wrap:anywhere}
    #orderQuantityRows .order-quantity-table td input {box-sizing:border-box;width:100%;min-width:40px;height:30px;border:1px solid #d9d7d2;border-radius:3px;background:#fff;text-align:center;font:inherit;appearance:textfield}
    #orderQuantityRows .order-quantity-table input::-webkit-inner-spin-button {appearance:none}
    html:root[data-app-edition] body #editorView#editorView[data-receipt-only] #productionOrderFlow :is(#orderSizeOptions,#orderQuantityEditor,#orderSubmitBar,#orderColorEntry){display:none!important}
    html:root[data-app-edition] body #editorView#editorView[data-quantity-open] #productionOrderFlow #orderSizePanel:not([hidden]){display:grid!important}
    #productionOrderFlow .order-history{display:grid;gap:3px}
    #productionOrderFlow .order-history strong{font-size:13px}
    #productionOrderFlow .order-history-tools,#productionOrderFlow .order-amend-actions{display:flex;align-items:center;gap:5px}
    #productionOrderFlow .order-history-tools strong,#productionOrderFlow .order-amend-actions>button:first-child{margin-right:auto}
    #productionOrderFlow .order-history a,#productionOrderFlow .order-history button{font:inherit;font-size:12px;color:inherit;background:white;border:1px solid #ddd;border-radius:4px;padding:3px 7px;text-decoration:none;cursor:pointer}
    #productionOrderFlow .order-history [hidden]{display:none!important}
    #productionOrderFlow .order-amend-form{display:grid;gap:5px;padding-block:4px}
    #productionOrderFlow .order-amend-form table{width:100%;table-layout:fixed;border-collapse:collapse}
    #productionOrderFlow .order-amend-form :is(th,td){padding:2px;text-align:center;font-size:12px}
    #productionOrderFlow .order-amend-form :is(th,td):last-child{width:30px}
    #productionOrderFlow .order-amend-form input{width:100%;min-width:0;padding:4px;border:1px solid #d9d7d2;border-radius:3px;background:#fbfaf8;color:#242424;font:inherit}
    #productionOrderFlow .order-amend-form [role=status]{font-size:12px}
    html:root[data-app-edition] body #editorView#editorView[data-amending-order] #productionOrderFlow :is(#orderSizeOptions,#orderQuantityEditor,#orderSizeMessage,#orderSubmitBar,#orderColorEntry){display:none!important}
    #productionOrderFlow .order-history .order-output-lines{white-space:pre-line;font-size:13px;line-height:1.5}
    #productionOrderFlow .order-history .order-output-lines:empty{display:none}

    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-part-fields {
      display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 28px;align-items:center;
      gap:var(--editor-column-gap);width:100%;min-width:0}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-part-label {
      display:flex;align-items:center;gap:4px;min-width:0;margin:0;padding:0;
      color:#555a5d;font:400 var(--editor-hint-size)/16px var(--aisel-font)}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-part-label span {flex:none}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-part-label :is(#fabricSampleColor, input.fabric-part-input) {
      flex:1;min-width:0!important;max-width:100%;margin:0!important;grid-column:auto!important;
      text-align:left;letter-spacing:0;font-size:var(--editor-hint-size)!important;color:#555a5d!important;-webkit-text-fill-color:#555a5d!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-part-label :is(#fabricSampleColor, input.fabric-part-input)::placeholder {
      font-size:var(--editor-hint-size)!important;color:#787e84!important;-webkit-text-fill-color:#787e84!important;opacity:1}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-part-fields .fabric-variant-remove {
      box-sizing:border-box;width:28px!important;min-width:28px!important;height:28px!important;min-height:28px!important;padding:0!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .designer:has(>#blend) {grid-template-columns:minmax(0,1fr)!important}
    html:root[data-app-edition] body #editorView#editorView #productionOrderFlow #orderFabricPosition .fabric-variant-fields>[data-property=blend] {grid-column:1/-1!important}
    @media(prefers-reduced-motion:reduce){#measureUnitSwitch::before,#productionOrderFlow #statusBar::before{transition:none}}

  }
`;
  d.head.append(style);
  const fabric=byId('fabricSupplierField').closest('.cell'),home=d.createComment('A4 fabric position'),slot=make('div');
  slot.id='orderFabricPosition';slot.className='noprint';fabric.before(home);
  const mobileSummary=byId('mobileMeetingSummary');
  flowBox.append(slot);
  const fabricTools=make('div');fabricTools.className='fabric-actions-bottom noprint';fabric.append(fabricTools);
  const fabricActions=[...fabric.querySelectorAll(':scope > .fabric-variant-color > button')].map(button=>{
    const marker=d.createComment('fabric action position');button.before(marker);return {button,marker};
  });
  const color=byId('productColors'),topline=make('div');topline.className='fabric-topline noprint';
  fabric.prepend(topline);if(color)topline.append(color);topline.append(fabricTools);
  const selected=byId('selectedColors');
  if(selected)topline.prepend(selected);
  for(const {button} of fabricActions){
    if(button.classList.contains('fabric-variant-add')){button.textContent='＋ 원단 추가';button.setAttribute('aria-label','원단 추가');}
    else {button.title='원단 삭제';button.setAttribute('aria-label','원단 삭제');}
  }
  const narrow=(root.workOrderLayoutMedia_||root.matchMedia.bind(root))('(max-width:600px)');
  function placeFabric(printing=false){
    const mobile=!printing && !root.matchMedia('print').matches;
    // Keep the physical form fields and dropdowns; the print path restores the exact original cell.
    if(mobile && fabric.parentNode!==slot)slot.append(fabric);
    else if(!mobile && fabric.previousSibling!==home)home.after(fabric);
    for(const {button,marker} of fabricActions){if(mobile){if(button.parentNode!==fabricTools)fabricTools.append(button);}else if(button.previousSibling!==marker)marker.after(button);}
    if(mobile&&color&&color.parentNode!==topline)topline.prepend(color);
    slot.hidden=!mobile;
  }
  placeFabric();narrow.addEventListener('change',()=>placeFabric());
  function compactRows(order){
    const grouped=new Map();
    for(const row of Array.isArray(order?.items)?order.items:[]){
      if(!row || !(Number(row.qty)>0))continue;
      if(!grouped.has(row.color))grouped.set(row.color,[]);
      grouped.get(row.color).push(row);
    }
    return Array.from(grouped,([color,items])=>{
      const first=items[0],last=items[items.length-1];
      const complete=Array.isArray(order.sizes)&&order.sizes.length===items.length&&items.every((item,i)=>item.size===order.sizes[i]);
      const sizes=items.length===1?first.size:first.size+'~'+last.size;
      return color+' · '+(complete&&items.every(item=>item.qty===first.qty)?sizes+' 각 '+first.qty+'장':items.map(item=>item.size+' '+item.qty+'장').join(' / '));
    });
  }
  let shownCode=null,requestedCode=null,reorder=null;
  function latest(record){return root.AiselOrderHistory.effective(record?.reorders?.['r'+record.reorderSequence]||record?.initialOrder);}
  function closeQuantity(){
    historyEditor.close();
    delete editor.dataset.quantityOpen;delete editor.dataset.receiptOnly;reorder=null;
    stage.setAttribute('aria-expanded','false');
    byId('orderSizePanel').hidden=true;
  }
  function toggleQuantity(){
    if(editor.hasAttribute('data-quantity-open')){closeQuantity();return false;}
    openQuantity();return editor.hasAttribute('data-quantity-open');
  }
  function openQuantity(){
    const {code,record}=adapter.state();if(!code||!record||!adapter.ready())return;
    if(shownCode!==code){closeQuantity();shownCode=code;}
    const order=latest(record);
    editor.toggleAttribute('data-receipt-only',!!order&&order.transport!=='confirmed');
    if(!editor.hasAttribute('data-quantity-open')){
      const prior=!!order||record.orderCompleted||['pdp','sale'].includes(record.status)||(record.cafe24Done&&!record.catalogRequestAt);
      reorder=prior&&!editor.hasAttribute('data-receipt-only')?{code,sequence:Number(record.reorderSequence||0)}:null;
      if(reorder)adapter.resetQuantity(reorder.sequence);
    }
    editor.setAttribute('data-quantity-open','');
    stage.setAttribute('aria-expanded','true');
    noticeArea.hidden=true;badge.setAttribute('aria-expanded','false');
    adapter.openQuantities(editor.hasAttribute('data-receipt-only')?order:null);paint();
  }

  // Printing reads a snapshot. Collapsing a row never removes an editable field.
  const sizeBody=byId('sizeSpecRows'),sizeHead=byId('sizeSpecHead');
  const unitLabel=byId('unitLabel'),unitSwitch=make('div');
  unitSwitch.id='measureUnitSwitch';unitSwitch.className='noprint';
  unitSwitch.setAttribute('role','group');unitSwitch.setAttribute('aria-label','실측 단위');
  function selectMeasureUnit(unit){
    if(unitLabel.textContent.toLowerCase()!==unit)byId('toggleUnitBtn').click();
  }
  for(const [unit,label] of [['cm','센티미터'],['inch','인치']]){
    const button=make('button',unit);button.type='button';button.dataset.unit=unit;button.title=label+' ('+unit+')';
    button.addEventListener('click',()=>selectMeasureUnit(unit));
    unitSwitch.append(button);
  }
  const addPart=byId('addSizeSpecRow'),partText=make('span','부위 추가');
  addPart.replaceChildren(d.createTextNode('＋'),partText);
  addPart.title='부위 추가';addPart.setAttribute('aria-label','부위 추가');
  byId('partHeaderLabel').after(addPart);
  function syncMeasureUnit(){
    const selected=unitLabel.textContent.toLowerCase()==='inch'?'inch':'cm';
    unitSwitch.dataset.unit=selected;
    for(const button of unitSwitch.children)button.setAttribute('aria-pressed',String(button.dataset.unit===selected));
  }
  let gesture=null,suppressClick=false;
  unitSwitch.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;
    const [cm,inch]=unitSwitch.children;
    const distance=inch.offsetLeft-cm.offsetLeft;
    gesture={id:event.pointerId,x:event.clientX,start:unitSwitch.dataset.unit==='inch'?distance:0,distance};
    suppressClick=false;
    event.target.setPointerCapture(event.pointerId);
  });
  unitSwitch.addEventListener('pointermove',event=>{
    if(!gesture||event.pointerId!==gesture.id)return;
    const dx=event.clientX-gesture.x;
    if(Math.abs(dx)<5&&!unitSwitch.hasAttribute('data-dragging'))return;
    unitSwitch.setAttribute('data-dragging','');
    unitSwitch.style.setProperty('--unit-drag',Math.max(0,Math.min(gesture.distance,gesture.start+dx))+'px');
  });
  function endUnitDrag(event){
    if(!gesture||event.pointerId!==gesture.id)return;
    const drag=gesture;gesture=null;
    if(event.type==='pointerup'&&Math.abs(event.clientX-drag.x)>=5){
      suppressClick=true;
      selectMeasureUnit(drag.start+event.clientX-drag.x>=drag.distance/2?'inch':'cm');
    }
    unitSwitch.removeAttribute('data-dragging');
    unitSwitch.style.removeProperty('--unit-drag');
  }
  unitSwitch.addEventListener('pointerup',endUnitDrag);
  unitSwitch.addEventListener('pointercancel',endUnitDrag);
  unitSwitch.addEventListener('lostpointercapture',endUnitDrag);
  unitSwitch.addEventListener('click',event=>{
    if(suppressClick&&event.detail){event.stopImmediatePropagation();suppressClick=false;}
  },true);
  unitSwitch.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    const unit=event.key==='ArrowLeft'?'cm':'inch';
    selectMeasureUnit(unit);unitSwitch.querySelector('[data-unit="'+unit+'"]').focus();
  });
  sizeBody.closest('.sizespec').querySelector('.sec-title').append(unitSwitch);
  new MutationObserver(syncMeasureUnit).observe(unitLabel,{childList:true,subtree:true,characterData:true});
  syncMeasureUnit();
  function measurements(){
    const columns=[...sizeHead.querySelectorAll('.ss-colname')].map(input=>input.value.trim());
    const rows=[...sizeBody.rows].map(tr=>({
      tr,part:tr.querySelector('.ss-part')?.value.trim()||'',
      values:[...tr.querySelectorAll('.ss-val')].map(input=>input.value.trim())
    }));
    sizeBody.closest('.sizespec')?.toggleAttribute('data-many-sizes',columns.length>=5);
    const hasMeasurement=value=>!!value && !/^[-–—−]+$/.test(value);
    const used=columns.map((_,index)=>rows.some(row=>hasMeasurement(row.values[index])));
    for(const row of rows){
      row.tr.toggleAttribute('data-empty-spec',!row.values.some(hasMeasurement));
      used.forEach((value,i)=>row.tr.cells[i+1]?.toggleAttribute('data-empty-spec',!value));
    }
    [...sizeHead.querySelectorAll('.colhead')].forEach((th,i)=>th.toggleAttribute('data-empty-spec',!used[i]));
    sizeBody.closest('.sizespec')?.toggleAttribute('data-no-measurements',!used.some(Boolean));
    return {columns,rows};
  }
  for(const [id,selector] of [['addSizeSpecRow','#sizeSpecRows tr:last-child .ss-part'],['addSizeSpecCol','#sizeSpecHead .colhead:last-of-type input']]){
    byId(id)?.addEventListener('click',()=>{
      editor.removeAttribute('data-spec-folded');
      const target=id==='addSizeSpecCol'?[...sizeHead.querySelectorAll('.ss-colname')].pop():d.querySelector(selector);
      target?.focus();
    });
  }
  const caption=editor.querySelector('.editor-mobile-caption'),identity=editor.querySelector('.editor-mobile-head');
  const badge=make('button'),noticeArea=make('div');
  badge.id='catalogHeaderStatus';badge.type='button';badge.hidden=true;
  noticeArea.id='catalogHeaderDetails';noticeArea.hidden=true;
  badge.setAttribute('aria-controls',noticeArea.id);badge.setAttribute('aria-expanded','false');
  caption?.append(badge);identity?.append(noticeArea);
  function updateNotice(){
    const node=byId('cafe24RegistrationNotice');
    const {record,code}=adapter.state();
    const owner=root.AiselUnifiedAdapter?.isOwner?.()??root.AiselAccess?.isOwner;
    const control=byId('cafe24RegisterBtn');
    const linked=!!record?.cafe24Done || !!(control?.dataset.code===code && Number(control.dataset.productNo)>0);
    badge.hidden=!code || (!node && !linked && !owner);
    if(node?.dataset.code && node.dataset.code!==code){noticeArea.hidden=true;badge.setAttribute('aria-expanded','false');}
    const message=node?.firstChild?.textContent||'';
    badge.textContent=linked?'카페24 등록 완료':/등록 중/.test(message)?'카페24 등록 중':'카페24 등록';
    badge.title=message||badge.textContent;
    if(!node){noticeArea.hidden=true;badge.setAttribute('aria-expanded','false');}
  }
  function positionNotice(node){
    if(!caption)return;
    if(node.parentNode!==noticeArea)noticeArea.append(node);
    const expand=node.dataset.manual==='true' && node.dataset.ok!=='true';
    noticeArea.hidden=!expand;badge.setAttribute('aria-expanded',String(expand));
    updateNotice();
  }
  badge.onclick=()=>{
    const node=byId('cafe24RegistrationNotice');
    if(!node || node.dataset.code!==adapter.state().code || adapter.state().record?.cafe24Done){
      byId('cafe24RegisterBtn')?.click();return;
    }
    if(node.dataset.ok!=='true' && !node.querySelector('button')){
      byId('cafe24RegisterBtn')?.click();return;
    }
    if(node.querySelector('button')?.textContent==='등록 확인'){node.querySelector('button').click();return;}
    noticeArea.hidden=!noticeArea.hidden;badge.setAttribute('aria-expanded',String(!noticeArea.hidden));
  };
  function pinReferences(){
    const refPanel=byId('refPanel');
    if(identity&&refPanel&&refPanel.parentNode!==identity)identity.append(refPanel);
    if(typeof root.updateRefLinkMode_==='function')root.updateRefLinkMode_();
  }
  // Factory stationery follows the supplied main instruction sheet. The drawing is optional; the swatch space stays available for fabric.
  const factoryPage=make('article');factoryPage.id='factoryMainSheet';byId('sheet').append(factoryPage);
  const val=id=>String((id==='blend'?root.workorderOutputBlend_?.():undefined)??byId(id)?.value??'').trim();
  function factoryPrintCss(selector){return `
    ${selector} *{box-sizing:border-box;letter-spacing:normal}
    ${selector} h1{font-size:21pt!important;text-align:center;margin:0 0 1.5mm;padding:0;text-decoration:underline;text-underline-offset:2mm;color:#000}
    ${selector} .fm-date{font-weight:700;margin:2.3mm 0 1mm}
    ${selector} .fm-grid{display:grid;grid-template-columns:minmax(0,70fr) minmax(0,30fr);border:1.2pt solid #111;min-height:247mm}
    ${selector} .fm-grid.wide{grid-template-columns:minmax(0,55fr) minmax(0,45fr)}
    ${selector} .fm-left,${selector} .fm-right{display:flex;flex-direction:column;min-width:0}
    ${selector} .fm-right{border-left:1pt solid #222}
    ${selector} table{width:100%;border-collapse:collapse;table-layout:fixed;font:inherit}
    ${selector} th,${selector} td{overflow-wrap:anywhere;white-space:pre-wrap;line-height:1.18;padding:1.2mm;border:0;border-right:.6pt solid #333;border-bottom:.6pt solid #333;font-size:10.5pt}
    ${selector} tr>:last-child{border-right:0}
    ${selector} .fm-meta{min-height:17mm}${selector} .fm-meta th{width:16%;font-size:10pt;white-space:nowrap}
    ${selector} .fm-left .fm-space{position:relative;flex:1;min-height:72mm}
    ${selector} .fm-space img{display:block;position:absolute;inset:0;margin:auto;width:calc(100% - 4mm);height:calc(100% - 4mm);object-fit:contain}
    ${selector} .fm-notes{white-space:pre-wrap;overflow-wrap:anywhere;padding:2mm 3mm 4mm;font-weight:600;font-size:12pt;line-height:1.36}
    ${selector} .fm-materials{border-top:.8pt solid #222}${selector} .fm-materials th{width:18%;font-size:13pt}
    ${selector} .fm-materials td{height:22mm;font-size:11pt}
    ${selector} .fm-materials tr:last-child td,${selector} .fm-materials tr:last-child th{border-bottom:0;height:28mm}
    ${selector} .fm-measures td,${selector} .fm-measures th{height:var(--fm-measure-row,9.8mm);padding:1mm .5mm;text-align:center;font-size:11.5pt}
    ${selector} .fm-measures tr>:first-child{width:30%;font-size:10pt;font-weight:600}
    ${selector} .fm-measures thead th{font-size:9pt}
    ${selector} .fm-grid.wide .fm-measures th{font-size:9pt}
    ${selector} .fm-grid.wide .fm-measures tr>:first-child{width:22%}
    ${selector} .fm-measures .fm-labor>*{height:8.5mm;font-size:10pt}
    ${selector} .fm-measures .fm-labor td{font-variant-numeric:tabular-nums}
    ${selector} .fm-swatch-title{text-align:center;font-weight:700;font-size:15pt;border-bottom:.8pt solid #222;padding:.8mm}
    ${selector} .fm-swatches{flex:1;min-height:68mm;padding:2mm;display:flex;flex-direction:column;justify-content:space-around;gap:1mm;text-align:center;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13pt;font-weight:600}
  `;}
  function factoryTable(cls){const node=make('table');node.className=cls;return node;}
  function factoryRow(parent,fields,head=false){
    const row=make('tr');fields.forEach((field,index)=>row.append(make(head||index===0?'th':'td',field)));parent.append(row);return row;
  }
  function publicSpecLine(line){
    // A purchasing price is sometimes typed after the fabric name or consumption in the same memo.
    if(/^(?:발주\s*(?:수량|내역)|총\s*\d+\s*장)/.test(line)||/(?:[1-9]번|사이즈|\b(?:S|M|L|XL|2XL|3XL)\b)[^\n]{0,15}\d+\s*장/.test(line))return '';
    return withoutPrices(line);
  }
  function withoutPrices(line){
    if(/(?:원가|공임|판매가|매입가|원단가|단가|네고가|견적|합계\s*금액|시야[게계]|로스\s*금액)/.test(line))return '';
    return line.replace(/(?:@\s*[\d,.]+(?:\s*원)?(?:\s*(?:→|->|~)\s*@?\s*[\d,.]+(?:\s*원)?)?|\d[\d,]*(?:\.\d+)?\s*원(?!단)|[×xX*]\s*[\d,]+\s*=\s*[\d,]+)/g,'').trim();
  }
  function materialPrintText(factoryMode){
    const {record}=adapter.state();
    const draft=byId('materialNoteDraft');
    const current=val('materials');
    const blocks=[draft && !draft.hidden ? draft.value : '',current];
    const history=Object.entries(record?.materialNoteHistory||{})
      .filter(([id])=>id!==record?.materialNoteRevision)
      .sort(([,a],[,b])=>(b?.archivedAt||b?.addedAt||0)-(a?.archivedAt||a?.addedAt||0));
    for(const [,row] of history)blocks.push(row?.text);
    const seen=new Set(),parts=[];
    for(const raw of blocks){
      if(typeof raw!=='string')continue;
      const value=(factoryMode?raw.split(/\r?\n/).map(publicSpecLine).filter(Boolean).join('\n'):raw).trim();
      if(!value||seen.has(value))continue;
      seen.add(value);parts.push(parts.length?'이전 기록\n'+value:value);
    }
    return parts.join('\n\n');
  }
  function factoryMaterials(){
    const data=root.AiselFabricVariants?.parse?.(val('fabricVariantsData'))||{};
    const fabrics=[{title:data.title,supplier:val('fabricSupplierField')||val('fabricSupplier'),name:val('fabricNameField')||val('fabricName'),width:val('workorderFabricWidth')||val('fabricWidth'),blend:val('blend')||val('fabricBlend'),primaryColor:data.primaryColor,sampleColor:val('fabricSampleColor')||data.sampleColor||data.color},...(data.rows||[])];
    const supplies=[],swatches=[],usage=[],notes=[];
    const koreanFabricLine=value=>value.replace(/(^|[\s·,:/])((?:polyester|spandex|elastane|nylon|rayon|cotton|linen|tencel|wool|acrylic|polyurethane|sp|p|n|r|c|l|w|a|t)\s*\d.*)$/i,(_,gap,blend)=>gap+root.AiselEditorValues.koreanBlend(blend,adapter.state().code));
    const fabricNames=fabrics.map(row=>[row.title,row.name,row.width?'폭 '+String(row.width).replace(/\s*(?:인치|inch(?:es)?|["″”])\s*$/i,'')+'인치':'',root.AiselEditorValues.koreanBlend(row.blend,adapter.state().code)].map(x=>publicSpecLine(String(x||''))).filter(Boolean).join(' · ')).filter(Boolean);
    for(const row of fabrics){const shade=row.sampleColor ?? row.color;if(shade)swatches.push([row.title,shade].filter(Boolean).map(value=>publicSpecLine(String(value))).filter(Boolean).join(' · '));}
    const fabricCount=fabricNames.length;
    for(const raw of val('materials').split(/\r?\n/)){
      const line=publicSpecLine(raw);if(!line)continue;
      if(/^(?:발주\s*(?:수량|내역)|총\s*\d+\s*장)/.test(line))continue;
      const tagged=line.match(/^(원단|요척|부자재|스와치|스와치번호|스와치\s*컬러|샘플\s*컬러)\s*[:：]\s*(.*)$/);
      if(tagged){
        const [,label,value]=tagged;
        if(value)(label==='요척'?usage:label==='부자재'?supplies:label==='원단'?fabricNames:swatches).push(label==='원단'?koreanFabricLine(value):value);
      }else if(/^(?:요척)\s+/.test(line))usage.push(line.replace(/^요척\s+/,''));
      else if(/^(?:단추|라벨|지퍼|고무밴드|부자재)(?:\s|[0-9])/.test(line))supplies.push(line);
      else notes.push(line);
    }
    const hasUsageNote=usage.length>0;
    const costLines=[...d.querySelectorAll('#costLines .line')].map(row=>({name:publicSpecLine(row.querySelector('.nm')?.value.trim()||''),perPiece:row.querySelector('.qty')?.value.trim()||''}));
    if(!usage.length)for(const item of costLines.filter(x=>/^원단(?:\s|\(|$)/.test(x.name)&&x.perPiece)){
      usage.push((item.name==='원단'?'':item.name+' ')+item.perPiece);
    }
    if(!supplies.length)for(const item of costLines.filter(x=>/^(?:단추|고리|라벨|지퍼|밴드|고무밴드|심지|스냅|후크|안감)/.test(x.name)&&x.perPiece)){
      supplies.push(item.name+' '+item.perPiece);
    }
    const revisions=[...d.querySelectorAll('#mobileSampleRecords .mobile-change-text')].map(n=>n.value.trim()).filter(Boolean);
    const last=revisions[revisions.length-1]||'';
    const correction=last.split(/\r?\n/).map(publicSpecLine).filter(Boolean).join('\n');
    if(!byId('materials').dataset.noteRevision&&correction&&!notes.includes(correction))notes.unshift(correction);
    const unique=items=>[...new Set(items.filter(Boolean))].join('\n');
    return {hasUsageNote,fabricRows:fabrics,fabricNotes:unique(fabricNames.slice(fabricCount)),supplier:unique(fabrics.map(row=>row.supplier)),fabrics:unique(fabricNames),usage:instructions.has('factoryUsageData')?instructions.usage():unique(usage),supplies:instructions.has('factorySuppliesData')?instructions.supplies().split(/\r?\n/).map(publicSpecLine).filter(Boolean).join('\n'):unique(supplies),swatches:unique(swatches),notes:unique(notes)};
  }
  async function loadFactoryDrawing(forPdf){
    const box=byId('ph1'),image=box.querySelector('img');
    const original=box.dataset.photoSource||image.getAttribute('src');
    const sources=[...new Set([original,box.dataset.thumb].filter(Boolean))];
    for(const source of sources){
      try{
        const protectedPath=root.AiselMedia?.pathOf(source);
        const url=protectedPath?await root.AiselMedia.imageURL(source,image.dataset.mediaVersion||''):source;
        const drawing=make('img');drawing.alt='도식화';
        // An exported PDF must carry the pixels even after an authenticated blob URL expires.
        if((forPdf||protectedPath)&&!url.startsWith('data:')){
          const response=await root.fetch(url);
          if(!response.ok)throw Object.assign(Error('도식화 읽기 실패'),{status:response.status});
          drawing.src=await root.AiselPhoto.dataURL(await response.blob());
        }else drawing.src=url;
        await drawing.decode();
        return drawing;
      }catch(error){
        if(error.status===401||error.status===403)throw Error('도식화를 볼 수 있는 계정으로 다시 열어주세요.');
      }
    }
    if(sources.length)throw Error('등록된 도식화를 불러오지 못했습니다. 연결을 확인한 뒤 다시 인쇄해주세요.');
    return null;
  }
  function factoryLaborText(){
    const record=adapter.state().record;
    if(!record)return '';
    let negotiation;
    try{negotiation=JSON.parse(record.costNegotiationData||'{}')?.gongim;}catch{/* Older records may have only the original fee. */}
    const {amount}=root.WorkOrderNegotiation.evaluate(record.gongim,negotiation,1,true);
    return amount===null?'':amount.toLocaleString('ko-KR')+'원';
  }
  function renderFactorySheet(page,drawing){
    const {columns,rows}=measurements(),facts=factoryMaterials();
    const nativeParts=root.AiselEditorValues.defaultMeasureParts;
    const aliases={'어깨단면':'어깨','가슴단면':'가슴','허리단면':'허리','엉덩이단면':'엉덩이','소매기장':'소매길이','총장':'총기장','앞미디':'앞밑위','뒷미디':'뒷밑위'};
    const standard=nativeParts.map(part=>({part,values:[]})),additional=[];
    for(const row of rows){
      if(!row.values.some(Boolean))continue;
      const key=row.part.replace(/\s/g,'');
      const dest=standard.find(item=>item.part===(aliases[key]||key)&&!item.values.length);
      if(dest)dest.values=row.values;else additional.push(row);
    }
    const list=standard.concat(additional);
    page.style.setProperty('--fm-measure-row',Math.min(9.8,157/(list.length+1))+'mm');
    const sizes=columns.length?columns:['1번 사이즈','2번 사이즈'];
    const unit=(byId('unitLabel')?.textContent||'CM').toLowerCase();
    page.replaceChildren();
    const title=make('h1','에이슬 메인 지시서'),date=make('div');date.className='fm-date';
    date.textContent=[val('yy'),val('mm'),val('dd')].filter(Boolean).join('.');
    page.append(title,date);
    const grid=make('section');grid.className='fm-grid'+(sizes.length>=4?' wide':'');page.append(grid);
    const left=make('div'),right=make('div');left.className='fm-left';right.className='fm-right';grid.append(left,right);
    const meta=factoryTable('fm-meta');
    for(const [label,v,label2,v2] of [['스타일명',val('pumMyeong'),'공장',val('factory')],['원단처',facts.supplier,'디자이너',val('designer')]]){
      const tr=make('tr');tr.append(make('th',label),make('td',v),make('th',label2),make('td',v2));meta.append(tr);
    }
    const space=make('div');space.className='fm-space';
    if(drawing)space.append(drawing);
    left.append(meta,space);
    const note=make('div');note.className='fm-notes';
    const materialNotes=materialPrintText(true)||facts.notes;
    if(materialNotes)note.append(make('div',materialNotes));
    if(instructions.has('factoryMessageData')){
      const message=instructions.publicMessage();
      if(message.some(part=>part.text.trim())){
        const block=make('div');
        if(materialNotes)block.append(make('strong','공장 전달사항'),make('br'));
        for(const part of message){const span=make('span',part.text);span.dataset.ink=part.color;block.append(span);}
        note.append(block);
      }
    }
    left.append(note);
    const materials=factoryTable('fm-materials');
    for(const pair of [['원단',facts.fabrics],['요척',facts.usage],['부자재',facts.supplies]])factoryRow(materials,pair);
    left.append(materials);
    for(let start=0;start<sizes.length;start+=6){
      const numbered=sizes.length>=5?['1번','2번']:['1번 사이즈','2번 사이즈'];
      const names=sizes.slice(start,start+6).map((name,i)=>({'1(S M)':numbered[0],'2(L XL)':numbered[1]}[root.AiselEditorValues.catalogSizeLabel(name)]||name||String(start+i+1)+'번'));
      const table=factoryTable('fm-measures'),thead=make('thead'),tbody=make('tbody');table.append(thead,tbody);
      if(start===0){
        const labor=factoryRow(thead,['공임',factoryLaborText()]);
        labor.className='fm-labor';
        labor.cells[0].scope='row';
        labor.cells[1].colSpan=names.length;
      }
      factoryRow(thead,['부위 ('+unit+')',...names],true);
      for(const row of list)factoryRow(tbody,[row.part,...names.map((_,i)=>row.values[start+i]||'')]);
      right.append(table);
    }
    const label=make('div','스와치'),swatch=make('div');label.className='fm-swatch-title';swatch.className='fm-swatches';
    for(const color of facts.swatches.split(/[\n,·;]+/).map(name=>name.trim()).filter(Boolean))swatch.append(make('div',color));
    right.append(label,swatch);
  }

  let nextFactoryPrint=null;
  async function systemPrint(factoryMode,code){
    const uid=root.AiselAccess?.session?.uid;
    const current=()=>adapter.ready()&&adapter.state().code===code&&root.AiselAccess?.session?.uid===uid&&root.AiselAccess?.session?.active!==false;
    if(!current())return;
    if(factoryMode){
      try{instructions.validate();}catch(error){root.alert(error.message);return;}
      let drawing;
      try{drawing=await loadFactoryDrawing(false);}
      catch(error){if(current())root.alert(error.message);return;}
      if(!current())return;
      renderFactorySheet(factoryPage,drawing);
    }
    if(!factoryMode&&sizeBody)measurements();
    nextFactoryPrint=factoryMode?code:null;
    d.body.classList.toggle('factory-print-mode',factoryMode);
    try{root.print();}catch(error){nextFactoryPrint=null;d.body.classList.remove('factory-print-mode');throw error;}
  }
  function finalSheetModel(code,drawing){
    const {record}=adapter.state(), facts=factoryMaterials(), specs=measurements();
    const money=value=>value===null||value===undefined?'미입력':value.toLocaleString('ko-KR')+'원';
    const base={...adapter.baseCost(),size:val('costSizeNote')||'기본 사이즈'};
    const extra=root.AiselSizeCosts.parse(val('costVariantsData'));
    if(!extra)throw Error('추가 사이즈 원가표를 불러오지 못했습니다. 저장 상태를 확인해주세요.');
    const negotiation=root.WorkOrderNegotiation, supplies=new Set(), usage=new Set();
    const costs=[base,...extra.rows].map(sheet=>{
      const size=sheet.size||'사이즈 미입력';
      const rows=[];
      for(const item of sheet.lines.filter(line=>!negotiation.isFixedLossLine(line))){
        const result=negotiation.evaluate(item.unit,item.negotiation,item.qty);
        if(!item.nm&&!item.unit&&!item.qty&&!item.negotiation)continue;
        rows.push([item.nm||'항목명 미입력',result.included?'포함':money(result.applied),String(item.qty??'').trim()||'1 (기본)',money(result.amount)]);
        const name=String(item.nm||'').trim(), qty=String(item.qty??'').trim();
        if(item.negotiation?.category==='notions'||/^(?:단추|고리|라벨|지퍼|밴드|고무밴드|심지|스냅|후크|안감)/.test(name))
          supplies.add(size+' · '+name+' · '+(qty||'수량 미입력'));
        if(qty&&/^원단(?:\s|\(|$)/.test(name))usage.add(size+' · '+(name==='원단'?'':name+' ')+qty+'야드');
      }
      for(const [key,label] of [['gongim','공임'],['siyage','시아게']]){
        const result=negotiation.evaluate(sheet[key],sheet.fixedNegotiations?.[key],1,true);
        rows.push([label,result.included?'포함':money(result.applied),'1',money(result.amount)]);
      }
      rows.push(['로스',money(negotiation.FIXED_LOSS),'1',money(negotiation.FIXED_LOSS)]);
      return {size,rows,total:money(negotiation.assessment(sheet.lines,sheet,sheet.fixedNegotiations).amount)};
    });
    const orderHistory=root.AiselOrderHistory;
    const orders=orderHistory.entries(record).map(entry=>({name:entry.name,...orderHistory.effective(entry.order)}));
    const selected=root.colorNames_?.(record?.selectedColors||[])||[];
    const join=items=>[...new Set(items.filter(Boolean))].join('\n');
    const fabricRows=facts.fabricRows.map(row=>[row.title||'',row.supplier,row.name,row.width,root.AiselEditorValues.koreanBlend(row.blend,code),join([row.sampleColor,row.color,row.primaryColor])]);
    const date=val('manualCreatedDate')||['yy','mm','dd'].map(val).filter(Boolean).join('.');
    const retailInput=byId('targetThreshold'),retailVisible=byId('ownerRetailRow')?.hidden===false&&!retailInput?.disabled;
    const cover=make('section');renderFactorySheet(cover,drawing);cover.className='factory-cover';
    return {cover,coverStyles:factoryPrintCss('.factory-cover'),code,name:val('pumMyeong'),designer:val('designer'),factory:val('factory'),date,phone:val('factoryPhone'),supplierPhone:val('fabricSupplierPhone'),
      colors:selected.join(' · '),drawing:drawing?.src,retail:retailVisible&&val('targetThreshold')?val('targetThreshold').replace(/[^\d]/g,'').replace(/\B(?=(\d{3})+(?!\d))/g,',')+'원':'',
      costs,orders,fabricRows,fabricNotes:facts.fabricNotes,
      usage:instructions.usage()||(facts.hasUsageNote?facts.usage:join([...usage])||facts.usage),supplies:join([instructions.supplies()||facts.supplies,...supplies]),
      swatches:join([facts.swatches,val('fabricSwatchNo')]),notes:materialPrintText(false)||facts.notes,
      message:val('factoryMessage'),messageRuns:instructions.messageRuns(),
      columns:specs.columns,measures:specs.rows.map(({part,values})=>({part,values})),unit:byId('unitLabel')?.textContent.trim()||'cm',
      schedule:[['원단 입고',val('fabricExpectedArrivalDate'),val('fabricActualArrivalDate')],['공장 출고',val('factoryExpectedShipDate'),val('factoryActualShipDate')],['제품 입고',val('productExpectedArrivalDate'),val('productActualArrivalDate')]]};
  }
  const mobilePdf=()=>!!root.AiselWorkorderPdf?.mobile();
  async function openPdf(factoryMode){
    const {code}=adapter.state();
    if(!code||!adapter.ready())return;
    const uid=root.AiselAccess?.session?.uid;
    const isCurrent=()=>adapter.ready()&&adapter.state().code===code&&root.AiselAccess?.session?.uid===uid&&root.AiselAccess?.session?.active!==false;
    if(!factoryMode){
      return root.AiselFinalWorkorder.open({isCurrent,autoPrint:!mobilePdf(),prepare:async()=>{
        await adapter.preparePdf(code,false);
        const drawing=await loadFactoryDrawing(true);
        if(!isCurrent())throw Error('작업지시서를 다시 열어주세요.');
        return finalSheetModel(code,drawing);
      }});
    }
    try{instructions.validate();}catch(error){root.alert(error.message);return;}
    const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
    const date=(val('manualCreatedDate')||today).replace(/-/g,'').slice(2);
    let drawing=null;
    root.AiselWorkorderPdf.open({
      title:'공장용 PDF · 공임 표시',filename:code+'_공장작업지시서_'+date+'.pdf',isCurrent,
      prepare:async()=>{
        await adapter.preparePdf(code,true);
        if(isCurrent())drawing=await loadFactoryDrawing(true);
      },
      snapshot:()=>{
        const sheet=byId('sheet').cloneNode(false),page=factoryPage.cloneNode(false);
        renderFactorySheet(page,drawing);sheet.append(page);
        return {sheet,classes:'aisel-print-ready factory-print-mode'};
      },
      print:()=>systemPrint(true,code)
    });
  }
  root.AiselProductionFlow={paint,mobilePdf,openPdf,positionNotice,updateNotice,openQuantity,closeQuantity,toggleQuantity,reorderFor:code=>reorder?.code===code?reorder:null,
    finishReorder(code,record){if(adapter.state().code!==code||!record)return;adapter.rememberOrders?.(code,record);closeQuantity();paint();},print:systemPrint};
  function titleSave(){
    if(save.textContent==='발주 처리 중')return;
    const label=reorder?'리오더 확정':'발주 확정';
    if(save.textContent!==label)save.textContent=label;
  }
  function paint(){
    const {code,record}=adapter.state(), order=latest(record);
    if(orderCode.textContent!==(code||''))orderCode.textContent=code||'';
    if(code!==shownCode){editor.removeAttribute('data-spec-folded');noticeArea.hidden=true;badge.setAttribute('aria-expanded','false');closeQuantity();requestedCode=null;shownCode=code;}
    const status=record?.status==='drop'?'제작 중단':'';
    if(statusNote.textContent!==status)statusNote.textContent=status;
    const recorded=!!order||!!record?.orderCompleted;
    editor.toggleAttribute('data-order-recorded',recorded);
    if(order && editor.hasAttribute('data-quantity-open') && !reorder){
      editor.setAttribute('data-receipt-only','');
    }
    const title=record?.reorderSequence?'발주 내역':order?'발주 내역 · 총 '+Number(order.totalQty||0).toLocaleString('ko-KR')+'장':recorded?'기존 발주 내역':'발주 수량';
    if(heading.textContent!==title)heading.textContent=title;
    const rows=[];
    const priorOrders=root.AiselOrderHistory.entries(record);
    for(const entry of priorOrders){
      const saved=root.AiselOrderHistory.effective(entry.order);
      if(priorOrders.length>1)rows.push(entry.name+' · 총 '+Number(saved.totalQty||0).toLocaleString('ko-KR')+'장');
      rows.push(...compactRows(saved));
      if(saved.amendment)rows.push('작지 수정 저장 · 발주 시트 수량 별도 확인');
      else if(saved.transport==='confirmed')rows.push('발주 시트 반영 완료');
      else rows.push(saved.transport==='sending'?'발주 시트에 전송 중':'발주 시트 반영 확인 대기');
    }
    historyEditor.refresh();
    if(recorded&&!order)rows.push('수량은 기존 발주 시트에서 확인할 수 있습니다.');
    const value=rows.join('\n');if(details.textContent!==value)details.textContent=value;
    if(recorded&&requestedCode===code){requestedCode=null;heading.focus({preventScroll:true});heading.scrollIntoView?.({block:'nearest'});}
    updateNotice();titleSave();
  }
  save.addEventListener('click',()=>{requestedCode=adapter.state().code;},true);
  new MutationObserver(paint).observe(quantity,{attributes:true,attributeFilter:['data-transport','aria-pressed']});
  new MutationObserver(titleSave).observe(save,{childList:true});
  const enhancements=root.AiselEditorEnhancements;
  if(enhancements){const previous=enhancements.refresh;enhancements.refresh=function(...args){previous.apply(this,args);root.AiselMaterialNotes.render();instructions.refresh();paint();root.dispatchEvent(new Event('aisel-entry-repaint'));};}
  root.addEventListener('aisel-workorder-detached',()=>{shownCode=null;requestedCode=null;nextFactoryPrint=null;factoryPage.replaceChildren();statusNote.textContent='';closeQuantity();delete editor.dataset.orderRecorded;heading.textContent='';details.textContent='';});
  root.addEventListener('beforeprint',()=>{
    // Safari can omit afterprint. A later Share > Print always starts a fresh job.
    d.body.classList.toggle('factory-print-mode',nextFactoryPrint!==null&&nextFactoryPrint===adapter.state().code);
    nextFactoryPrint=null;
    placeFabric(true);
  },true);
  root.addEventListener('beforeprint',()=>{
    if(d.body.classList.contains('meeting-print-mode')||!d.body.classList.contains('aisel-print-ready'))return;
    if(sizeBody)measurements();
    if(d.body.classList.contains('factory-print-mode'))return;
    const {record}=adapter.state(), order=latest(record);
    const memo=byId('sheet').querySelector('.print-materials-value');
    if(memo){
      const facts=factoryMaterials();
      const lines=[materialPrintText(false)];
      if(instructions.has('factoryMessageData')){
        const message=instructions.publicMessage().map(part=>part.text).join('');
        if(message)lines.push('공장 전달사항 · '+message);
      }
      if(instructions.has('factoryUsageData')&&facts.usage)lines.push('요척 · '+facts.usage);
      if(instructions.has('factorySuppliesData')&&facts.supplies)lines.push('부자재 · '+facts.supplies);
      if(order)lines.push(['발주 수량 · 총 '+order.totalQty+'장',...compactRows(order)].join('\n'));
      memo.textContent=lines.filter(Boolean).join('\n\n');
    }
  });
  root.addEventListener('afterprint',()=>{placeFabric();factoryPage.replaceChildren();});
  root.addEventListener('aisel-session-change',()=>{nextFactoryPrint=null;factoryPage.replaceChildren();});
  root.matchMedia('print').addEventListener('change',event=>placeFabric(event.matches));
  pinReferences();const currentNotice=byId('cafe24RegistrationNotice');if(currentNotice)positionNotice(currentNotice);
  paint();
})(window);

// Designer entry: the screen is a view over existing fields. No document migration.
(function installDesignerEntry(d){
  'use strict';
  const get=id=>d.getElementById(id), editor=get('editorView'), body=get('sizeSpecRows'),
    head=get('sizeSpecHead'), usage=get('factoryUsageRows'), cost=get('costLines');
  if(!editor||!body||!head||!usage||!cost||get('woPartsToggle'))return;
  const style=d.createElement('style');
  style.media='screen';
  style.textContent= [
    '#editorView #sheet #sizeSpecRows tr[data-wo-row="keep"]{display:table-row!important}',
    '#editorView #sheet #sizeSpecRows tr[data-wo-row="skip"]:not(:focus-within){display:none!important}',
    '#editorView .wo-entry-tools{display:flex;align-items:center;flex-wrap:wrap;gap:4px;width:100%;min-width:0;margin:4px 0;color:#645958;font:inherit;font-size:12px}',
    '#editorView #sheet .wo-entry-tools button,#editorView #sheet #woPartsToggle{display:inline-flex!important;justify-content:center;align-items:center;min-height:30px!important;padding:3px 8px!important;border:1px solid #ded7d6!important;border-radius:5px;background:#faf8f7!important;color:#6b424a!important;font:inherit!important;font-size:12px!important;line-height:1.3!important;white-space:nowrap;cursor:pointer}',
    '#editorView #sheet #woPartsToggle{margin-left:auto!important;flex:0 0 auto}',
    '#editorView #sheet #woPartsToggle[hidden],#editorView .wo-entry-tools[hidden]{display:none!important}',
    '#editorView #sheet #woPartsToggle:focus-visible,#editorView .wo-entry-tools button:focus-visible{outline:2px solid #784853;outline-offset:1px}',
    '#editorView #sheet #woEntryReview{margin:0 0 6px;padding:0 8px;box-sizing:border-box;gap:4px}',
    '#editorView #sheet #woEntryReview button{background:#fff!important}',
    '#editorView #sheet #factoryInstructionFields .factory-field-heading strong{white-space:nowrap}',
    '#editorView #sheet #woUsageAssist{margin:6px 0 0}',
    '#editorView #sizeSpecRows input.ss-val{scroll-margin-block:110px}'
  ].join('\n');
  d.head.append(style);
  function button(id,label,action){
    const e=d.createElement('button');e.type='button';e.id=id;e.textContent=label;
    e.className='noprint';e.addEventListener('click', action);return e;
  }
  function bar(id){
    const e=d.createElement('div');e.id=id;e.className='wo-entry-tools noprint';e.hidden=true;return e;
  }
  const toggle=button('woPartsToggle','전체 부위',()=>{all=!all;refresh();});
  toggle.setAttribute('aria-controls',body.id);
  body.closest('.sizespec').querySelector('.sec-title').append(toggle);
  const assist=bar('woUsageAssist'),review=bar('woEntryReview');
  usage.after(assist);
  const facts=get('orderFabricPosition')||get('fabricSupplierField')?.parentElement;
  if(facts)facts.after(review);
  let all=false,key='',scheduled=false;
  const known='총기장 허리 엉덩이 앞밑위 뒷밑위 밑단둘레 어깨 가슴 암홀 소매길이 소매밑단 목둘레 목넓이 목깊이 끈길이'.split(' ');
  const upper='총기장 어깨 가슴 허리 밑단둘레 암홀';
  const sets=[
    [['VT','SL'],upper],
    [['BL','SH','HT','LT','KT','KN','CD','JK','CT','OPS'],upper+' 소매길이 소매밑단'],
    [['OP'],upper+' 엉덩이 소매길이 소매밑단'],
    [['PT','CP','DN'],'총기장 허리 엉덩이 앞밑위 뒷밑위 밑단둘레 허벅지'],
    [['SK','WSK'],'총기장 허리 엉덩이 밑단둘레']
  ];
  const vals=r=>[...r.querySelectorAll('.ss-val')];
  const has=x=>!!x.value.trim()&&!/^[-–—]+$/.test(x.value.trim());
  const part=r=>r.querySelector('.ss-part')?.value.trim()||'';
  function displayParts(){
    const code=get('codeView')?.textContent.trim()||'';
    const cat=code.match(/-([A-Z]+)-\d+$/)?.[1]||get('cat')?.selectedOptions[0]?.textContent.split('·').pop().trim();
    if(key!==code+':'+cat){key=code+':'+cat;all=false;}
    const wanted=sets.find(([types])=>types.includes(cat))?.[1].split(' ');
    const rows=[...body.rows],filled=new Set(rows.filter(r=>vals(r).some(has)).map(part));
    let optional=false,firstBlank=null,partial=null;
    for(const r of rows){
      const name=part(r),inputs=vals(r),started=inputs.some(has);
      const extra=!started&&!r.hasAttribute('data-new-size-row')&&known.includes(name)&&
        (filled.has(name)||!!wanted&&!wanted.includes(name));
      optional=optional||extra;
      const state=extra&&!all?'skip':'keep';
      if(r.dataset.woRow!==state)r.dataset.woRow=state;
      for(const [i,x] of inputs.entries()){
        if(x.inputMode!=='decimal')x.inputMode='decimal';
        if(x.enterKeyHint!=='next')x.enterKeyHint='next';
        const label=(name||'부위')+' '+(head.querySelectorAll('.ss-colname')[i]?.value||String(i+1));
        if(x.getAttribute('aria-label')!==label)x.setAttribute('aria-label',label);
        if(!has(x)&&!extra){firstBlank??=x;if(started)partial??=x;}
      }
    }
    toggle.hidden=!optional;
    const label=all?'기본 부위':'전체 부위';
    if(toggle.textContent!==label)toggle.textContent=label;
    toggle.setAttribute('aria-expanded',String(all));
    return partial||(!filled.size&&firstBlank);
  }
  function focus(e){
    if(!e)return;
    e.focus({preventScroll:true});e.scrollIntoView({block:'center',behavior:'instant'});
  }
  body.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.isComposing||!e.target.matches('.ss-val'))return;
    e.preventDefault();
    const cells=[...body.querySelectorAll('.ss-val')].filter(x=>!x.disabled&&x.getClientRects().length);
    const next=cells[cells.indexOf(e.target)+(e.shiftKey?-1:1)];
    if(next){focus(next);next.select();}else if(!e.shiftKey)e.target.blur();
  });
  function variants(id){
    try{return !!JSON.parse(get(id)?.value||'{"rows":[]}').rows.length;}catch{return true;}
  }
  function yardInfo(){
    const rows=[...usage.querySelectorAll('.factory-usage-row')];
    if(rows.length!==1||variants('costVariantsData')||variants('fabricVariantsData'))return null;
    const materials=[...cost.querySelectorAll('tr')].filter(r=>/^원단(?:\s|\(|$)/.test(r.querySelector('.nm')?.value.trim()||''));
    if(materials.length!==1||!/^원단(?:\s*\(야드\))?$/.test(materials[0].querySelector('.nm').value.trim()))return null;
    const q=materials[0].querySelector('.qty'),y=rows[0].querySelector('input');
    if(!q||!y||[q,y].some(x=>x.disabled||x.readOnly))return null;
    const cols=[...head.querySelectorAll('.ss-colname')].map(i=>i.value.trim().replace(/^([12])(?:번)?\s*(?:\([^)]*\))?$/,'$1번'));
    const buttons=[...rows[0].querySelectorAll('button[data-size]')],chosen=buttons.filter(b=>b.getAttribute('aria-pressed')==='true');
    if(!cols.length||new Set(cols).size!==cols.length||!cols.every(c=>buttons.some(b=>b.dataset.size===c&&!b.disabled)))return null;
    if(chosen.length&&(chosen.length!==cols.length||chosen.some(b=>!cols.includes(b.dataset.size))))return null;
    return {q,y,cols,chosen,buttons};
  }
  const numeric=s=>/^\d+(?:\.\d+)?$/.test(s)&&Number(s)>0&&Number.isFinite(Number(s));
  const set=(node,value)=>{node.value=value;node.dispatchEvent(new Event('input',{bubbles:true}));};
  function applyYards(direction){
    const x=yardInfo();if(!x)return;
    const {q,y,buttons,chosen,cols}=x;
    if(direction==='sizes'){
      if(!chosen.length&&numeric(y.value.trim()))for(const b of buttons)if(cols.includes(b.dataset.size))b.click();
      refresh();return;
    }
    const source=direction==='cost'?y:q,target=direction==='cost'?q:y;
    const value=source.value.trim();
    if(!numeric(value)||direction==='cost'&&!chosen.length)return;
    if(target.value.trim()&&Number(target.value)!==Number(value)&&
      !window.confirm((target===q?'원가표의 원단 수량':'공장 요척')+'을 '+target.value+'에서 '+value+'야드로 바꿀까요?'+(target===q?' 원가와 자동 판매가가 다시 계산됩니다.':'')))return;
    if(!chosen.length)for(const b of buttons)if(cols.includes(b.dataset.size))b.click();
    if(target.value.trim()!==value)set(target,value);
    refresh();
  }
  function linkYards(){
    const x=yardInfo(),actions=[];
    if(x){
      const a=x.q.value.trim(),b=x.y.value.trim();
      if(!x.chosen.length&&numeric(b))actions.push(['sizes',x.cols.join('·')+' 공통 요척']);
      if(numeric(a)&&(!x.chosen.length||Number(a)!==Number(b))&&(!b||x.chosen.length))
        actions.push(['usage','원가표 '+a+'y → '+x.cols.join('·')]);
      if(numeric(b)&&x.chosen.length&&Number(a)!==Number(b))actions.push(['cost','요척 '+b+'y → 원가표']);
    }
    const key=JSON.stringify(actions);
    if(assist.dataset.actions!==key){
      assist.dataset.actions=key;assist.replaceChildren(...actions.map(([dir,label])=>button('woCopy'+dir,label,()=>applyYards(dir))));
      assist.hidden=!actions.length;
    }
  }
  function refresh(){
    scheduled=false;
    const missing=displayParts();linkYards();
    const checks=[];
    for(const [k,label] of [['factory','공장'],['fabricSupplierField','원단처'],['fabricNameField','원단명'],['blend','혼용률']]){
      if(get(k)&&!get(k).value.trim())checks.push([label,get(k)]);
    }
    if(missing)checks.push(['실측',missing]);
    for(const row of usage.querySelectorAll('.factory-usage-row')){
      const y=row.querySelector('input'),selected=row.querySelector('button[aria-pressed=true]');
      if(!selected||!numeric(y.value.trim())){checks.push(['요척',selected?y:row.querySelector('button:not(:disabled)')]);break;}
    }
    const labels=checks.map(([l])=>l).join(' ');
    if(review.dataset.items!==labels){
      review.dataset.items=labels;
      review.replaceChildren('입력 확인',...checks.map(([l],i)=>button('woCheck'+i,l,()=>{
        const node=review.targets.get(l);if(!node)return;
        if(node.id==='factory'&&!node.getClientRects().length)get('mobileFactoryName')?.click();
        focus(node);
      })));
      review.hidden=!checks.length;
    }
    review.targets=new Map(checks);
  }
  function schedule(){if(!scheduled){scheduled=true;queueMicrotask(refresh);}}
  const observer=new MutationObserver(schedule);
  for(const node of [body,head,cost,usage,get('codeView')])if(node)observer.observe(node,{childList:true,subtree:true});
  editor.addEventListener('input',schedule);
  editor.addEventListener('change',schedule);
  editor.addEventListener('click',schedule);
  window.addEventListener('aisel-workorder-detached',()=>{all=false;key='';});
  window.addEventListener('aisel-entry-repaint',schedule);
  refresh();
})(document);
