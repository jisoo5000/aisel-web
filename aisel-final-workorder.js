(function finalWorkorder(root){
  'use strict';
  const css=`
    @page {size:A4 portrait;margin:12mm 13mm}
    *{box-sizing:border-box}html{color:#29272a;background:#e8e7e6}body{margin:0;font:10pt/1.5 "Malgun Gothic","Apple SD Gothic Neo",sans-serif;word-break:keep-all;overflow-wrap:anywhere}
    main{max-width:210mm;margin:16px auto;padding:12mm 13mm;background:white}
    header{border-bottom:2px solid #343135;padding-bottom:7px;margin-bottom:12px}h1{margin:0;font-size:19pt;letter-spacing:-.04em}
    .product{margin:2px 0 0;color:#595459}h2{font-size:12pt;margin:16px 0 5px;break-after:avoid}h3{font-size:10pt;margin:10px 0 3px;break-after:avoid}
    table{border-spacing:0;border-collapse:collapse;width:100%;margin:0 0 6px;table-layout:fixed}thead{display:table-header-group}
    td,th{white-space:pre-wrap;border:1px solid #d1ced0;text-align:left;vertical-align:top;padding:4px 7px}
    th{color:#3c383b;background:#f4f2f2;font-weight:600}tr{break-inside:avoid}.pairs th{width:15%}.pairs td{width:35%}
    .cost td:nth-child(n+2),.cost th:nth-child(n+2),.spec td:nth-child(n+2),.spec th:nth-child(n+2){text-align:right}
    .total td{font-weight:700;background:#f5f1f2}.note{white-space:pre-wrap;margin:0;padding:5px 0;line-height:1.6}.empty{color:#666169}
    .overview.with-art{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,1fr);gap:5mm;align-items:start}.art h2{margin-top:0}.art{break-inside:avoid}.art .diagram{margin:0 auto}
    .cost-block{break-inside:avoid}.cost td,.cost th{padding-top:3px;padding-bottom:3px}.spec td,.spec th{padding-top:2px;padding-bottom:2px}
    .diagram{display:block;max-width:100%;width:auto;height:auto;max-height:58mm;object-fit:contain;margin:4px 0}
    @media screen and (max-width:670px){.overview.with-art{display:block}.art .diagram{margin:0}.art{margin:8px 0}main{margin:0;padding:16px 12px}body{font-size:9pt}th,td{padding:4px 3px}}
    @media print{html{background:white}main{margin:0;max-width:none;padding:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  `;
  const coverLayout=`
    .factory-cover{color:#111;break-after:page;font-size:10.5pt}.factory-cover table{margin:0}.factory-cover th{color:#121212;background:#fff}
    .factory-cover .fm-grid{min-height:218mm}.factory-cover .fm-left .fm-space{min-height:55mm}.factory-cover .fm-swatches{min-height:42mm}
    .factory-cover .fm-materials td{height:18mm}.factory-cover .fm-materials tr:last-child td,.factory-cover .fm-materials tr:last-child th{height:22mm}
    .factory-cover .internal-cost{width:100%;border:1.2pt solid #111;border-top:0;border-collapse:collapse;table-layout:auto}
    .factory-cover .internal-cost th,.factory-cover .internal-cost td{font-weight:600;padding:2mm 3mm;vertical-align:middle;border-bottom:0}
    .factory-cover .internal-cost th{width:14%;text-align:center}.factory-cover .internal-cost td{text-align:left;font-variant-numeric:tabular-nums}
    .factory-cover [data-ink=red]{color:#a3343b}.factory-cover [data-ink=blue]{color:#365c86}
    @media screen{.factory-cover{border-bottom:1px solid #ddd;padding-bottom:16px;margin-bottom:20px}}
  `;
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
    function pairs(rows){
      const t=el('table'),body=el('tbody');t.className='pairs';
      for(const values of rows){
        const tr=el('tr');
        values.forEach((cell,i)=>tr.append(el(i%2?'td':'th',value(cell))));body.append(tr);
      }
      t.append(body);return t;
    }
    function note(value,empty='미입력'){
      const p=el('p',value||empty);p.className='note'+(value?'':' empty');return p;
    }
    const style=el('style',css+'\n'+m.coverStyles+coverLayout);doc.head.replaceChildren(el('title',doc.title),style);
    const main=el('main'),header=el('header');doc.body.replaceChildren(main);
    const cover=doc.importNode(m.cover,true);
    cover.querySelector('h1').textContent='에이슬 메인 지시서';
    cover.querySelector('.fm-date').append(doc.createTextNode('　'+m.code));
    const strip=el('table'),body=el('tbody'),line=el('tr'),label=el('th','제조원가');
    strip.className='internal-cost';line.append(label,el('td',m.costs.map(c=>c.size.replace(/[:：]\s*$/,'')+'　'+c.total).join('　　 ')));body.append(line);strip.append(body);cover.append(strip);main.append(cover);
    header.append(el('h1','작업지시서 상세'),el('p',[m.code,m.name].filter(Boolean).join(' · ')));
    header.lastChild.className='product';main.append(header);
    const info=[['품번',m.code,'품명',m.name],['디자이너',m.designer,'공장',m.factory],['작성일',m.date,'제품 컬러',m.colors]];
    if(m.phone||m.supplierPhone)info.push(['공장 연락처',m.phone,'원단처 연락처',m.supplierPhone]);
    if(m.retail)info.push(['판매가',m.retail]);
    main.append(pairs(info));
    main.append(el('h2','원단 및 혼용률'));
    const hasTitle=m.fabricRows.some(r=>r[0]);
    main.append(table(hasTitle?['용도','원단처','원단명','폭','혼용률','원단 컬러']:['원단처','원단명','폭','혼용률','원단 컬러'],m.fabricRows.map(r=>hasTitle?r:r.slice(1))));
    if(m.fabricNotes)main.append(note(m.fabricNotes));
    main.append(table(['항목','발주 사양'],[['요척',m.usage],['부자재',m.supplies],['스와치',m.swatches]]));
    main.append(el('h2','컬러·사이즈별 발주 수량'));
    if(!m.orders.length)main.append(note('','확정 발주 수량 미입력'));
    for(const order of m.orders){
      main.append(el('h3',order.name));
      const items=order.items||[];
      if(!items.length){main.append(note('','컬러·사이즈별 수량 미입력'));continue;}
      const orderTable=table(['컬러','사이즈','수량'],items.map(i=>[i.color,i.size,i.qty+'장']));
      const total=order.totalQty??items.reduce((sum,i)=>sum+Number(i.qty||0),0);
      row(orderTable.tBodies[0],['합계','',total+'장']).className='total';
      orderTable.tBodies[0].lastChild.cells[1].textContent='';main.append(orderTable);
    }
    if(m.schedule.some(([,a,b])=>a||b))main.append(el('h2','입고·출고 일정'),table(['구분','예정일','실제일'],m.schedule.filter(([,a,b])=>a||b)));
    const message=note(m.message);
    if(m.message&&m.messageRuns.map(part=>part.text).join('')===m.message){
      message.replaceChildren();
      for(const part of m.messageRuns){const span=el('span',part.text);span.style.color=({red:'#aa3339',blue:'#365c86'})[part.color]||'inherit';message.append(span);}
    }
    main.append(el('h2','봉제·재단 주의사항 / 스와치 / 라벨'),note(m.notes),el('h2','공장 전달사항'),message);
    main.append(el('h2','원가계산서'));
    for(const sheet of m.costs){
      const t=table(['항목','적용 단가','수량','금액'],sheet.rows,'cost');
      const tr=el('tr'),label=el('td','제조원가');tr.className='total';label.colSpan=3;tr.append(label,el('td',sheet.total));t.tBodies[0].append(tr);
      const block=el('section');block.className='cost-block';block.append(el('h3',sheet.size),t);main.append(block);
    }
    main.append(el('h2','사이즈 실측표'));
    const cols=m.columns.length?m.columns:['1번 사이즈','2번 사이즈'];
    if(!m.measures.some(r=>r.values.some(v=>v&&!/^[-–—−]+$/.test(v))))main.append(note('','실측 미입력'));
    for(let start=0;start<cols.length;start+=6){
      const names=cols.slice(start,start+6).map((name,i)=>name||String(start+i+1)+'번');
      main.append(table(['부위 ('+m.unit+')',...names],m.measures.filter(r=>r.part||r.values.some(Boolean)).map(r=>[r.part,...names.map((_,i)=>r.values[start+i]||'—')]),'spec'));
    }
    return cover.querySelector('.fm-space img');
  }
  let active;
  function close(){active?.remove();active=null;}
  async function open({prepare,isCurrent,autoPrint}){
    close();
    const doc=root.document,dialog=doc.createElement('dialog'),bar=doc.createElement('div'),title=doc.createElement('strong'),print=doc.createElement('button'),dismiss=doc.createElement('button'),frame=doc.createElement('iframe'),status=doc.createElement('p');
    dialog.setAttribute('aria-label','PDF 인쇄');dialog.style.cssText='background:#fff;color:#302d30;border:1px solid #d9d6d8;border-radius:8px;padding:0;width:min(960px,96vw);max-width:96vw;max-height:94dvh;';
    bar.style.cssText='display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid #ddd;background:white';title.style.marginRight='auto';title.textContent='에이슬 PDF · 원가 포함';
    for(const button of [print,dismiss]){button.type='button';button.style.cssText='width:auto;min-width:54px;padding:6px 12px;color:#383438;background:#f6f3f4;border:1px solid #ded9dc;border-radius:5px;font:inherit;cursor:pointer';}
    print.textContent='인쇄 / PDF 저장';print.disabled=true;dismiss.textContent='닫기';dismiss.onclick=close;
    status.style.cssText='margin:12px 16px';status.setAttribute('role','status');status.textContent='작업지시서를 준비하고 있습니다.';
    frame.title='최종 작업지시서 인쇄 미리보기';frame.style.cssText='display:block;border:0;width:100%;height:76dvh;background:#fff';frame.hidden=true;
    bar.append(title,print,dismiss);dialog.append(bar,status,frame);doc.body.append(dialog);active=dialog;
    dialog.addEventListener('close',()=>{if(active===dialog)close();});
    if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
    const live=()=>active===dialog&&isCurrent();
    function printSheet(){if(!live()){close();return;}frame.contentWindow.focus();frame.contentWindow.print();}
    print.onclick=printSheet;
    try{
      const data=await prepare();
      if(!live()){if(active===dialog)close();return;}
      const image=render(frame.contentDocument,data);if(image)await image.decode();
      await frame.contentDocument.fonts?.ready;
      if(!live()){if(active===dialog)close();return;}
      frame.hidden=false;status.hidden=true;print.disabled=false;
      if(autoPrint)root.requestAnimationFrame(()=>root.requestAnimationFrame(()=>{if(live())printSheet();}));
    }catch(error){
      if(active===dialog){status.hidden=false;status.textContent=error.message||'인쇄 미리보기를 열지 못했습니다.';frame.remove();}
    }
  }
  root.addEventListener('aisel-workorder-detached',close);root.addEventListener('aisel-session-change',close);root.addEventListener('pagehide',close);
  root.AiselFinalWorkorder={open};
})(window);
