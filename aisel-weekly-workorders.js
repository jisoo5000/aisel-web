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
  function validDay(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
    const parsed = new Date(value + 'T00:00:00Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10)===value ? value : '';
  }
  function activityDate(record, fallback) {
    const stage = record.galleryStage;
    if (stage && (stage.status === record.status || (stage.status === 'order' && ['pdp','sale'].includes(record.status)))) {
      const date = validDay(stage.date) || validDay(stage.week);
      if (date) return date;
    }
    if (['order','pdp','sale'].includes(record.status)) {
      const at = record.initialOrderAt || record.initialOrder?.createdAt;
      if (at) return dateOf({createdAt:at}, fallback);
    }
    return dateOf(record, fallback);
  }
  function sampleCounts(entries, management, accepts) {
    const samples = new Map(), counts = new Map();
    const record = (code, round, date) => {
      if (validDay(date) && entries[code] && accepts(code,entries[code])) samples.set(code+'/'+round, date);
    };
    for (const row of Object.values(management || {})) {
      if (!row || row.recognized === false) continue;
      const round = !row.resample ? 'first' : {'1차재샘':'r1','2차재샘':'r2'}[row.resample];
      if (round) record(row.code, round, row.completeDate);
    }
    for (const [code, st] of Object.entries(entries)) {
      for (const [round,date] of Object.entries(st.sampleCompletions || {})) {
        if (round === 'first' || /^r[1-9]\d*$/.test(round)) record(code,round,date);
      }
    }
    for (const date of samples.values()) {
      const key = week(date).key;
      counts.set(key,(counts.get(key)||0)+1);
    }
    return counts;
  }
  function editWeek(st, fallback, save) {
    const d = root.document;
    if (d.querySelector('dialog.wo-week-edit')) return;
    const dialog = d.createElement('dialog');
    dialog.className = 'wo-week-edit';
    dialog.setAttribute('aria-label','주차 기록');
    const title = d.createElement('strong');
    title.textContent = st.pumMyeong || '주차 기록';
    dialog.append(title);
    const today = dateOf({createdAt:Date.now()}), currentWeek = week(today).key;
    const form = d.createElement('form');
    dialog.append(form);
    function field(text, input) {
      const label=d.createElement('label');
      label.append(text,input);form.append(label);
    }
    const selectedWeek=week(activityDate(st,fallback)).key || currentWeek;
    let weekSelect, orderDay;
    const savedOrderDay = st.status === 'order' && st.galleryStage?.status === 'order' ? validDay(st.galleryStage.date) : '';
    if (['order','resampling'].includes(st.status)) {
      weekSelect=d.createElement('select');
      const start=week(dateOf(st,fallback)).key || selectedWeek;
      const earliest=[start,selectedWeek,currentWeek].sort()[0];
      const latest=[selectedWeek,currentWeek].sort().pop();
      for(let at=Date.parse(latest+'T00:00:00Z');at>=Date.parse(earliest+'T00:00:00Z');at-=7*day) {
        const key=new Date(at).toISOString().slice(0,10), w=week(key), option=d.createElement('option');
        option.value=key;option.textContent=w.title+' ('+w.range+')';weekSelect.append(option);
      }
      weekSelect.value=selectedWeek;
      field('진행 주차',weekSelect);
      if (st.status === 'order') {
        orderDay=d.createElement('input');
        orderDay.type='date';orderDay.max=today;orderDay.value=savedOrderDay;
        field('발주일',orderDay);
        orderDay.onchange=()=>{
          const value=validDay(orderDay.value);
          if (!value) return;
          const w=week(value);
          if (![...weekSelect.options].some(option=>option.value===w.key)) {
            const option=d.createElement('option');option.value=w.key;option.textContent=w.title+' ('+w.range+')';weekSelect.append(option);
          }
          weekSelect.value=w.key;
        };
        weekSelect.onchange=()=>{if (orderDay.value && week(orderDay.value).key!==weekSelect.value) orderDay.value='';};
      }
    }
    const samples = st.sampleCompletions || {}, sampleInputs = new Map();
    function addRound(key) {
      const input=d.createElement('input');
      input.type='date';input.max=today;input.value=validDay(samples[key]);
      field(key==='first'?'첫 샘플 나온 날':key.slice(1)+'차 재샘플 나온 날',input);
      sampleInputs.set(key,input);
    }
    addRound('first');
    const rounds=Object.keys(samples).filter(key=>/^r[1-9]\d*$/.test(key)).sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)));
    if (st.status==='resampling' && !rounds.length) rounds.push('r1');
    rounds.forEach(addRound);
    const footer=d.createElement('div');footer.className='wo-week-buttons';
    const add=d.createElement('button');add.type='button';add.textContent='＋ 재샘플';
    add.onclick=()=>{const n=1+Math.max(0,...[...sampleInputs.keys()].filter(k=>k!=='first').map(k=>Number(k.slice(1))));addRound('r'+n);};
    const cancel=d.createElement('button');cancel.type='button';cancel.textContent='닫기';cancel.onclick=()=>dialog.close();
    const apply=d.createElement('button');apply.type='submit';apply.textContent='저장';apply.setAttribute('form','wo-week-form');
    form.id='wo-week-form';footer.append(add,cancel,apply);dialog.append(footer);
    const message=d.createElement('div');message.setAttribute('role','status');dialog.append(message);
    form.onsubmit=async e=>{
      e.preventDefault();if(apply.disabled)return;
      const changes={};
      if (orderDay?.value && orderDay.value!==savedOrderDay) {
        if (!validDay(orderDay.value) || orderDay.value>today) return;
        changes.galleryStage={status:st.status,date:orderDay.value};
      } else if (weekSelect && (weekSelect.value!==selectedWeek || (savedOrderDay && !orderDay.value))) {
        changes.galleryStage={status:st.status,week:weekSelect.value};
      }
      for(const [key,input] of sampleInputs) if(input.value!==validDay(samples[key])) changes['sampleCompletions/'+key]=input.value||null;
      if (!Object.keys(changes).length) {dialog.close();return;}
      apply.disabled=cancel.disabled=add.disabled=true;
      try { await save(changes);dialog.close(); }
      catch(error){message.textContent=error.message||'주차 기록을 저장하지 못했습니다.';}
      finally{apply.disabled=cancel.disabled=add.disabled=false;}
    };
    dialog.onclose=()=>dialog.remove();
    d.body.append(dialog);dialog.showModal();
  }
  const designer=record=>String(record.designer||record.currentAssigneeName||'').trim()||'담당자 미지정';
  function displayName(name){return name==='So lo'?'대표':name;}
  function missing(st){
    if(st.status==='drop')return [];
    return [['pumMyeong','품명'],['factory','공장'],['fabricNameField','원단명'],['blend','혼용률']].filter(([key])=>!String(st[key]||'').trim()).map(([,name])=>name);
  }
  function grouped(entries,{fallback,people,today,includeCurrent,samples=new Map(),sampleWeeks=[]}){
    const weeks=new Map(),todayWeek=week(today);
    function get(w){
      if(!weeks.has(w.key))weeks.set(w.key,{...w,count:0,groups:new Map(people.map(name=>[name,[]]))});
      return weeks.get(w.key);
    }
    if(includeCurrent)get(todayWeek);
    for(const key of sampleWeeks)get(week(key));
    for(const pair of entries){
      const st=pair[1],w=get(week(activityDate(st,fallback(st)))),person=designer(st);
      const name=st.designMeetingPlanned===true||displayName(person)==='대표'?'예정':person;
      if(!w.groups.has(name))w.groups.set(name,[]);
      w.groups.get(name).push(pair);w.count++;
    }
    for (const w of weeks.values()) {
      w.samples=samples.get(w.key)||0;
      if(w.groups.has('예정'))w.groups=new Map([['예정',w.groups.get('예정')],...w.groups]);
    }
    return [...weeks.values()].sort((a,b)=>b.key.localeCompare(a.key));
  }
  function render(grid,weeks,visibleCount,makeCard){
    const d=grid.ownerDocument;
    const header=(cls,title)=>{const el=d.createElement('div');el.className=cls;el.textContent=title;grid.append(el);return el;};
    let shown=0;
    for(const w of weeks){
      if(shown>=visibleCount&&shown>0)break;
      const heading=header('wo-week-title',w.title);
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
  root.AiselWeeklyWorkorders={activityDate,sampleCounts,editWeek,dateOf,week,designer,missing,grouped,render,ledger,orderRows};
})(window);
