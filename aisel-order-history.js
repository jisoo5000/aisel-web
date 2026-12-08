(function(root){
  'use strict';

  function effective(order){
    const change=order?.amendment;
    if(!change || !Array.isArray(change.items))return order;
    return {...order,items:change.items,colors:change.colors,sizes:change.sizes,totalQty:change.totalQty};
  }
  function entries(record){
    const result=record?.initialOrder?[{key:'initialOrder',name:'최초 발주',order:record.initialOrder}]:[];
    for(const key of Object.keys(record?.reorders||{}).filter(k=>/^r[1-9]\d*$/.test(k)).sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)))){
      result.push({key,name:'리오더 '+key.slice(1),order:record.reorders[key]});
    }
    return result;
  }
  function version(order){
    return JSON.stringify([order?.id,order?.createdAt,order?.amendment?.revision||0,
      (effective(order)?.items||[]).map(i=>[i.color,i.size,i.qty])]);
  }
  function amend(order,expected,lines,uid,at){
    if(!order?.items?.length || version(order)!==expected)throw Error('다른 곳에서 발주 내역이 변경됐습니다. 취소한 뒤 다시 열어주세요.');
    const items=[],seen=new Set();
    const originals=effective(order).items;
    for(const line of lines){
      const color=String(line.color||'').trim(),size=String(line.size||'').trim(),text=String(line.qty??'').trim();
      if(!color || !size || color.length>60 || size.length>50 || /^[=+@-]/.test(color) || /^[=+@-]/.test(size))throw Error('각 줄의 컬러와 사이즈를 확인해주세요.');
      const key=JSON.stringify([color,size.toUpperCase()]);
      if(seen.has(key))throw Error('같은 컬러와 사이즈가 두 번 들어갔습니다.');
      seen.add(key);
      if(!/^\d+$/.test(text)||Number(text)>99999)throw Error('수량은 0부터 99,999까지 정수로 입력해주세요.');
      if(Number(text)>0){
        const base=originals.find(i=>i.color===color && i.size===size)||order.items[0];
        items.push({...base,color,size,qty:Number(text)});
      }
    }
    if(!items.length)throw Error('발주할 수량을 한 장 이상 입력해주세요.');
    if(JSON.stringify(items.map(i=>[i.color,i.size,i.qty]))===JSON.stringify(originals.map(i=>[i.color,i.size,Number(i.qty)])))return order;
    const amendment={revision:(order.amendment?.revision||0)+1,updatedAt:at,updatedBy:uid,items,
      colors:[...new Set(items.map(i=>i.color))],sizes:[...new Set(items.map(i=>i.size))],
      totalQty:items.reduce((sum,i)=>sum+i.qty,0)};
    // Keep the exact original sheet submission and its acknowledgement separate from a workorder correction.
    return {...order,amendment};
  }

  function mount(host,heading,adapter){
    const d=host.ownerDocument,make=(tag,text)=>{const e=d.createElement(tag);if(text)e.textContent=text;return e;};
    const bar=make('div'),edit=make('button','수정'),link=make('a','발주 현황표'),form=make('form');
    bar.className='order-history-tools';heading.before(bar);bar.append(heading,link,edit);
    link.href='https://docs.google.com/spreadsheets/d/1Nj3gn7oJ1q0mtTdMzE8ScPlITY9FoTweB8aTVguxoO8/edit#gid=870159575';
    link.target='_blank';link.rel='noopener noreferrer';edit.type='button';edit.setAttribute('aria-label','발주 내역 수정');
    form.className='order-amend-form';form.hidden=true;form.noValidate=true;host.append(form);
    let draft=null,saving=false;
    function close(){
      draft=null;form.hidden=true;form.replaceChildren();host.closest('#editorView')?.removeAttribute('data-amending-order');edit.setAttribute('aria-expanded','false');
    }
    function refresh(){
      const {code,record}=adapter.state(),allowed=adapter.canAmendOrder();
      link.hidden=!allowed;
      edit.hidden=!allowed || !entries(record).some(e=>e.order?.items?.length);
      if(draft && (draft.code!==code || !allowed))close();
    }
    function start(key){
      const {code,record}=adapter.state(),choices=entries(record).filter(e=>e.order?.items?.length);
      const selected=key?choices.find(e=>e.key===key):choices[choices.length-1];
      if(!selected || !adapter.canAmendOrder())return;
      const active={code,key:selected.key,expected:version(selected.order)};draft=active;
      form.replaceChildren();form.hidden=false;edit.setAttribute('aria-expanded','true');
      host.closest('#editorView')?.setAttribute('data-amending-order','');
      if(choices.length>1){
        const pick=make('select');pick.setAttribute('aria-label','수정할 발주');form.append(pick);
        for(const entry of choices){const o=make('option',entry.name);o.value=entry.key;pick.append(o);}
        pick.value=active.key;pick.onchange=()=>start(pick.value);
      }
      const table=make('table'),tr=table.createTHead().insertRow();
      for(const s of ['컬러','사이즈','수량',''])tr.append(make('th',s));
      const body=table.createTBody();form.append(table);
      function add(line={}){
        const row=body.insertRow();
        for(const [field,title] of [['color','컬러'],['size','사이즈'],['qty','수량']]){
          const input=make('input');input.setAttribute('aria-label',title);input.name=field;input.value=line[field]??'';
          if(field==='qty'){input.type='number';input.min='0';input.max='99999';input.step='1';input.inputMode='numeric';}
          else input.maxLength=field==='size'?50:60;
          row.insertCell().append(input);
        }
        const remove=make('button','×');remove.type='button';remove.setAttribute('aria-label','발주 항목 삭제');remove.onclick=()=>row.remove();row.insertCell().append(remove);
        return row;
      }
      for(const item of effective(selected.order).items)add(item);
      const actions=make('div'),more=make('button','＋ 항목'),cancel=make('button','취소'),submit=make('button','수정 저장'),message=make('span');
      actions.className='order-amend-actions';more.type=cancel.type='button';submit.type='submit';
      more.onclick=()=>add().querySelector('input').focus();
      cancel.onclick=()=>{close();edit.focus();};
      message.setAttribute('role','status');message.textContent='작업지시서에 수정 저장됩니다. 발주 시트 수량은 별도로 확인해주세요.';
      actions.append(more,cancel,submit);form.append(actions,message);
      form.onsubmit=async event=>{
        event.preventDefault();if(saving||draft!==active)return;
        const lines=Array.from(body.rows,row=>Object.fromEntries(Array.from(row.querySelectorAll('input'),i=>[i.name,i.value])));
        saving=true;const controls=[...form.elements];controls.forEach(e=>e.disabled=true);edit.disabled=true;
        try{
          await adapter.amendOrder(active,lines);
          if(draft===active){close();edit.focus();}
        }catch(error){if(draft===active)message.textContent=error.message||'수정한 수량을 저장하지 못했습니다.';}
        finally{saving=false;edit.disabled=false;controls.forEach(e=>e.disabled=false);refresh();}
      };
    }
    edit.onclick=()=>{if(!saving){if(draft)close();else start();}};
    close();refresh();return {close,refresh};
  }
  const api={effective,entries,version,amend,mount};
  root.AiselOrderHistory=api;
  if(typeof module==='object' && module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis);
