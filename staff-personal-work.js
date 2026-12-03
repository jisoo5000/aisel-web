(function (root) {
  'use strict';
  if (document.documentElement.dataset.appEdition !== 'staff') return;
  const view = 'company-myLeave';
  const endpoint = 'https://asia-southeast1-aisel-workorder.cloudfunctions.net/companyErpV1';
  const label = '내 근무·휴가';
  const statusNames = {pending:'신청',approved:'승인',rejected:'반려',cancelled:'취소',cancellation_requested:'취소 요청'};
  const leaveNames = {annual:'연차',half:'반차',other:'기타 휴가'};
  const timeFormat = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false});
  function element(tag, text) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  }
  const tab = element('button',label);
  tab.type='button'; tab.className='maintab'; tab.dataset.main=view; tab.hidden=true;
  document.getElementById('mainBar').append(tab);
  const panel=element('section');
  panel.id='staffPersonalWork'; panel.className='noprint'; panel.hidden=true;
  panel.setAttribute('aria-label',label);
  document.getElementById('appBrandHeader').after(panel);
  const style=element('style',`
#staffPersonalWork{max-width:780px;margin:18px auto;padding:0 16px 30px;box-sizing:border-box;color:var(--ink,#263141)}
#staffPersonalWork[hidden]{display:none!important}#staffPersonalWork label{display:flex;align-items:center;gap:10px}
#staffPersonalWork h2{margin:0 0 12px}#staffPersonalWork h3{margin:22px 0 8px}
#staffPersonalWork table{border-collapse:collapse;width:100%;text-align:left}#staffPersonalWork :is(th,td){padding:8px 5px;border-bottom:1px solid #dce0e4}
#staffPersonalWork input{font:inherit;padding:5px}#staffPersonalWork p{line-height:1.5}
@media print{#staffPersonalWork{display:none!important}}`);
  document.head.append(style);
  let activeUid='',month='',flight;
  function allowed() {
    const s=root.AiselAccess?.session;
    return s?.active===true && !!s.uid && root.AiselAuth?.currentUser()?.uid===s.uid &&
      ['md','cs','logistics'].includes(s.role) && s.permissions?.menuAllowlist?.includes(view)===true &&
      root.AiselAccess.allowed(view) && root.AiselAccess.allowed('retailOrders');
  }
  function hide() {
    flight?.abort(); flight=undefined; activeUid=''; month=''; panel.hidden=true; panel.replaceChildren();
  }
  function table(title, headings, rows, empty) {
    const block=element('section'); block.append(element('h3',title));
    if (!rows.length) {block.append(element('p',empty));return block;}
    const grid=element('table'),head=grid.createTHead().insertRow();
    for (const caption of headings) {const th=element('th',caption);th.scope='col';head.append(th);}
    const body=grid.createTBody();
    for (const row of rows) {const tr=body.insertRow();for(const value of row)tr.insertCell().textContent=value;}
    block.append(grid);return block;
  }
  const stamp=value=>Number.isFinite(value)&&value>0?timeFormat.format(value):'미기록';
  function render(host,data,uid,selected) {
    const mine=rows=>(Array.isArray(rows)?rows:[]).filter(row=>row?.uid===uid);
    const balance=mine(data.balances).find(row=>String(row.year)===selected.slice(0,4));
    const days=balance?.configured&&Number.isFinite(balance.remaining)?balance.remaining+'일':'부여 전';
    const attendance=mine(data.attendance).filter(r=>r.date?.startsWith(selected+'-')).sort((a,b)=>b.date.localeCompare(a.date));
    const leaves=mine(data.leaves).filter(r=>r.startDate?.slice(0,7)<=selected&&r.endDate?.slice(0,7)>=selected);
    host.replaceChildren(table('내 근무 기록',['근무일','출근','퇴근'],attendance.map(r=>[r.date,stamp(r.clockIn),stamp(r.clockOut)]),'이 달에 등록된 근무 기록이 없습니다.'),
      element('h3','내 잔여 휴가'),element('p',selected.slice(0,4)+'년 · '+days),
      table('내 휴가 내역',['기간','종류','일수','상태'],leaves.map(r=>[r.startDate===r.endDate?r.startDate:r.startDate+' ~ '+r.endDate,
        leaveNames[r.kind]||'기타 휴가',Number.isFinite(r.days)?r.days+'일':'미정',statusNames[r.status]||'확인 중']),'이 달에 등록된 휴가 내역이 없습니다.'));
  }
  function show() {
    if(!allowed()){hide();return false;}
    const user=root.AiselAuth.currentUser(),uid=user.uid;
    if(activeUid!==uid)hide();
    activeUid=uid;flight?.abort();
    const controller=new AbortController();flight=controller;
    const valid=()=>flight===controller && !panel.hidden && activeUid===uid && allowed();
    month ||= new Date(Date.now()+9*3600000).toISOString().slice(0,7);
    const selected=month,field=element('label','조회 월'),input=element('input');
    input.type='month';input.value=selected;field.append(input);
    input.addEventListener('change',()=>{if(/^\d{4}-(0[1-9]|1[0-2])$/.test(input.value)){month=input.value;show();}});
    const host=element('div'),message=element('p','내 기록을 불러오는 중입니다.');message.setAttribute('role','status');
    host.append(message);panel.hidden=false;
    panel.replaceChildren(element('h2',(root.AiselAccess.session.displayName||'직원')+'님의 근무·휴가'),field,host);
    const timer=setTimeout(()=>controller.abort(),25000);
    (async()=>{
      try{
        const token=await user.getIdToken();if(!valid())return;
        const response=await fetch(endpoint,{method:'POST',credentials:'omit',cache:'no-store',signal:controller.signal,
          headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action:'peopleSummary',month:selected,all:false})});
        if(!response.ok)throw Error('summary');
        const data=await response.json();if(data?.ok!==true)throw Error('summary');
        if(valid())render(host,data,uid,selected);
      }catch{
        if(!valid())return;
        const retry=element('button','다시 불러오기');retry.type='button';retry.className='btn ghost';retry.onclick=show;
        host.replaceChildren(element('p','내 기록을 불러오지 못했습니다.'),retry);
      }finally{clearTimeout(timer);}
    })();
    return true;
  }
  root.addEventListener('aisel-access-change',()=>{if(!allowed()||activeUid!==root.AiselAccess.session?.uid)hide();});
  root.addEventListener('aisel-session-change',hide);
  root.AiselStaffPeople={label,allowed,show,hide};
})(window);
