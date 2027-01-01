/* Production completion is independent of sample receipt, stocking and Cafe24. */
(function(root){
 'use strict';
 const manager='https://docs.google.com/spreadsheets/d/1RZjvb2M3T7zSksCKcZPhoY2ymXN-fZP8B96e4RfNCSc/edit#gid=460593502';
 const photos='https://docs.google.com/spreadsheets/d/1ycQKuQ9ibZhDj1RK-lbEPXNyAee4YrmQOJLxuNydEhU/edit#gid=2026112701';
 const logistics='https://docs.google.com/spreadsheets/d/1pHsbnk0tL4nKI4QNYJimOPDml8n_qslIe_WxW-u2Wvk/edit#gid=0';
 const allowedCode=c=>/^AS-[a-z0-9-]{3,96}$/i.test(c);
 const eligible=v=>v&&['order','pdp','sale'].includes(v.status);
 const finished=v=>v?.productionRelease?.done===true&&Number.isSafeInteger(v.productionRelease.at)&&v.productionRelease.at>0;
 const active=()=>{const s=root.AiselAccess?.session;return s?.active===true&&s.uid&&!s.legacy&&!s.passwordChangeRequired&&root.AiselAuth?.currentUser()?.uid===s.uid?s:null;};
 function canEdit(code){
  const s=active();
  return !!s&&allowedCode(code)&&root.AiselAccess.allowed('orders')&&(s.role==='owner'||s.role==='designer'&&s.permissions?.ownOnly===true&&assignedTrash_(code));
 }
 function allowed(){
  const s=active();
  return !!s&&((s.role==='owner'||s.role==='designer'&&s.permissions?.ownOnly===true)&&root.AiselAccess.allowed('orders')||
   ['md','logistics'].includes(s.role)&&root.AiselAccess.allowed('retailOrders')&&document.documentElement.dataset.appEdition==='staff');
 }
 const pending=new Set();
 const view=document.createElement('section');
 view.id='productionView';view.hidden=true;view.className='noprint';view.setAttribute('aria-label','신상 진행');
 document.getElementById('galleryView').after(view);
 function node(tag,content,cls){const e=document.createElement(tag);if(cls)e.className=cls;if(content)e.textContent=content;return e;}
 function link(label,href){const a=node('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;}
 const pretty=t=>new Intl.DateTimeFormat('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Seoul'}).format(t);
 let scope='',list,summary,query='',notice;
 function hide(){scope='';view.hidden=true;view.replaceChildren();query='';}
 function redraw(){
  if(!scope||view.hidden)return;
  if(active()?.uid!==scope||!allowed()){hide();return;}
  if(!list||!['owner','designer'].includes(active().role))return;
  const entries=Object.entries(allWorkOrders).filter(([code,row])=>canEdit(code)&&eligible(row)&&finished(row)).sort((a,b)=>b[1].productionRelease.at-a[1].productionRelease.at);
  const shown=entries.filter(([code,r])=>(code+' '+r.pumMyeong+' '+r.designer).toLowerCase().includes(query));
  summary.textContent='본품 생산 완료 '+entries.length+'종'+(query?'  ·  검색 '+shown.length+'종':'');
  list.replaceChildren();
  if(!shown.length)list.append(node('p',query?'일치하는 신상이 없습니다.':'작업지시서에서 본품 생산 완료를 체크하면 여기에 표시됩니다.','np-empty'));
  for(const [code,row] of shown){
   const card=node('article','','np-item'),name=node('button',row.pumMyeong||code,'np-name');
   name.type='button';name.onclick=()=>{if(canEdit(code))root.AiselUnified.show('editor',{code});};
   const info=node('div','','np-info');
   info.append(name,node('small',code+'  ·  '+(row.designer||'담당 확인')+'  ·  '+pretty(row.productionRelease.at)+' 생산 완료'));
   const status=node('div','','np-status'),r=row.productionRelease;
   const proof=row.launchProgress?.eventAt===r.at?row.launchProgress:null;
   for(const label of [proof?.inbound?'입고 '+proof.inbound:'입고 확인 대기',proof?.due?'연경 · '+proof.due:'사진 일정 확인',proof?.photos||'합성·업로드 확인',proof?.reg?'카페24 '+proof.reg:(row.cafe24ProductNo?'카페24 번호 있음':'카페24 확인'),proof?.display||'진열 확인']){
    status.append(node('span',label));
   }
   info.append(status);
   if(proof?.checkedAt)info.append(node('small','자료 대조 '+pretty(proof.checkedAt)));
   card.append(info);list.append(card);
  }
 }
 function embed(url,title){
  const frame=node('iframe');frame.title=title;frame.loading='lazy';frame.referrerPolicy='no-referrer';frame.src=url.replace('/edit#','/edit?rm=minimal#');
  view.append(frame);
 }
 function show(){
  hide();const s=active();if(!s||!allowed())return false;
  scope=s.uid;view.hidden=false;list=null;
  const bar=node('div','','np-bar');summary=node('h2','신상 진행');bar.append(summary);
  view.append(bar);notice=node('p','','np-note');view.append(notice);
  if(s.role==='md'||s.role==='logistics'){
   const url=s.role==='md'?photos:logistics;
   bar.append(link(s.role==='md'?'사진·등록표 열기 ↗':'입고표 열기 ↗',url));
   notice.textContent=s.role==='md'?'예정일과 합성 결과를 확인하세요. 사진 준비와 실제 업로드는 따로 기록합니다.':'실제로 입고된 옵션별 수량과 촬영 가능 여부를 입력하세요.';
   embed(url,'내 업무 원본');return true;
  }
  const search=node('input');search.type='search';search.placeholder='상품명 · 품번 검색';search.setAttribute('aria-label','신상 검색');
  search.oninput=()=>{query=search.value.trim().toLowerCase();redraw();};bar.append(search);
  notice.textContent='주용님 실입고와 연경님 사진 작업은 별도로 확인합니다.';
  list=node('div','','np-list');view.append(list);
  if(s.role==='owner'){
   bar.append(link('신상 관리표 ↗',manager));
   view.append(node('h3','입고 · 사진 · 카페24 · 가격 검증'));
   embed(manager,'재호 대표 신상 관리표');
  }
  redraw();return true;
 }
 async function save(code,shown){
  const user=active()?.uid;
  if(!user||!canEdit(code)||!eligible(shown)||pending.has(code))throw Error('담당 상품을 다시 확인해 주세요.');
  pending.add(code);
  try{
   const doc=woRoot.child(code),idx=woIndexRoot.child(code);
   const done=!finished(shown),ref=doc.child('productionRelease');
   const same=v=>(v?.at||0)===(shown.productionRelease?.at||0)&&!!v?.done===finished(shown);
   const current=()=>active()?.uid===user&&canEdit(code);
   const [status,name,stamp]=await Promise.all(['status','pumMyeong','updatedAt'].map(k=>doc.child(k).once('value').then(s=>s.val())));
   if(!current()||shown.status!==status||!name||shown.pumMyeong!==name||Number(stamp||0)>Number(shown.updatedAt||0))throw Error('작업지시서가 바뀌었습니다. 목록에서 다시 확인해 주세요.');
   const keep=()=>{};ref.on('value',keep);
   let event;
   try{
    const before=(await ref.once('value')).val();
    if(!same(before)&&before?.done===done&&Number.isSafeInteger(before.at))event=before;
    else{
     const change=await ref.transaction(v=>current()&&same(v)?{done,at:firebase.database.ServerValue.TIMESTAMP,by:user}:undefined,undefined,false);
     if(!change.committed)throw Error('다른 곳에서 변경됐습니다. 목록을 다시 확인해 주세요.');
     event=change.snapshot.val();
    }
   }finally{ref.off('value',keep);}
   if(!current()||!Number.isSafeInteger(event?.at))throw Error('저장 결과를 다시 확인해 주세요.');
   idx.on('value',keep);
   try{
    await idx.once('value');
    const projected=await idx.transaction(row=>{
     if(!current()||!row||row.status!==shown.status||row.pumMyeong!==name||(row.productionRelease?.at||0)>event.at)return;
     return {...row,productionRelease:event,launchProgress:null};
    },undefined,false);
    if(!projected.committed)throw Error('생산 기록은 저장됐습니다. 목록 반영을 다시 시도해 주세요.');
   }finally{idx.off('value',keep);}
   const [a,b]=await Promise.all([ref,idx.child('productionRelease')].map(x=>x.once('value').then(s=>s.val())));
   if(!current()||[a,b].some(v=>v?.at!==event.at||v.done!==done))throw Error('저장 결과가 달라 다시 확인이 필요합니다.');
   const row=allWorkOrders[code];
   if(row&&(row.productionRelease?.at||0)<=event.at)allWorkOrders[code]={...row,productionRelease:event,launchProgress:null};
   renderGallery();redraw();
   try{await workorderDatabase_.ref('workorderSheetMeta/sources/'+code+'/productionAt').set(event.at);}
   catch(_){return '앱 저장 완료 · 관리표 연결 확인 필요';}
   return done?'신상 탭에 추가했습니다.':'생산 완료를 해제했습니다.';
  }finally{pending.delete(code);}
 }
 function mount(card,code,row){
  if(!canEdit(code)||!eligible(row)||!row.pumMyeong)return;
  const button=node('button',finished(row)?'✓ 본품 생산 완료':'○ 본품 생산 완료','np-check');
  button.type='button';button.setAttribute('aria-pressed',String(finished(row)));
  button.onclick=async e=>{
   e.stopPropagation();if(pending.has(code))return;
   if(finished(row)&&!root.confirm('생산 완료를 해제하고 신상 목록에서 내릴까요?'))return;
   button.disabled=true;const uid=active()?.uid;
   try{const msg=await save(code,row);if(uid===active()?.uid)report(msg);}
   catch(err){if(uid===active()?.uid)report(/[가-힣]/.test(err.message)?err.message:'생산 완료 저장을 확인할 수 없습니다. 연결과 담당 권한을 확인해 주세요.');}
   finally{button.disabled=false;}
  };
  card.querySelector('.gcard-info')?.append(button);
 }
 function report(message){
  let out=document.getElementById('productionNotice');
  if(!out){out=node('div');out.id='productionNotice';out.className='noprint';out.setAttribute('role','status');document.body.append(out);}
  out.hidden=false;out.textContent=message;clearTimeout(out.timer);out.timer=setTimeout(()=>out.hidden=true,6500);
 }
 root.addEventListener('aisel-access-change',()=>{if(!allowed()||active()?.uid!==scope)hide();});
 root.AiselProduction={show,hide,allowed,mount,redraw};
})(window);
