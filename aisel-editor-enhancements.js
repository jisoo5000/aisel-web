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
  const stage=byId('statusBar').querySelector('[data-status="order"]');
  const panel=byId('orderSizePanel'), save=byId('orderQuantityConfirm'), quantity=byId('newBtn');
  const factory=byId('factorySaveBtn'), final=byId('printBtn');
  const receipt=make('section'),heading=make('strong'),details=make('div'),actions=make('div');
  receipt.id='workorderOutput';receipt.className='noprint';heading.tabIndex=-1;heading.setAttribute('role','status');
  details.className='order-output-lines';actions.className='order-output-actions';
  factory.textContent='공장 인쇄 (원가 X)';final.textContent='최종 작업지시서';
  for(const el of [factory,final]){el.title=el.textContent;el.setAttribute('aria-label',el.textContent);actions.append(el);}
  receipt.append(actions,heading,details);
  const bar=byId('statusBar'),flowBox=make('section');
  flowBox.id='productionOrderFlow';flowBox.className='noprint';
  (editor.querySelector('.editor-mobile-head')||bar).after(flowBox);
  flowBox.append(bar,receipt,panel,byId('orderSubmitBar'));
  bar.setAttribute('aria-label','제작 상태');bar.setAttribute('role','group');
  const drop=bar.querySelector('[data-status="drop"]');drop.title='드롭 · 제작 중단';drop.setAttribute('aria-label','드롭 · 제작 중단');
  for(const btn of bar.querySelectorAll('[data-status="pdp"],[data-status="sale"]'))btn.hidden=true;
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
    html:root body #editorView #productionOrderFlow #statusBar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;padding:0;border:0}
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
  const selected=byId('selectedColors'),paletteHeading=color?.querySelector('.color-heading');
  if(selected&&paletteHeading)paletteHeading.prepend(selected);
  for(const {button} of fabricActions){
    if(button.classList.contains('fabric-variant-add'))button.textContent='+ 원단 추가';
    else {button.append(d.createTextNode('삭제'));button.title='원단 삭제';button.setAttribute('aria-label','원단 삭제');}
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
  let shownCode=null,requestedCode=null,reorder=null,printPrompt=null;
  function latest(record){return record?.reorders?.['r'+record.reorderSequence]||record?.initialOrder;}
  function closeQuantity(){delete editor.dataset.quantityOpen;reorder=null;}
  function openQuantity(){
    const {code,record}=adapter.state();if(!code||!record||!adapter.ready())return;
    if(shownCode!==code){closeQuantity();shownCode=code;}
    const order=latest(record);
    if(order&&order.transport!=='confirmed'){closeQuantity();paint();return;}
    if(!editor.hasAttribute('data-quantity-open')){
      const prior=!!order||record.orderCompleted||['pdp','sale'].includes(record.status)||(record.cafe24Done&&!record.catalogRequestAt);
      reorder=prior?{code,sequence:Number(record.reorderSequence||0)}:null;
      if(prior)adapter.resetQuantity?.();
    }
    editor.setAttribute('data-quantity-open','');
    root.openOrderSizePanel_();paint();
  }
  function systemPrint(factoryMode,code){
    const invoke=()=>{
      if(adapter.state().code!==code)return;
      d.body.classList.toggle('factory-print-mode',factoryMode);
      try{root.print();}catch(error){d.body.classList.remove('factory-print-mode');throw error;}
    };
    printPrompt?.remove();printPrompt=null;
    const nav=root.navigator||{};
    const ipad=/iPad|iPhone|iPod/.test(nav.userAgent||'')||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1);
    if(ipad&&nav.userActivation?.isActive!==true){
      printPrompt=make('button',(factoryMode?'공장용':'최종본')+' 준비 완료 · 인쇄하기');printPrompt.type='button';
      receipt.after(printPrompt);printPrompt.onclick=()=>{printPrompt.remove();printPrompt=null;invoke();};printPrompt.focus();
    }else invoke();
  }
  root.AiselProductionFlow={paint,openQuantity,closeQuantity,reorderFor:code=>reorder?.code===code?reorder:null,
    finishReorder(code,record){if(adapter.state().code!==code||!record)return;adapter.rememberOrders?.(code,record);closeQuantity();paint();},print:systemPrint};
  function titleSave(){if(save.textContent==='발주 확정')save.textContent='저장';}
  function paint(){
    const {code,record}=adapter.state(), order=latest(record);
    if(code!==shownCode){closeQuantity();printPrompt?.remove();printPrompt=null;requestedCode=null;shownCode=code;}
    statusNote.textContent=record?.status==="drop"?"제작 중단":"";
    const recorded=!!order||!!record?.orderCompleted;
    editor.toggleAttribute('data-order-recorded',recorded);
    if(recorded&&!reorder)delete editor.dataset.quantityOpen;
    const complete=order?.transport==='confirmed';
    const title=order?(record?.reorderSequence?'리오더 저장 완료 · 총 ':'발주 저장 완료 · 총 ')+Number(order.totalQty||0).toLocaleString('ko-KR')+'장':recorded?'기존 발주 내역':'';
    if(heading.textContent!==title)heading.textContent=title;
    const rows=compactRows(order);
    if(order&&!complete)rows.push(order.transport==='sending'?'발주 시트에 전송 중':'발주 시트 반영 확인 대기');
    if(recorded&&!order)rows.push('수량은 기존 발주 시트에서 확인할 수 있습니다.');
    const value=rows.join('\n');if(details.textContent!==value)details.textContent=value;
    if(recorded&&requestedCode===code){requestedCode=null;heading.focus({preventScroll:true});receipt.scrollIntoView?.({block:'nearest'});}
    titleSave();
  }
  save.addEventListener('click',()=>{requestedCode=adapter.state().code;},true);
  new MutationObserver(paint).observe(quantity,{attributes:true,attributeFilter:['data-transport','aria-pressed']});
  new MutationObserver(titleSave).observe(save,{childList:true});
  const enhancements=root.AiselEditorEnhancements;
  if(enhancements){const previous=enhancements.refresh;enhancements.refresh=function(...args){previous.apply(this,args);paint();};}
  root.addEventListener('aisel-workorder-detached',()=>{shownCode=null;requestedCode=null;printPrompt?.remove();printPrompt=null;closeQuantity();delete editor.dataset.orderRecorded;heading.textContent='';details.textContent='';});
  root.addEventListener('beforeprint',()=>placeFabric(true),true);
  root.addEventListener('beforeprint',()=>{
    if(d.body.classList.contains('meeting-print-mode')||!d.body.classList.contains('aisel-print-ready'))return;
    const {record}=adapter.state(), order=latest(record);
    const memo=byId('sheet').querySelector('.print-materials-value');
    if(memo&&order){const line=['발주 수량 · 총 '+order.totalQty+'장',...compactRows(order)].join('\n');memo.textContent=[memo.textContent,line].filter(Boolean).join('\n\n');}
  });
  root.addEventListener('afterprint',()=>placeFabric());
  root.matchMedia('print').addEventListener('change',event=>placeFabric(event.matches));
  paint();
})(window);
