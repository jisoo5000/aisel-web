(function(root){
  'use strict';
  const day=86400000;
  function dateOf(record,fallback){
    const at=Number(record.createdAt);
    return at>0&&Number.isFinite(new Date(at+9*3600000).getTime())?new Date(at+9*3600000).toISOString().slice(0,10):fallback;
  }
  function week(date){
    if(!date)return {key:'',title:'등록일 미확인',range:''};
    const at=Date.parse(date+'T00:00:00Z'),offset=(new Date(at).getUTCDay()+6)%7;
    const monday=at-offset*day,thursday=new Date(monday+3*day);
    const short=t=>{const d=new Date(t);return (d.getUTCMonth()+1)+'.'+d.getUTCDate();};
    return {key:new Date(monday).toISOString().slice(0,10),title:(thursday.getUTCMonth()+1)+'월 '+Math.ceil(thursday.getUTCDate()/7)+'주차',range:short(monday)+'–'+short(monday+6*day)};
  }
  const designer=record=>String(record.designer||record.currentAssigneeName||'').trim()||'담당자 미지정';
  function displayName(name){return name==='So lo'?'대표':name;}
  function missing(st){
    if(st.status==='drop')return [];
    return [['pumMyeong','품명'],['factory','공장'],['fabricNameField','원단명'],['blend','혼용률']].filter(([key])=>!String(st[key]||'').trim()).map(([,name])=>name);
  }
  function grouped(entries,{fallback,people,today,includeCurrent}){
    const weeks=new Map(),todayWeek=week(today);
    function get(w){
      if(!weeks.has(w.key))weeks.set(w.key,{...w,count:0,groups:new Map(people.map(name=>[name,[]]))});
      return weeks.get(w.key);
    }
    if(includeCurrent)get(todayWeek);
    for(const pair of entries){
      const st=pair[1],w=get(week(dateOf(st,fallback(st)))),name=designer(st);
      if(!w.groups.has(name))w.groups.set(name,[]);
      w.groups.get(name).push(pair);w.count++;
    }
    return [...weeks.values()].sort((a,b)=>b.key.localeCompare(a.key));
  }
  function render(grid,weeks,visibleCount,makeCard){
    const d=grid.ownerDocument;
    const header=(cls,title)=>{const el=d.createElement('div');el.className=cls;el.textContent=title;grid.append(el);return el;};
    let shown=0;
    for(const w of weeks){
      if(shown>=visibleCount&&shown>0)break;
      const heading=header('wo-week-title',w.title+' · '+w.count+'건');
      if(w.range){const dates=d.createElement('small');dates.textContent=w.range;heading.append(dates);}
      for(const [name,rows] of w.groups){
        if(rows.length&&shown>=visibleCount)break;
        header('wo-designer-title',displayName(name)+' · '+rows.length+'건');
        for(const pair of rows){if(shown>=visibleCount)break;makeCard(pair,shown++);}
      }
    }
  }
  function orderRows(initial,reorders){
    const out=[];
    for(const [key,o] of [['initialOrder',initial],...Object.entries(reorders||{}).filter(([k])=>/^r[1-9]\d*$/.test(k))]){
      if(!o||typeof o!=='object')continue;
      const amended=root.AiselOrderHistory?.effective(o)||o.amendment||o;
      const qty=Number(amended.totalQty)||0;
      out.push({key,label:key==='initialOrder'?'초도':'리오더 '+key.slice(1),at:Number(o.createdAt)||0,qty,state:String(o.transport||'')});
    }
    return out;
  }
  // Fetch only order receipts, without reading workorder drawings or the design sheets.
  function ledger(host,button,{items,read,open,scope}){
    let generation=0,cache=new Map(),account=null;
    function reset(){generation++;cache.clear();account=null;host.hidden=true;host.replaceChildren();button.setAttribute('aria-expanded','false');}
    async function show(){
      const token=++generation,uid=scope();if(!uid){reset();return;}
      if(uid!==account)cache.clear();account=uid;
      const records=Object.entries(items()),queue=records.slice(),rows=[];let failed=0;
      host.replaceChildren();host.hidden=false;host.textContent='발주 내역을 불러오는 중…';button.setAttribute('aria-expanded','true');
      async function worker(){
        while(queue.length&&generation===token&&scope()===uid){
          const [code,st]=queue.shift(),version=String(st.updatedAt||'');
          try{
            let orders=cache.get(code);
            if(!orders||orders.version!==version){
              const [first,more]=await Promise.all([read(code,'initialOrder'),read(code,'reorders')]);
              if(generation!==token||scope()!==uid)return;
              orders={version,events:orderRows(first,more)};cache.set(code,orders);
            }
            for(const e of orders.events)rows.push({...e,code,st});
            if(!orders.events.length&&st.status==='order')rows.push({code,st,key:'legacy',label:'발주',at:0,qty:null,state:'unconfirmed'});
          }catch{failed++;}
        }
      }
      await Promise.all(Array.from({length:4},worker));
      if(generation!==token||scope()!==uid)return;
      host.replaceChildren();
      const d=host.ownerDocument,title=d.createElement('strong');
      const first=rows.filter(r=>r.key==='initialOrder').length;
      const legacy=rows.filter(r=>r.key==='legacy').length;
      title.textContent='발주 현황 · 초도 '+first+'건 · 리오더 '+(rows.length-first-legacy)+'건'+(legacy?' · 수량 미기록 '+legacy+'건':'');host.append(title);
      for(const r of rows.sort((a,b)=>b.at-a.at||a.code.localeCompare(b.code)||a.key.localeCompare(b.key,undefined,{numeric:true}))){
        const line=d.createElement('button');line.type='button';line.className='wo-ledger-row';
        const date=dateOf({createdAt:r.at},'날짜 미기록');
        line.textContent=date+'　'+displayName(designer(r.st))+'　'+(r.st.pumMyeong||r.code)+'　'+r.label+' · '+(r.qty===null?'수량 미기록':r.qty+'장')+(r.key==='legacy'?'':r.state==='confirmed'?' · 시트 반영 완료':' · 시트 반영 확인 중');
        line.onclick=()=>open(r.code);host.append(line);
      }
      if(failed){const retry=d.createElement('button');retry.type='button';retry.textContent=failed+'개 품번 조회 실패 · 다시 확인';retry.onclick=show;host.append(retry);}
    }
    button.onclick=()=>host.hidden?show():reset();
    return {reset,refresh(){if(!host.hidden)void show();}};
  }
  root.AiselWeeklyWorkorders={dateOf,week,designer,missing,grouped,render,ledger,orderRows};
})(window);
