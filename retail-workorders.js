// Read-only workorders use a server projection, never the editor or its local drafts.
(function () {
  'use strict';
  const root = document.createElement('section');
  root.id = 'retailWorkorders';
  root.hidden = true;
  root.className = 'noprint';
  root.setAttribute('aria-label','작업지시서 조회');
  const style=document.createElement('style');
  style.textContent="#retailWorkorders{box-sizing:border-box;max-width:860px;margin:16px auto;padding:0 16px;color:var(--ink,#283241)}\n#retailWorkorders[hidden]{display:none!important}#retailWorkorders input{box-sizing:border-box;width:100%;padding:10px;margin-bottom:12px}#retailWorkorders .retail-list{display:grid;gap:5px}#retailWorkorders .retail-list button{text-align:left;height:auto;padding:9px 12px;white-space:normal}#retailWorkorders small{display:block;color:var(--muted,#596572);margin-top:3px}#retailWorkorders dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 16px}#retailWorkorders dd{margin:0;white-space:pre-wrap}#retailWorkorders table{width:100%;border-collapse:collapse}#retailWorkorders :is(th,td){border:1px solid #cbd0d5;padding:5px}#retailWorkorders img{max-width:100%;max-height:560px;object-fit:contain}\n";
  document.head.append(style);
  document.getElementById('appBrandHeader').after(root);
  function el(tag, value) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    return node;
  }
  function button(label, click) {
    const node = el('button',label); node.type='button'; node.className='btn ghost';
    node.addEventListener('click',click); return node;
  }
  const names={planned:'샘플중',samplemgmt:'샘플중',sampling:'샘플중',resampling:'재샘플',order:'발주',pdp:'PDP',sale:'판매',drop:'드롭'};
  let generation=0, identity='', cache=null, search='';
  function clear() {
    ++generation; identity=''; cache=null; search=''; root.hidden=true; root.replaceChildren();
  }
  function hide() { ++generation; root.hidden=true; root.replaceChildren(); }
  function valid(id,uid) {
    return generation===id && identity===uid && window.AiselAccess?.session?.uid===uid &&
      window.AiselAccess.allowed('retailOrders') && window.AiselAuth?.currentUser()?.uid===uid;
  }
  window.addEventListener('aisel-access-change',()=>{
    const access=window.AiselAccess;
    if (!access?.allowed('retailOrders') || identity && identity!==access.session?.uid) clear();
  });
  window.addEventListener('aisel-session-change',clear);
  function list(items) {
    const input=el('input');input.type='search';input.placeholder='품명 또는 품번 검색';input.value=search;
    input.setAttribute('aria-label','품명 또는 품번 검색');
    const rows=el('div');rows.className='retail-list';
    function filter() {
      search=input.value; const term=search.toLocaleLowerCase().replace(/\s/g,'');
      const matched=items.filter(item=>(item.name+item.code).toLocaleLowerCase().replace(/\s/g,'').includes(term));
      rows.replaceChildren(...matched.map(item=>{
        const entry=button(item.name||item.code,()=>window.AiselUnified.show('retailOrders',{code:item.code}));
        const meta=el('small',[item.code,names[item.status]||item.status].filter(Boolean).join(' · '));
        entry.append(meta);return entry;
      }));
      if (!matched.length) rows.append(el('p','표시할 작업지시서가 없습니다.'));
    }
    input.addEventListener('input',filter);root.replaceChildren(input,rows);filter();
  }
  function detail(item) {
    const back=button('목록',()=>window.AiselUnified.show('retailOrders'));
    const heading=el('h2',item.name||item.code);
    const meta=el('p',[item.code,names[item.status]||item.status].filter(Boolean).join(' · '));
    const fields=el('dl');
    for(const [label,value] of [
      ['판매가',item.salePrice===null?'미확정':item.salePrice.toLocaleString('ko-KR')+'원'],
      ['담당자',item.designer],['공장',item.factory],['원단명',item.fabric],['혼용률',item.blend],
      ['컬러',item.colors.join(' · ')],['봉제·재단 주의사항',item.instructions]]) {
      if(value) fields.append(el('dt',label),el('dd',value));
    }
    root.replaceChildren(back,heading,meta,fields);
    if(item.image){const img=el('img');img.src=item.image;img.alt='작업지시서 도식화';root.append(img);}
    const sizes=item.measurements;
    if(sizes.rows.length){
      const table=el('table'),head=table.createTHead().insertRow();
      for(const label of ['부위',...sizes.columns])head.append(el('th',label));
      const body=table.createTBody();
      for(const row of sizes.rows){
        const tr=body.insertRow();tr.append(el('th',row.part));
        for(const value of row.values)tr.append(el('td',value||'—'));
      }
      root.append(el('h3','사이즈'),table);
    }
    if(item.revisions.length){
      root.append(el('h3','수정사항'));
      for(const change of item.revisions)root.append(el('p',[change.date,change.note].filter(Boolean).join(' · ')));
    }
  }
  async function show(code) {
    const access=window.AiselAccess, uid=access?.session?.uid;
    if (!uid || !access.allowed('retailOrders')) {clear();return;}
    if(identity!==uid)clear();
    identity=uid;const id=++generation;
    root.hidden=false;const message=el('p','작업지시서를 불러오는 중입니다.');message.setAttribute('role','status');root.replaceChildren(message);
    try {
      if(code){
        const result=await access.request('retailDetail',{code});
        if(valid(id,uid))detail(result.item);
        return;
      }
      if(!cache||Date.now()-cache.at>60000){
        const items=[],seen=new Set();let after;
        do {
          const result=await access.request('retailList',after?{after}:{});
          if(!valid(id,uid))return;
          items.push(...result.items);
          after=result.next;
          if(after&&seen.has(after))throw Error('목록을 다시 열어주세요.');
          seen.add(after);
        } while(after);
        items.sort((a,b)=>b.updatedAt-a.updatedAt||b.code.localeCompare(a.code));
        cache={at:Date.now(),items};
      }
      if(valid(id,uid))list(cache.items);
    } catch(error) {
      if(valid(id,uid)){
        message.textContent=error.code==='workorder_not_found'?'작업지시서를 찾을 수 없습니다.':'작업지시서를 불러오지 못했습니다.';
        root.replaceChildren(message,button('다시 시도',()=>show(code)),button('목록',()=>window.AiselUnified.show('retailOrders')));
      }
    }
  }
  window.AiselRetailOrders={show,hide};
})();
