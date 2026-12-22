// Workorders and the scoped sample switch use a server projection, never the editor or its local drafts.
(function () {
  'use strict';
  const root = document.createElement('section');
  root.id = 'retailWorkorders';
  root.hidden = true;
  root.className = 'noprint';
  root.setAttribute('aria-label','작업지시서 조회');
  const style=document.createElement('style');
  style.textContent="#retailWorkorders{box-sizing:border-box;max-width:860px;margin:16px auto;padding:0 16px;color:var(--ink,#283241)}\n#retailWorkorders[hidden]{display:none!important}#retailWorkorders input{box-sizing:border-box;width:100%;padding:10px;margin-bottom:12px}#retailWorkorders .retail-list{display:grid;gap:5px}#retailWorkorders .retail-list button{text-align:left;height:auto;padding:9px 12px;white-space:normal}#retailWorkorders small{display:block;color:var(--muted,#596572);margin-top:3px}#retailWorkorders dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 16px}#retailWorkorders dd{margin:0;white-space:pre-wrap}#retailWorkorders table{width:100%;border-collapse:collapse}#retailWorkorders :is(th,td){border:1px solid #cbd0d5;padding:5px}#retailWorkorders img{max-width:100%;max-height:560px;object-fit:contain}\n";
  style.textContent += '@media print{html[data-staff-print] body>:not(#retailWorkorders):not(#aiselStaffPrintRoot),html[data-staff-print] body>*::before,html[data-staff-print] body>*::after{display:none!important}html[data-staff-print] body>#retailWorkorders[data-detail]:not([hidden]){display:block!important}html[data-staff-print] #retailWorkorders button{display:none!important}}';
  style.textContent += `
    #retailWorkorders .receipt-grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,198px),1fr));gap:10px;align-items:start}
    #retailWorkorders .receipt-card{min-width:0;padding:10px;border:1px solid #dce1e4;border-radius:8px;background:#fff}
    #retailWorkorders .receipt-card .receipt-open{width:100%;padding:0 0 8px;display:flex;flex-direction:column;align-items:stretch;gap:4px;border:0;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;line-height:1.5;background:transparent;color:#283241;font:inherit;font-size:14px;text-align:left}
    #retailWorkorders .receipt-card img{width:100%;height:140px;background:#faf9f7;border-radius:4px;object-fit:contain}
    #retailWorkorders .receipt-card img:not([src]){visibility:hidden}
    #retailWorkorders .receipt-card img[hidden]{display:none}
    #galleryGrid .gcard-info:has(.wo-receipt){grid-template-rows:auto;grid-auto-rows:auto;height:auto}
    :is(#retailWorkorders,#galleryGrid) .wo-receipt{margin:4px 0;min-width:0}
    :is(#retailWorkorders,#galleryGrid) .wo-receipt-choice{display:grid;grid-template-columns:1fr 1fr;padding:2px;background:#f1f2f3;border-radius:7px;gap:2px}
    :is(#retailWorkorders,#galleryGrid) .wo-receipt .wo-receipt-option{display:block;text-align:center;min-width:0;min-height:34px;height:auto;padding:5px 0;margin:0;line-height:1.3;border:0;border-radius:5px;background:transparent;font:inherit;font-size:13px;color:#515c66;cursor:pointer;white-space:nowrap}
    :is(#retailWorkorders,#galleryGrid) .wo-receipt .wo-receipt-option[aria-pressed=true]{background:#364151;color:white;opacity:1;cursor:default;font-weight:600}
    :is(#retailWorkorders,#galleryGrid) .wo-receipt .wo-receipt-option:last-child[aria-pressed=true]{background:#256453}
    :is(#retailWorkorders,#galleryGrid) .wo-receipt-note{font-size:12px;color:#85433c;white-space:normal}
    :is(#retailWorkorders,#galleryGrid) .wo-receipt-note button{font:inherit;border:0;background:transparent;padding:4px;text-decoration:underline}
    @media(max-width:500px){#retailWorkorders .receipt-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#retailWorkorders .receipt-card img{height:104px}}
    @media print{.wo-receipt{display:none!important}}
    #retailWorkorders .retail-drawing{margin:14px 0 10px;border:1px solid #cfd3d5;color:#34383b;background:#fff;break-inside:avoid}
    #retailWorkorders .retail-drawing h3{margin:0;padding:8px 12px;font-family:inherit;font-weight:600;font-size:14px;line-height:1.4;border-bottom:1px solid #e2e4e4}
    #retailWorkorders .retail-drawing img{display:block;width:100%;max-width:100%;height:clamp(220px,42vh,440px);object-fit:contain;padding:10px;box-sizing:border-box}
    #retailWorkorders .retail-drawing .drawing-empty{padding:35px 10px;margin:0;text-align:center;color:#63696b}
    @media print{#retailWorkorders .retail-drawing img{height:70mm}}
  `;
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
  const requests=new Map();
  function readOnce(access,uid,action,payload){
    const key=JSON.stringify([uid,action,payload]);
    if(requests.has(key))return requests.get(key);
    const task=access.request(action,payload).finally(()=>{if(requests.get(key)===task)requests.delete(key);});
    requests.set(key,task);
    return task;
  }
  function resetPrint(){delete root.dataset.detail;}
  function clear() { images?.disconnect();images=null;
    resetPrint();
    ++generation; identity=''; cache=null; search=''; requests.clear();root.hidden=true; root.replaceChildren();
  }
  function hide() { images?.disconnect();images=null; resetPrint(); ++generation; root.hidden=true; root.replaceChildren(); }
  function valid(id,uid) {
    return generation===id && identity===uid && window.AiselAccess?.session?.uid===uid &&
      window.AiselAccess.allowed('retailOrders') && window.AiselAuth?.currentUser()?.uid===uid;
  }
  window.addEventListener('aisel-access-change',()=>{
    const retail=window.AiselAccess?.allowed('retailOrders');
    document.documentElement.toggleAttribute('data-staff-print', !!retail);
    const access=window.AiselAccess;
    if (!access?.allowed('retailOrders') || identity && identity!==access.session?.uid) clear();
  });
  window.addEventListener('aisel-session-change',clear);
  const pending=new Set();
  function receiptControl(item,isCurrent,saved,reload) {
    const wrap=el('div'), group=el('div'), note=el('div');
    wrap.className='wo-receipt';group.className='wo-receipt-choice';note.className='wo-receipt-note';
    group.setAttribute('role','group');group.setAttribute('aria-label',(item.name||item.code)+' 샘플 수령');
    note.setAttribute('role','status');
    wrap.addEventListener('click',e=>e.stopPropagation());
    wrap.addEventListener('keydown',e=>e.stopPropagation());
    wrap.append(group,note);
    const choices=['order','sale'].map(status=>{
      const btn=button(names[status],()=>save(status));
      btn.className='wo-receipt-option';
      btn.title=status==='sale'?'샘플 수령 · 사진 합성 가능':'샘플 도착 대기';
      group.append(btn);return {btn,status};
    });
    function draw(locked=false) {
      for (const {btn,status} of choices) {
        btn.setAttribute('aria-pressed',String(status===item.status));
        btn.disabled=locked||status===item.status;
      }
    }
    async function save(to) {
      if (!isCurrent() || to===item.status || pending.has(item.code)) return;
      pending.add(item.code);draw(true);note.textContent='저장 중…';
      try {
        const result=await window.AiselAccess.request('setSampleReceipt',{
          code:item.code,from:item.status,to,version:Number(item.updatedAt)||0
        });
        if (!isCurrent()) return;
        if (result?.ok!==true||result.code!==item.code||result.status!==to||
            !Number.isSafeInteger(result.updatedAt)) throw Error('unconfirmed');
        item.status=to;item.updatedAt=result.updatedAt;
        draw();note.textContent='';saved(result);
      } catch(error) {
        if (!isCurrent()) return;
        const message=error.code==='receipt_conflict'?'변경된 내용이 있어요.':error.code==='permission_denied'?'변경 권한이 없어요.':'저장을 확인할 수 없어요.';
        note.replaceChildren(document.createTextNode(message+' '),button('다시 확인',reload));
      } finally { pending.delete(item.code); }
    }
    draw();return wrap;
  }
  function mountReceipt(card,code,st,refresh) {
    const access=window.AiselAccess, uid=access?.session?.uid;
    const current=()=>!!uid&&window.AiselAccess?.isOwner===true&&window.AiselAccess.session?.uid===uid&&window.AiselAuth?.currentUser()?.uid===uid;
    if (!current()||!['order','sale'].includes(st.status)) return;
    const item={code,name:st.pumMyeong,status:st.status,updatedAt:st.updatedAt};
    card.querySelector('.gcard-name').after(receiptControl(item,current,refresh,()=>window.location.reload()));
  }
  // Fetch only visible, compressed index images. Never request a detail to draw a list.
  let images;
  function watchImages(items,rows,id,uid) {
    images?.disconnect();
    if (!window.IntersectionObserver) return;
    const waiting=new Set(),lookup=new Map(items.map(i=>[i.code,i]));
    let busy=false;
    const observer=new IntersectionObserver(entries=>{
      for (const e of entries) {
        const key=e.target.dataset.receiptCode;
        if (e.isIntersecting) waiting.add(key);else waiting.delete(key);
      }
      drain();
    },{rootMargin:'100px'});
    images=observer;
    async function drain() {
      if (busy) return;
      busy=true;
      try {
        while (waiting.size&&valid(id,uid)&&images===observer) {
          const codes=[...waiting].slice(0,8);codes.forEach(c=>waiting.delete(c));
          const result=await readOnce(window.AiselAccess,uid,'receiptThumbs',{codes});
          if (!valid(id,uid)||images!==observer) return;
          const byCode=new Map((result.items||[]).map(x=>[x.code,x.image]));
          for (const code of codes) {
            const item=lookup.get(code),img=item?.element;
            if (!img) continue;
            observer.unobserve(img);
            item.image=byCode.get(code)||'';
            if (/^data:image\/(?:jpeg|png|webp);base64,/i.test(item.image)) img.src=item.image;
            else img.hidden=true;
          }
        }
      } catch { /* Photo service interruption must not block the status controls. */ }
      finally { busy=false; }
    }
    rows.querySelectorAll('img[data-receipt-code]:not([src])').forEach(img=>observer.observe(img));
  }
  function list(items,canChange,id,uid) {
    const input=el('input');input.type='search';input.placeholder='품명 또는 품번 검색';input.value=search;
    input.setAttribute('aria-label','품명 또는 품번 검색');
    const rows=el('div');rows.className=canChange?'retail-list receipt-grid':'retail-list';
    function filter() {
      search=input.value; const term=search.toLocaleLowerCase().replace(/\s/g,'');
      const matched=items.filter(item=>(item.name+item.code).toLocaleLowerCase().replace(/\s/g,'').includes(term));
      rows.replaceChildren(...matched.map(item=>{
        const entry=button(item.name||item.code,()=>window.AiselUnified.show('retailOrders',{code:item.code}));
        const meta=el('small',[item.code,names[item.status]||item.status].filter(Boolean).join(' · '));
        if (!canChange) {entry.append(meta);return entry;}
        const card=el('div');card.className='receipt-card';
        entry.className='receipt-open';
        if (['order','sale'].includes(item.status)) {
          const img=el('img');img.alt='';img.dataset.receiptCode=item.code;
          item.element=img;
          if (item.image) img.src=item.image;
          if (item.image===''||!window.IntersectionObserver) img.hidden=true;
          entry.prepend(img);meta.textContent=item.code;entry.append(meta);
          const control=receiptControl(item,()=>valid(id,uid),()=>filter(),()=>show());
          card.append(entry,control);
        } else {entry.append(meta);card.append(entry);}
        return card;
      }));
      if(canChange)watchImages(matched,rows,id,uid);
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
      ['담당자',item.designer],['공장',item.factory],['원단명',item.fabric],['혼용률',item.blend],
      ['컬러',item.colors.join(' · ')]]) {
      if(value) fields.append(el('dt',label),el('dd',value));
    }
    root.dataset.detail='';
    root.replaceChildren(back,button('인쇄 · PDF 저장',()=>window.print()),heading,meta,fields);
    const drawing=el('section');drawing.className='retail-drawing';drawing.setAttribute('aria-label','도식화');
    drawing.append(el('h3','도식화'));
    if(item.image){const img=el('img');img.src=item.image;img.alt=(item.name||item.code)+' 도식화';drawing.append(img);}
    else{const empty=el('p','등록된 도식화가 없습니다.');empty.className='drawing-empty';drawing.append(empty);}
    root.append(drawing);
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

  }
  async function show(code) {
    const access=window.AiselAccess, uid=access?.session?.uid;
    if (!uid || !access.allowed('retailOrders')) {clear();return;}
    if(identity!==uid)clear();
    identity=uid;resetPrint();document.documentElement.setAttribute('data-staff-print','');const id=++generation;
    root.hidden=false;const message=el('p','작업지시서를 불러오는 중입니다.');message.setAttribute('role','status');root.replaceChildren(message);
    try {
      if(code){
        const result=await readOnce(access,uid,'retailDetail',{code});
        if(valid(id,uid))detail(result.item);
        return;
      }
      {
        const items=[],seen=new Set();let after,canChange=true;
        do {
          const result=await readOnce(access,uid,'retailList',after?{after}:{});
          if(!valid(id,uid))return;
          canChange=canChange&&result.canSetSampleReceipt===true;items.push(...result.items);
          after=result.next;
          if(after&&seen.has(after))throw Error('목록을 다시 열어주세요.');
          seen.add(after);
        } while(after);
        items.sort((a,b)=>b.updatedAt-a.updatedAt||b.code.localeCompare(a.code));
        cache={at:Date.now(),items,canChange};
      }
      if(valid(id,uid))list(cache.items,cache.canChange,id,uid);
    } catch(error) {
      if(valid(id,uid)){
        message.textContent=error.code==='workorder_not_found'?'작업지시서를 찾을 수 없습니다.':'작업지시서를 불러오지 못했습니다.';
        root.replaceChildren(message,button('다시 시도',()=>show(code)),button('목록',()=>window.AiselUnified.show('retailOrders')));
      }
    }
  }
  window.AiselRetailOrders={show,hide,mountReceipt};
})();
