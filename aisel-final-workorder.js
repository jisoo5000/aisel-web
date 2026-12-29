(function finalWorkorder(root){
  'use strict';
  // The preview is a scaled view of the print sheet, never a separate mobile layout.
  const css=`
    @page{size:A4 portrait;margin:10mm}
    *{box-sizing:border-box}
    html,body{margin:0;color:#151515;background:white;font:11.5pt/1.35 "Malgun Gothic","Apple SD Gothic Neo",sans-serif;
      -webkit-text-size-adjust:100%;text-size-adjust:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .sheet{width:190mm;height:272mm;break-inside:avoid;position:relative}
    main{display:flex;flex-direction:column;width:100%;height:100%;border:1.5pt solid;transform-origin:0 0;
      overflow-wrap:anywhere;word-break:keep-all;font-variant-numeric:tabular-nums}
    header,.meta,.pair{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));flex:none}
    header{align-items:center;padding:1.6mm 3mm;text-align:center;border-bottom:1.5pt solid}
    h1,h2,h3,p{margin:0}h1{font-size:15pt;letter-spacing:.05em}header strong{font-size:14pt;text-align:left}
    header strong:last-child{text-align:right}small{font-size:10pt;color:#444}
    .meta{font-size:10.5pt}.meta>div{padding:2.1mm;display:grid;grid-template-columns:auto minmax(0,1fr);gap:1.5mm;align-items:center}
    .meta span{border:.65pt solid #777;border-radius:1.8pt;padding:.7mm 1.1mm;white-space:pre-wrap}
    .meta>div+div,section+section{border-left:1pt solid}
    .pair{grid-template-columns:repeat(2,minmax(0,1fr));border-top:1pt solid;flex:39 0 0%}
    .pair:last-child{flex-grow:61}
    section{padding:2.4mm 3mm;min-width:0}
    .art{display:flex;flex-direction:column;padding:2.4mm 1.5mm 1.5mm}.art h2{margin-left:1.5mm}
    .drawing{position:relative;flex:1;min-height:55mm}.drawing img{position:absolute;width:100%;height:100%;object-fit:contain;inset:0}
    h2{font-size:12pt;margin-bottom:1.8mm}h3{font-size:11.5pt;margin:1.5mm 0 .8mm}
    p{white-space:pre-wrap;margin-top:1mm}p b{margin-right:1.5mm}
    table{border-collapse:collapse;table-layout:fixed;width:100%;margin:1mm 0 1.6mm;line-height:1.3}
    th,td{white-space:pre-wrap;border:1pt solid #181818;text-align:center;padding:.65mm .9mm}
    th,.spec td:first-child{background:#edf2fa;font-weight:700}
    .spec :is(td,th):first-child{width:25%;text-align:left}.spec.wide{font-size:10pt}.spec.wide th{font-size:9.5pt;word-break:normal}.spec.wide :is(th,td){padding-inline:.45mm}
    .spec.wide :is(th,td):first-child{width:22%}
    .spec.wide td:not(:first-child){font-family:Arial,"Malgun Gothic","Apple SD Gothic Neo",sans-serif}
    .spec.wide td.unit-value{font-size:9.5pt;letter-spacing:-.02em}
    .cost th:first-child{width:28%}.cost th:nth-child(3){width:19%}.cost td:not(:first-child){text-align:right}
    .total td{font-size:12pt;font-weight:bold;background:#edf2fa;padding:1.4mm 1mm}
    .total td:first-child{text-align:left}.total td:last-child{color:#1c4677}
    .orders{border-top:1px solid #888;margin-top:2mm}.orders p{margin-top:.6mm}
    .compact section{padding:1.5mm 2mm}.compact h2,.compact h3{margin:.5mm 0}
    .compact p{margin-top:.4mm;line-height:1.25}
    .compact table{margin:.6mm 0;line-height:1.2}.compact :is(td,th){padding-block:.4mm}
    .compact .meta>div{padding:1.5mm;gap:1mm}
    .compact .drawing{min-height:48mm}
    /* Keep the text size for long orders by using available space on either side. */
    .stack .columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));border-top:1pt solid;flex:auto}
    .stack .columns>div{display:flex;flex-direction:column;min-width:0}
    .stack .columns>div+div{border-left:1pt solid}
    .stack section+section{border-left:0;border-top:1pt solid}
    .stack .art{flex:1}
    @media screen{
      html{background:#e9e9e9;overflow:hidden}
      body{position:absolute;top:0;left:50%;width:210mm;height:297mm;padding:10mm;
        transform-origin:top center;transform:translateX(-50%) scale(var(--preview,1))}
      html.read-large{overflow:auto;overscroll-behavior:contain}
      html.read-large body{left:0;transform-origin:top left;transform:scale(var(--read-scale,1))}
    }
    @media print{.sheet{overflow:hidden}}
  `;
  // Give each row its natural minimum first. For unusually dense orders
  // increase the virtual sheet size and scale both dimensions together.
  function fit(doc){
    const main=doc.querySelector('main');
    function fits(scale){
      main.style.width=main.style.height=(100/scale)+'%';
      main.style.transform='scale('+scale+')';
      return main.scrollHeight<=main.clientHeight&&main.scrollWidth<=main.clientWidth;
    }
    if(!fits(1))main.classList.add('compact');
    if(!fits(1)){
      const [top,bottom]=main.querySelectorAll('.pair');
      const wrap=doc.createElement('div');wrap.className='columns';
      for(let i=0;i<2;i++){
        const col=doc.createElement('div');
        col.append(top.firstElementChild,bottom.firstElementChild);
        wrap.append(col);
      }
      top.replaceWith(wrap);bottom.remove();main.classList.add('stack');
    }
    let paperScale=1;
    if(!fits(1)){
      let lo=0,hi=1;
      for(let i=0;i<10;i++){
        const mid=(lo+hi)/2;
        if(fits(mid))lo=mid;else hi=mid;
      }
      paperScale=lo*.99;
      if(!lo||!fits(paperScale))throw Error('내용을 한 장에 맞추지 못했습니다. 입력 내용을 확인해주세요.');
    }
    const win=doc.defaultView;
    const resize=()=>doc.body.style.setProperty('--preview',Math.min(1,
      win.innerWidth/Math.ceil(210*96/25.4),win.innerHeight/Math.ceil(297*96/25.4)));
    resize();
    doc.body.style.setProperty('--read-scale',String(1.15/paperScale));
    win.addEventListener('resize',resize);
  }
  function render(doc,m){
    doc.documentElement.lang='ko';
    doc.title=m.code+'_최종작업지시서_'+m.date.replace(/\D/g,'').slice(-6);
    const el=(tag,text)=>{
      const node=doc.createElement(tag);
      if(text!==undefined)node.textContent=text;
      return node;
    };
    const value=text=>String(text??'').trim()||'미입력';
    function row(parent,values,headers=false){
      const tr=el('tr');
      for(const v of values)tr.append(el(headers?'th':'td',value(v)));
      parent.append(tr);
      return tr;
    }
    function table(labels,rows,cls=''){
      const t=el('table'),head=el('thead'),body=el('tbody');t.className=cls;
      row(head,labels,true);
      rows.forEach(values=>row(body,values));t.append(head,body);
      return t;
    }
    doc.head.replaceChildren(el('title',doc.title),el('style',css));
    const sheet=el('div'),main=el('main'),header=el('header'),meta=el('div');
    sheet.className='sheet';meta.className='meta';sheet.append(main);doc.body.replaceChildren(sheet);
    const date=s=>String(s||'').replace(/-/g,'.');
    const modified=root.document.getElementById('manualModifiedDate')?.value||
      ['myy','mmm','mdd'].map(id=>root.document.getElementById(id)?.value).filter(Boolean).join('.');
    const stamp=el('strong');
    if(modified)stamp.append(el('small','수정　'),date(modified));
    header.append(el('strong',date(m.date)),el('h1','AISEL 작업지시서'),stamp);
    main.append(header,meta);
    function fields(entries){
      const column=el('div');
      for(const [k,v] of entries)column.append(el('b',k),el('span',value(v)));
      meta.append(column);
    }
    const join=values=>values.filter(v=>v!=null&&v!=='').join(' · ');
    const fabric=([title,supplier,name,width,blend,color])=>[
      join([title,supplier,name,width&&String(width).replace(/\s*(?:인치|inch(?:es)?|["″”])\s*$/i,'')+'인치']),blend,color
    ];
    const [cloth,blend,color]=fabric(m.fabricRows[0]||[]);
    fields([['디자이너',m.designer],['공장',join([m.factory,m.phone])]]);
    fields([['품번',m.code],['품명',m.name]]);
    fields([['원단',join([cloth,m.supplierPhone])],['혼용률',blend]]);
    function pair(a,b){
      const line=el('div');line.className='pair';main.append(line);
      return [a,b].map(title=>{
        const cell=el('section');cell.append(el('h2',title));line.append(cell);return cell;
      });
    }
    function detail(cell,label,text){
      if(!text)return;
      const p=el('p');if(label)p.append(el('b',label));p.append(text);cell.append(p);
    }
    const [art,cost]=pair('도식화','원가계산서');
    const [notes,spec]=pair('봉제·재단 주의사항 / 스와치 / 라벨','사이즈 실측표');
    const drawing=el('div');art.className='art';drawing.className='drawing';art.append(drawing);
    if(m.drawing){
      const img=el('img');img.alt='도식화';img.src=m.drawing;drawing.append(img);
    }
    for(const item of m.costs){
      cost.append(el('h3',item.size));
      const t=table(['항목','적용 단가','수량','금액'],item.rows,'cost');
      const total=el('tr'),label=el('td','제조원가');
      total.className='total';label.colSpan=3;total.append(label,el('td',item.total));t.tBodies[0].append(total);cost.append(t);
    }
    detail(cost,'판매가',m.retail);
    detail(notes,'',m.notes);
    if(m.message){
      const message=el('p');message.append(el('b','공장 전달사항'));
      if(m.messageRuns.map(part=>part.text).join('')===m.message){
        for(const part of m.messageRuns){
          const span=el('span',part.text);
          span.style.color=({red:'#aa3339',blue:'#365c86'})[part.color]||'inherit';message.append(span);
        }
      }else message.append(m.message);
      notes.append(message);
    }
    notes.append(el('h3','원단 및 혼용률'));
    detail(notes,'제품 컬러',m.colors);
    detail(notes,'원단 컬러',color);
    for(const row of m.fabricRows.slice(1))detail(notes,'',join(fabric(row)));
    detail(notes,'',m.fabricNotes);
    detail(notes,'요척',m.usage);
    detail(notes,'부자재',m.supplies);
    detail(notes,'스와치',m.swatches);
    const orders=el('div');orders.className='orders';notes.append(orders);
    if(!m.orders.length)orders.append(el('h3','확정 발주 수량 미입력'));
    for(const order of m.orders){
      const items=order.items||[],groups=new Map();
      const total=order.totalQty??items.reduce((sum,i)=>sum+Number(i.qty||0),0);
      orders.append(el('h3',order.name+' · '+(items.length?'총 '+total+'장':'수량 미입력')));
      for(const i of items){
        if(!groups.has(i.color))groups.set(i.color,[]);
        groups.get(i.color).push(join([i.size,i.qty+'장']));
      }
      for(const [c,qty] of groups)detail(orders,c,qty.join(' / '));
    }
    const schedule=m.schedule.filter(([,a,b])=>a||b);
    if(schedule.length)notes.append(table(['구분','예정일','실제일'],schedule));
    const rows=m.measures.filter(r=>r.values.some(v=>String(v??'').trim().replace(/^[-–—−]+$/,'')));
    if(!rows.length)spec.append(el('p','실측 미입력'));
    for(let start=0;start<m.columns.length;start+=6){
      const names=m.columns.slice(start,start+6).map((name,i)=>name||String(start+i+1)+'번');
      const measurements=table(['부위 ('+m.unit+')',...names],rows.map(r=>[
        r.part,...names.map((_,i)=>String(r.values[start+i]??'').trim()||'—')
      ]),names.length>=5?'spec wide':'spec');
      for(const cell of measurements.querySelectorAll('td:not(:first-child)')){
        if(/\d\s*(mm|cm|inch)$/i.test(cell.textContent))cell.className='unit-value';
      }
      spec.append(measurements);
    }
    return drawing.querySelector('img');
  }
  let active;
  function close(){active?.remove();active=null;}
  async function open({prepare,isCurrent,autoPrint}){
    close();
    const doc=root.document,dialog=doc.createElement('dialog'),bar=doc.createElement('div'),title=doc.createElement('strong'),print=doc.createElement('button'),dismiss=doc.createElement('button'),frame=doc.createElement('iframe'),status=doc.createElement('p');
    dialog.setAttribute('aria-label','PDF 인쇄');dialog.style.cssText='background:#fff;color:#302d30;border:1px solid #d9d6d8;border-radius:8px;padding:0;width:min(960px,96vw);max-width:96vw;max-height:94dvh;';
    const zoom=doc.createElement('button');
    bar.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:5px;padding:6px;font-size:14px;border-bottom:1px solid #ddd;background:white';title.style.marginRight='auto';title.textContent=root.innerWidth<390?'원가 포함':'A4 한 장 · 원가 포함';
    for(const button of [zoom,print,dismiss]){button.type='button';button.style.cssText='width:auto;min-width:44px;min-height:42px;white-space:nowrap;padding:6px;color:#28252a;background:#f6f3f4;border:1px solid #ded9dc;border-radius:5px;font:inherit;cursor:pointer';}
    print.style.cssText+='background:#55323d;color:white;border-color:#55323d';
    zoom.textContent='확대';zoom.disabled=true;zoom.setAttribute('aria-pressed','false');
    zoom.onclick=()=>{
      const large=frame.contentDocument.documentElement.classList.toggle('read-large');
      zoom.textContent=large?'전체':'확대';zoom.setAttribute('aria-pressed',String(large));
      frame.contentWindow.scrollTo(0,0);
    };
    print.textContent='인쇄 / PDF 저장';print.disabled=true;dismiss.textContent='닫기';dismiss.onclick=close;
    status.style.cssText='margin:12px 16px';status.setAttribute('role','status');status.textContent='작업지시서를 준비하고 있습니다.';
    frame.title='최종 작업지시서 인쇄 미리보기';frame.style.cssText='display:block;border:0;width:100%;height:min(82dvh,135vw,calc(94dvh - 62px));background:#fff';frame.hidden=true;
    bar.append(title,zoom,print,dismiss);dialog.append(bar,status,frame);doc.body.append(dialog);active=dialog;
    dialog.addEventListener('close',()=>{if(active===dialog)close();});
    if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
    const live=()=>active===dialog&&isCurrent();
    const uid=root.AiselAccess?.session?.uid;
    let printInfo;
    function printSheet(){
      if(!live()){close();return;}
      const target=frame.contentWindow;
      target.focus();
      // Some embedded browsers skip beforeprint for an iframe. Record one
      // request, never a claim that printing or saving the PDF succeeded.
      let reported=false;
      function report(){
        if(reported)return;
        try{
          if(!uid||!printInfo?.code||!live()||uid!==root.AiselAccess?.session?.uid)return;
          reported=true;
          root.dispatchEvent(new CustomEvent('aisel-design-committed',{detail:{kind:'pdf',uid,...printInfo}}));
        }catch{/* Activity reporting must never interrupt printing. */}
      }
      target.addEventListener('beforeprint',report,{once:true});
      try{target.print();report();}
      finally{target.removeEventListener('beforeprint',report);}
    }
    print.onclick=printSheet;
    try{
      const data=await prepare();
      if(!live()){if(active===dialog)close();return;}
      const image=render(frame.contentDocument,data);if(image)await image.decode();
      await frame.contentDocument.fonts?.ready;
      if(!live()){if(active===dialog)close();return;}
      printInfo={code:data.code,name:data.name||data.code};
      frame.hidden=false;status.hidden=true;fit(frame.contentDocument);print.disabled=false;zoom.disabled=false;
      if(autoPrint)root.requestAnimationFrame(()=>root.requestAnimationFrame(()=>{if(live())printSheet();}));
    }catch(error){
      if(active===dialog){status.hidden=false;status.textContent=error.message||'인쇄 미리보기를 열지 못했습니다.';frame.remove();}
    }
  }
  root.addEventListener('aisel-workorder-detached',close);root.addEventListener('aisel-session-change',close);root.addEventListener('pagehide',close);
  root.AiselFinalWorkorder={open};
})(window);
