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
  receipt.append(heading,details,actions);byId('statusBar').after(receipt);
  const style=make('style');style.textContent=`
  @media screen{
    html:root body #editorView#editorView #newBtn,html:root body #editorView#editorView #generateNameBtn,html:root body #editorView#editorView #cafe24RegisterBtn,html:root body #editorView .toolbar a[title="대표 디자인 점검 시트 열기"],
    html:root body #editorView #orderQuantityApply,
    html:root body #editorView#editorView #saveBtn:not([data-save-state="error"]):not([data-save-state="pending-code"]):not([data-save-state="index-error"]):not([data-save-state="sheet-error"]),
    html:root body #editorView:not([data-quantity-open]) #orderSizePanel,html:root body #editorView:not([data-quantity-open]) #orderSubmitBar,
    html:root body #editorView[data-order-recorded] #orderSubmitBar,html:root body #editorView[data-order-recorded] #orderSizePanel{display:none!important}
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
  @media print{body.factory-print-mode #sheet #costCell,body.factory-print-mode #sheet #costCell *{visibility:hidden!important}}
  `;
  d.head.append(style);
  const fabric=byId('fabricSupplierField').closest('.cell'),home=d.createComment('A4 fabric position'),slot=make('div');
  slot.id='orderFabricPosition';slot.className='noprint';fabric.before(home);
  const mobileSummary=byId('mobileMeetingSummary');
  (mobileSummary||receipt).before(slot);
  const fabricTools=make('div');fabricTools.className='fabric-actions-bottom noprint';fabric.append(fabricTools);
  const fabricActions=[...fabric.querySelectorAll(':scope > .fabric-variant-color > button')].map(button=>{
    const marker=d.createComment('fabric action position');button.before(marker);return {button,marker};
  });
  const narrow=(root.workOrderLayoutMedia_||root.matchMedia.bind(root))('(max-width:600px)');
  function placeFabric(printing=false){
    const mobile=narrow.matches && !printing && !root.matchMedia('print').matches;
    // Keep the physical form fields and dropdowns; the print path restores the exact original cell.
    if(mobile && fabric.parentNode!==slot)slot.append(fabric);
    else if(!mobile && fabric.previousSibling!==home)home.after(fabric);
    for(const {button,marker} of fabricActions){if(mobile){if(button.parentNode!==fabricTools)fabricTools.append(button);}else if(button.previousSibling!==marker)marker.after(button);}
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
  let shownCode=null,requestedCode=null;
  function titleSave(){if(save.textContent==='발주 확정')save.textContent='저장';}
  function paint(){
    const {code,record}=adapter.state(), order=record?.initialOrder;
    if(code!==shownCode){delete editor.dataset.quantityOpen;requestedCode=null;shownCode=code;}
    const recorded=!!order||!!record?.orderCompleted;
    editor.toggleAttribute('data-order-recorded',recorded);
    if(recorded)delete editor.dataset.quantityOpen;
    const complete=order?.transport==='confirmed';
    const title=order?'발주 저장 완료 · 총 '+Number(order.totalQty||0).toLocaleString('ko-KR')+'장':recorded?'기존 발주 내역':'';
    if(heading.textContent!==title)heading.textContent=title;
    const rows=compactRows(order);
    if(order&&!complete)rows.push(order.transport==='sending'?'발주 시트에 전송 중':'발주 시트 반영 확인 대기');
    if(recorded&&!order)rows.push('수량은 기존 발주 시트에서 확인할 수 있습니다.');
    const value=rows.join('\n');if(details.textContent!==value)details.textContent=value;
    if(recorded&&requestedCode===code){requestedCode=null;heading.focus({preventScroll:true});receipt.scrollIntoView?.({block:'nearest'});}
    titleSave();
  }
  stage.addEventListener('click',event=>{
    const {code,record}=adapter.state();
    if(!code||!adapter.ready()||!record)return;
    if(!record.initialOrder&&!record.orderCompleted&&!byId('statusBar').querySelector('[data-status="sampling"].active,[data-status="order"].active'))return;
    // The stage is a navigation control. Only the explicit Save button submits.
    event.stopImmediatePropagation();event.preventDefault();
    if(byId('saveBtn').dataset.saveState==='pending-code'||stage.disabled)return;
    if(record.initialOrder||record.orderCompleted){paint();receipt.scrollIntoView?.({block:'center'});return;}
    shownCode=code;editor.setAttribute('data-quantity-open','');root.openOrderSizePanel_();
    panel.scrollIntoView?.({block:'nearest'});(panel.querySelector('#orderQuantityRows input')||byId('orderColorName'))?.focus({preventScroll:true});
  },true);
  save.addEventListener('click',()=>{requestedCode=adapter.state().code;},true);
  new MutationObserver(paint).observe(quantity,{attributes:true,attributeFilter:['data-transport','aria-pressed']});
  new MutationObserver(titleSave).observe(save,{childList:true});
  const enhancements=root.AiselEditorEnhancements;
  if(enhancements){const previous=enhancements.refresh;enhancements.refresh=function(...args){previous.apply(this,args);paint();};}
  root.addEventListener('aisel-workorder-detached',()=>{shownCode=null;requestedCode=null;delete editor.dataset.quantityOpen;delete editor.dataset.orderRecorded;heading.textContent='';details.textContent='';});
  root.addEventListener('beforeprint',()=>placeFabric(true),true);
  root.addEventListener('beforeprint',()=>{
    if(d.body.classList.contains('meeting-print-mode')||!d.body.classList.contains('aisel-print-ready'))return;
    const {record}=adapter.state(), order=record?.initialOrder;
    const memo=byId('sheet').querySelector('.print-materials-value');
    if(memo&&order){const line=['발주 수량 · 총 '+order.totalQty+'장',...compactRows(order)].join('\n');memo.textContent=[memo.textContent,line].filter(Boolean).join('\n\n');}
  });
  root.addEventListener('afterprint',()=>placeFabric());
  root.matchMedia('print').addEventListener('change',event=>placeFabric(event.matches));
  paint();
})(window);
