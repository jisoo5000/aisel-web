/* v267: workorder-first startup; nonblocking meeting materials; preserve confirmed save guards. */
(function(){
 'use strict';
 const edition=document.documentElement?.dataset?.appEdition;
 const staffEntry=edition==='staff',restrictedEntry=staffEntry||edition==='owner';
 const A=window.AiselUnifiedAdapter,DM=window.AiselDesignMeeting,RC=window.AiselReferenceCollection;
 if(!A||!DM||!RC)return;
 const main=document.getElementById('mainBar'),$=id=>document.getElementById(id);
 let current='',busy=false,pendingNavigation=null,frame=null,productState=null,returnToProducts=false,knownRole=null,navigationRevision=0,returnStatusView='products',requestedStatusView=null;
 const directEntry=!!location.hash||!!new URLSearchParams(location.search).get('code');
 let landingOpen=!directEntry;
 let lastLocation={state:history.state,url:location.href},replayingPop=false;
 // Track the last committed location, including each collection's own detail routes.
 for(const method of ['pushState','replaceState']){const original=history[method];history[method]=function(...args){const value=original.apply(this,args);lastLocation={state:history.state,url:location.href};return value;};}
 const home=document.createElement('section');home.id='aiselHomeView';home.className='noprint';home.hidden=true;home.setAttribute('aria-label',restrictedEntry?document.title+' 시작 화면':'에이슬 시작 화면');
 const homeCard=document.createElement('div');homeCard.className='aisel-home-card';
 const homeBrand=restrictedEntry?'':'<p class="aisel-home-brand">AISEL</p>';
 homeCard.innerHTML=homeBrand+'<h2>업무 관리</h2><p id="aiselHomeIdentity"></p><button type="button" id="aiselHomeStart">로그인</button><p id="aiselHomeStatus" role="status" aria-live="polite"></p>';
 if(restrictedEntry)homeCard.querySelector('h2').textContent=document.title;
 home.append(homeCard);main.after(home);
 function renderHome(){
  const session=window.AiselAccess?.session,active=session?.active===true&&!session.legacy&&!session.passwordChangeRequired;
  $('aiselHomeIdentity').textContent=active?(session.displayName||session.loginId||'')+'님, 로그인되어 있습니다.':'로그인 후 업무를 시작하세요.';
  $('aiselHomeStart').textContent=active?'업무 시작':'로그인';
 }
 $('aiselHomeStart').addEventListener('click',async()=>{
  const button=$('aiselHomeStart'),status=$('aiselHomeStatus');if(button.disabled)return;
  button.disabled=true;status.textContent='';
  try{if(!window.AiselAccess?.session?.active)await window.AiselAuth?.requestLogin();if(window.AiselAccess?.session?.active)await show(landingView());}
  catch(error){if(!/popup-closed-by-user|cancelled-popup-request/.test(error?.code||''))status.textContent=error.message||'로그인 상태를 확인해주세요.';}
  finally{button.disabled=false;renderHome();}
 });
 window.addEventListener('aisel-access-change',renderHome);
 window.addEventListener('aisel-session-change',renderHome);
 renderHome();
 const pane=document.createElement('section');pane.id='productProgressView';pane.className='noprint';pane.hidden=true;
 const notice=document.createElement('p');notice.id='unifiedNotice';notice.className='noprint';notice.setAttribute('role','status');
 main.after(notice,pane);
 if(!restrictedEntry)document.title='에이슬 앱';
 const orders=main.querySelector('[data-main="orders"]');orders.textContent='작업지시서';
 if(staffEntry){const idea=document.createElement('button');idea.type='button';idea.className='maintab';idea.dataset.main='designIdeas';idea.hidden=true;idea.textContent='디자인 회의';orders.after(idea);}
 const products=main.querySelector('[data-main="products"]')||document.createElement('button');products.type='button';products.className='maintab';products.dataset.main='products';products.textContent='출고현황';
 const samples=document.createElement('button');samples.type='button';samples.className='maintab';samples.dataset.main='samples';samples.textContent='샘플현황';
 const refs=main.querySelector('[data-main="references"]')||document.createElement('button');refs.type='button';refs.className='maintab';refs.dataset.main='references';refs.textContent='레퍼런스';
 const boards=main.querySelector('[data-main="meetingmaterials"]')||document.createElement('button');boards.type='button';boards.className='maintab';boards.dataset.main='meetingmaterials';boards.textContent='회의자료 준비';
 const sales=main.querySelector('[data-main="sales"]');sales.textContent='신상품 판매 성과';
 main.append(sales,products,samples,refs,boards,main.querySelector('[data-main="designmeeting"]'),orders);
 const operationsTab=document.createElement('button');operationsTab.type='button';operationsTab.className='maintab';operationsTab.dataset.main='operations';operationsTab.textContent='업무 연결';operationsTab.hidden=true;if(!staffEntry)main.append(operationsTab);
 const retailTab=document.createElement('button');retailTab.type='button';retailTab.className='maintab';retailTab.dataset.main='retailOrders';retailTab.textContent='작업지시서';retailTab.hidden=true;main.append(retailTab);
 const staffTab=document.createElement('button');staffTab.type='button';staffTab.className='maintab';staffTab.dataset.main='staff';staffTab.textContent='직원·권한 관리';staffTab.hidden=true;if(!staffEntry)main.append(staffTab);
 const auditTab=document.createElement('button');auditTab.type='button';auditTab.className='maintab';auditTab.dataset.main='permissionaudit';auditTab.textContent='권한 점검';auditTab.hidden=true;if(!staffEntry)main.append(auditTab);
 // Workorder filters use only the authorized lightweight index already loaded.
 const galleryFilters=window.AiselWorkorderListFilters;
 if(galleryFilters&&window.AiselDateFilter){
  const row=document.createElement('div');row.id='galleryFilters';
  row.innerHTML='<div class="gallery-date-filter"></div><select id="galleryCategoryFilter" aria-label="카테고리"><option value="">카테고리</option></select><select id="galleryDesignerFilter" aria-label="담당자"><option value="">담당자</option></select>';
  $('gallerySearchRow').after(row);$('galleryTrashBtn').textContent='복원';
  const category=$('galleryCategoryFilter'),designer=$('galleryDesignerFilter');
  const change=patch=>galleryFilters.set({...galleryFilters.snapshot(),...patch});
  const weekLabel=value=>{
   const week=galleryFilters.weekRange?.(value);if(!week)return value.slice(2).replaceAll('-','. ');
   const short=day=>day.slice(5).replace('-','.');
   return short(week.start)+' ~ '+short(week.end);
  };
  const date=window.AiselDateFilter.mount(row.firstElementChild,{inputId:'galleryDateFilter',labelId:'galleryDateFilterLabel',label:'작업지시서 주차 필터 · 월요일부터 일요일',emptyLabel:'날짜',format:weekLabel,onChange:value=>change({date:value})});
  date.input.title='날짜를 선택하면 그 주 월요일~일요일 작지를 함께 봅니다. 지우면 전체 기간입니다.';
  category.onchange=()=>change({category:category.value});
  const designerManager=document.createElement('div');designerManager.id='galleryDesignerManager';row.after(designerManager);
  const designerPicker=window.AiselDesigners?.mountPicker(designer,{mode:'filter',value:galleryFilters.snapshot().designer,placeholder:'담당자',emptyOptions:[['__unassigned__','미지정']],managerHost:designerManager,onChange:value=>change({designer:value}),onError:error=>{notice.textContent=error.message;}});
  if(!designerPicker)designer.onchange=()=>change({designer:designer.value});
  function options(select,items,value){
   if(value&&!items.some(item=>item[0]===value))items.push([value,value]);
   const signature=JSON.stringify(items);if(select.dataset.signature!==signature){select.replaceChildren(...items.map(([key,label])=>new Option(label,key)));select.dataset.signature=signature;}select.value=value;
  }
  galleryFilters.subscribe(()=>{const state=galleryFilters.snapshot(),choices=galleryFilters.options();date.setValue(state.date);options(category,[['','카테고리'],...choices.categories],state.category);if(designerPicker)designerPicker.refresh({value:state.designer,includeNames:choices.designers});else options(designer,[['','담당자'],['__unassigned__','미지정'],...choices.designers.map(name=>[name,name])],state.designer);});
 }
 function info(s=''){notice.textContent=s||(window.AiselAccess?.legacy?'계정별 접근 제한 적용 전 · 기존 작업지시서를 이용할 수 있습니다.':'');}
 // Warm each collection without changing the visible pane or waiting in navigation.
 // Modules authorize their own requests; the landing-role hint is never an access grant.
 let galleryWarmKey='';
 function scheduleGalleryWarm(){
  if(staffEntry)return;
  const session=window.AiselAuth,user=session?.currentUser();
  if(!user?.uid||!user.emailVerified||!session.normalized||document.hidden||!window.AiselAccess?.session||window.AiselAccess.ownOnly||window.AiselAccess.legacy)return;
  const key=user.uid+':'+session.generation;
  if(galleryWarmKey===key)return;galleryWarmKey=key;
  const run=()=>{
   if(window.AiselAuth!==session||key!==(session.currentUser()?.uid+':'+session.generation)||!session.normalized)return;
   if(document.hidden){galleryWarmKey='';return;}
   if(window.AiselGalleryIndex?.enabled){window.AiselGalleryIndex.start().catch(()=>{});return;}
   const calls=[];
   if(!['logistics','cs'].includes(knownRole)&&RC.preloadGallery)calls.push(Promise.resolve().then(()=>RC.preloadGallery()));
   if(!['md','logistics','cs'].includes(knownRole)&&DM.preloadGallery)calls.push(Promise.resolve().then(()=>DM.preloadGallery()));
   Promise.allSettled(calls).catch(()=>{});
  };
  // Small authenticated indexes can start alongside the work-order index.
  // Waiting for an idle slot leaves quick first tab visits without ready cards.
  if(window.AiselGalleryIndex?.enabled)run();
  else if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:2500});
  else setTimeout(run,750);
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleGalleryWarm();});
 let materialsFlight=null,materialsWarmKey='';
 function scheduleMaterialsWarm(){
  const uid=window.AiselAccess?.session?.uid,key=uid+':'+window.AiselAuth?.generation;
  if(!uid||!allowedView('meetingmaterials')||materialsWarmKey===key||document.hidden)return;
  materialsWarmKey=key;
  const warm=()=>{if(uid===window.AiselAccess?.session?.uid&&allowedView('meetingmaterials')&&!document.hidden)meetingMaterials().catch(()=>{materialsWarmKey='';});};
  if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:1500});else setTimeout(warm,250);
 }
 function meetingMaterials(){
  if(materialsFlight)return materialsFlight;
  const styleReady=new Promise((resolve,reject)=>{
   let css=document.getElementById('meetingMaterialsCss');
   if(css?.sheet){resolve();return;}
   if(!css){css=document.createElement('link');css.id='meetingMaterialsCss';css.rel='stylesheet';css.href='aisel-meeting-materials.css?v=meeting-priority-20261118-1';}
   css.addEventListener('load',()=>resolve(),{once:true});
   css.addEventListener('error',()=>{css.remove();reject(Error('회의자료 화면을 불러오지 못했습니다. 다시 열어주세요.'));},{once:true});
   if(!css.isConnected)document.head.append(css);
  });
  const moduleReady=window.AiselMeetingMaterials?Promise.resolve(window.AiselMeetingMaterials):new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='aisel-meeting-materials.js?v=meeting-coverage-20261120';
   script.onload=()=>window.AiselMeetingMaterials?resolve(window.AiselMeetingMaterials):reject(Error('회의자료를 다시 열어주세요.'));
   script.onerror=()=>{script.remove();reject(Error('회의자료를 불러오지 못했습니다. 다시 열어주세요.'));};
   document.head.append(script);
  });
  materialsFlight=Promise.all([styleReady,moduleReady]).then(([,materials])=>materials).catch(error=>{materialsFlight=null;throw error;});
  return materialsFlight;
 }
 function role(){return window.AiselAccess?.session?.role||(A.isOwner()?'owner':knownRole||DM.getRole());}
 function allowedWorkorder(){return window.AiselAccess?.allowed('orders')===true;}
 function companyView(view){if(staffEntry)return view==='company-myLeave'?window.AiselStaffPeople:undefined;return window.AiselCompanyERP?.route(view);}
 function allowedView(view){if(view==='home')return true;
  if(restrictedEntry){
   const s=window.AiselAccess?.session;
   if(s?.active!==true||!s.uid||s.legacy||s.passwordChangeRequired)return false;
   if(edition==='owner'&&s.role!=='owner')return false;
   if(staffEntry){
    if(view==='designIdeas')return !!window.AiselDesignIdeas&&s.role==='owner'&&window.AiselAccess.allowed('orders');
    if(view==='company-myLeave')return window.AiselStaffPeople?.allowed()===true;
    if(view==='orders'||view==='editor')return (s.role==='owner'||s.role==='designer'&&s.permissions?.ownOnly===true)&&window.AiselAccess.allowed(view);
    if(['md','cs','logistics'].includes(s.role)&&s.permissions?.views?.includes('retailOrders'))return view==='retailOrders';
    if(view==='retailOrders')return false;
    return false;
   }
  }
  if(view==='retailOrders'){const session=window.AiselAccess?.session;return session?.active===true&&session.role==='md'&&session.permissions?.menuAllowlist?.includes(view)===true;}if(view==='company-monthlyProduction')return companyView(view)?.allowed()===true;const allowedMenus=window.AiselAccess?.session?.permissions?.menuAllowlist;if(Array.isArray(allowedMenus))return allowedMenus.includes(view);if(role()==='designer'&&!['orders','editor','sales','references','designmeeting','company-myLeave'].includes(view))return false;if(String(view).startsWith('company-'))return companyView(view)?.allowed()===true;if(view==='operations'){const s=window.AiselAccess?.session;return s?.active===true&&!s.legacy&&!!s.uid&&['owner','md','logistics'].includes(s.role);}if(['staff','permissionaudit'].includes(view))return window.AiselAccess?.isOwner===true;return view==='products'||view==='samples'||window.AiselAccess?.allowed(view==='meetingmaterials'?'designmeeting':view)===true;}
 function applyRole(){
  const awaitingAccess=!window.AiselAccess?.session;
  for(const button of main.querySelectorAll('[data-main]')){
   const preferred=role()==='designer'?['references','designmeeting','sales','orders']:role()==='logistics'?['products','samples','operations']:role()==='cs'?['products','samples']:null;
   button.hidden=button.dataset.main.startsWith('company-')?!allowedView(button.dataset.main):['retailOrders','staff','permissionaudit','operations'].includes(button.dataset.main)?!allowedView(button.dataset.main):!awaitingAccess&&(!allowedView(button.dataset.main)||preferred&&!preferred.includes(button.dataset.main));
   if(restrictedEntry)button.hidden=!allowedView(button.dataset.main)||button.hidden;
   button.disabled=awaitingAccess&&!['products','samples'].includes(button.dataset.main);
  }
  post('aisel-status-config',{canOpenWorkorder:allowedWorkorder()});
 }
 let accessIdentity=null,accessRestore=null,initialRoutePending=true,initialRouteInFlight=false;
 const initialLocation=window.AiselInitialLocation||{hash:location.hash,search:location.search};
 window.addEventListener('aisel-access-change',event=>{
  const session=event.detail?.session;
  knownRole=session?.role||null;applyRole();
  const hash=location.hash,code=requestedLocation()?.code;
  if(!session){
   if(accessIdentity&&current)accessRestore={uid:accessIdentity,view:current,code};
   A.hide();window.AiselCompanyERP?.hide();$('referenceCollectionView').hidden=true;$('designMeetingView').hidden=true;window.AiselMoodboards?.hide();window.AiselMeetingMaterials?.hide();window.AiselStaffDirectory?.hide();window.AiselPermissionAudit?.hide();window.AiselOperations?.hide();unmount();current='home';home.hidden=false;renderHome();$('appPageTitle').textContent='로그인';
   document.getElementById('aiselStartupNotice')?.remove();$('appBrandHeader').hidden=false;
    info(event.detail?.error?.message||event.detail?.error||'로그인 후 작업지시서를 이용할 수 있습니다.');
    if(!restrictedEntry&&['products','samples'].includes(requestedLocation(initialLocation)?.view))show(requestedLocation(initialLocation).view,{replace:true});
    return;
  }
  const changedIdentity=accessIdentity&&accessIdentity!==session.uid,restore=accessRestore?.uid===session.uid?accessRestore:null;
  accessIdentity=session.uid;accessRestore=null;
  if(current==='home'&&!initialRoutePending){info();renderHome();return;}
  if(initialRoutePending){initialRoutePending=false;openInitialLocation().catch(error=>info(error.message));}
  else if(initialRouteInFlight&&!changedIdentity){return;}
  else if(restore&&allowedView(restore.view))show(restore.view,{replace:true,code:restore.code});
  else if(changedIdentity)show(landingView(),{replace:true});
  else if(!allowedView(current)){
   const initial=code&&allowedView('editor')?'editor':hash==='#moodboards'&&allowedView('moodboards')?'moodboards':landingView();
   show(initial,{replace:true,code});
  }else restoreLanding();
  scheduleGalleryWarm();scheduleMaterialsWarm();
 });
 // A tiny account-scoped preference selects a landing page only. It never grants access.
 const landingKey='aisel.unified.landing.v1',validRoles=['owner','designer','md','logistics','cs'];
 function memberUser(){if(window.AiselAuth)return window.AiselAuth.currentUser();try{return (window.firebase?.apps||[]).map(app=>app.auth().currentUser).find(u=>u?.emailVerified&&String(u.email||'').toLowerCase()==='sooana1214@gmail.com')||(window.firebase?.apps||[]).find(app=>app.name==='aiselDesignMeeting')?.auth().currentUser;}catch(_){return null;}}
 function rememberRole(value){const user=memberUser();if(!user?.emailVerified||!user.uid||!validRoles.includes(value))return;try{localStorage.setItem(landingKey,JSON.stringify({uid:user.uid,role:value,checkedAt:Date.now()}));}catch(_){} }
 function landingRole(){const verified=role();if(validRoles.includes(verified))return verified;const user=memberUser();if(!user?.emailVerified||!user.uid)return null;try{const hint=JSON.parse(localStorage.getItem(landingKey));const age=Date.now()-hint?.checkedAt;if(hint?.uid===user.uid&&age>=0&&age<86400000&&validRoles.includes(hint.role))return hint.role;}catch(_){}return null;}
 // Staff start with their primary task, including legacy-compatible sessions.
 const staffLandingViews=Object.freeze({designer:'orders',logistics:'products',cs:'products'});
 function landingView(){
  if(staffEntry){
   const s=window.AiselAccess?.session;
   if(!s)return 'home';
   return ['retailOrders','orders','products'].find(allowedView)||'home';
  }
  const value=landingRole();
  if(value==='md'&&window.AiselAccess?.allowed?.('sales')===false)return 'products';
  if(Object.prototype.hasOwnProperty.call(staffLandingViews,value))return staffLandingViews[value];
  if(window.AiselAccess?.legacy)return 'orders';
  return value==='md'?'sales':'orders';
 }
 function restoreLanding(){if(!landingOpen||busy||!landingRole())return;landingOpen=false;const target=landingView();if(current!==target)show(target,{replace:true});}
 for(const event of ['pointerdown','keydown','input'])document.addEventListener(event,()=>{landingOpen=false;},{capture:true,once:true});
 // Resuming input cancels a destination chosen before that input. A delayed save
 // acknowledgement must never hide the form the user has continued editing.
 for(const name of ['input','change','compositionstart'])document.addEventListener(name,event=>{
  const form=event.target?.closest?.('#editorView,#designMeetingView,#referenceCollectionView,#aiselMoodboardsView');
  if(!form||form.hidden||getComputedStyle(form).display==='none')return;
  navigationRevision++;
  if(busy&&pendingNavigation){pendingNavigation.resolve(false);pendingNavigation=null;}
 },true);
 window.addEventListener('aisel-role-verified',e=>{if(!validRoles.includes(e.detail?.role))return;if(e.detail.uid!==undefined&&e.detail.uid!==window.AiselAuth?.currentUser()?.uid)return;if(e.detail.generation!==undefined&&e.detail.generation!==window.AiselAuth?.generation)return;knownRole=e.detail.role;rememberRole(knownRole);applyRole();restoreLanding();});
 function post(type,extra={}){frame?.contentWindow?.postMessage({type,...extra},location.origin);}
 function unmount(){requestedStatusView=null;if(!frame)return;try{const state=frame.contentWindow?.AiselStatusEmbed?.getState();if(state)productState=state;}catch(_){}frame.remove();frame=null;}

 // The product list scrolls inside an iframe. Wheel/touch events over the shell's
 // header or side gutters belong to the parent document and never reach it.
 // Forward only those gestures; native gestures inside the iframe stay native.
 function productScrollRoot(){
  if(!['products','samples'].includes(current)||!frame||pane.hidden)return null;
  try{
   const doc=frame.contentDocument,win=frame.contentWindow;
   if(!doc?.body||doc.querySelector('.viewer.on,dialog[open]'))return null;
   const root=doc.scrollingElement||doc.documentElement;
   if(win.getComputedStyle(doc.body).overflowY==='hidden')return null;
   return root.scrollHeight>win.innerHeight+1?root:null;
  }catch(_){return null;}
 }
 function shellGestureBlocked(target){
  return !!document.querySelector('dialog[open]')||!!target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
 }
 function moveProductBy(delta){
  const root=productScrollRoot();if(!root||!Number.isFinite(delta)||!delta)return false;
  const before=root.scrollTop,limit=Math.max(0,root.scrollHeight-root.ownerDocument.defaultView.innerHeight);
  root.scrollTop=Math.max(0,Math.min(limit,before+delta));
  return Math.abs(root.scrollTop-before)>.1;
 }
 document.addEventListener('wheel',event=>{
  if(event.defaultPrevented||event.ctrlKey||event.metaKey||shellGestureBlocked(event.target)||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
  const scale=event.deltaMode===1?18:event.deltaMode===2?(frame?.contentWindow?.innerHeight||innerHeight):1;
  if(moveProductBy(event.deltaY*scale))event.preventDefault();
 },{passive:false});
 let productTouch=null;
 document.addEventListener('touchstart',event=>{
  productTouch=event.touches.length===1&&productScrollRoot()&&!shellGestureBlocked(event.target)?
   {x:event.touches[0].clientX,y:event.touches[0].clientY}:null;
 },{passive:true});
 document.addEventListener('touchmove',event=>{
  if(!productTouch||event.touches.length!==1||event.defaultPrevented)return;
  const touch=event.touches[0],dx=touch.clientX-productTouch.x,dy=productTouch.y-touch.clientY;
  if(Math.abs(dx)>Math.abs(dy)){productTouch=null;return;}
  if(Math.abs(dy)<4)return;
  if(moveProductBy(dy))event.preventDefault();
  productTouch={x:touch.clientX,y:touch.clientY};
 },{passive:false});
 for(const name of ['touchend','touchcancel'])document.addEventListener(name,()=>{productTouch=null;},{passive:true});

 function mount(){
  const target=current==='samples'?'samples':'products';
  const changed=productState?.view!==target;
  productState={...(productState||{}),view:target,...(changed?{scrollY:0}:{})};requestedStatusView=target;
  if(frame){frame.title=target==='samples'?'샘플현황':'출고현황';post('aisel-status-config',{canOpenWorkorder:allowedWorkorder(),state:productState});return;}
  frame=document.createElement('iframe');frame.id='productProgressFrame';frame.title=target==='samples'?'샘플현황':'출고현황';frame.src='status.html?embedded=1&v=staff-workspace-20261108'+(target==='samples'?'&view=samples':'');pane.append(frame);
 }
 function select(view,{keepMaterials=false}={}){
  if(restrictedEntry&&!allowedView(view))return;
  current=view;home.hidden=view!=='home';if(view==='home'){renderHome();$('aiselHomeStatus').textContent='';}
  document.getElementById('aiselStartupNotice')?.remove();
  $('appBrandHeader').hidden=false;$('appPageTitle').textContent=({designIdeas:'디자인 회의',home:'로그인',sales:'신상품 판매 성과',products:'출고현황',samples:'샘플현황',references:'레퍼런스',designmeeting:'디자인회의',moodboards:'무드보드',meetingmaterials:'회의자료 준비',orders:'작업지시서',editor:'작업지시서',staff:'직원·권한 관리',permissionaudit:'권한 점검',operations:'업무 연결'})[view]||companyView(view)?.label||'작업지시서';
  for(const b of main.querySelectorAll('.maintab')){const on=b.dataset.main===(view==='editor'?'orders':view);b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
  const active=main.querySelector('.maintab.active');if(active){const a=active.getBoundingClientRect(),n=main.getBoundingClientRect();if(a.left<n.left)main.scrollLeft+=a.left-n.left;else if(a.right>n.right)main.scrollLeft+=a.right-n.right;}
  if(!['products','samples'].includes(view))unmount();pane.hidden=!['products','samples'].includes(view);
  window.dispatchEvent(new CustomEvent('aisel-workspace-route',{detail:{view}}));
  if(view!=='references')$('referenceCollectionView').hidden=true;
  if(view!=='designmeeting')$('designMeetingView').hidden=true;
  if(view!=='moodboards')window.AiselMoodboards?.hide();
  if(view!=='meetingmaterials'&&!keepMaterials)window.AiselMeetingMaterials?.hide();
  if(view!=='designIdeas')window.AiselDesignIdeas?.hide();
  if(view!=='retailOrders')window.AiselRetailOrders?.hide();
  if(view!=='company-myLeave')window.AiselStaffPeople?.hide();
  if(view!=='staff')window.AiselStaffDirectory?.hide();
  if(view!=='permissionaudit')window.AiselPermissionAudit?.hide();
  if(view!=='operations')window.AiselOperations?.hide();
  if(!companyView(view))window.AiselCompanyERP?.hide();
 }
 function route(view,replace=false,code,home=false){const url=new URL(location.href);url.hash=view==='designIdeas'?'design-ideas':view==='retailOrders'?(code?'retail-order='+encodeURIComponent(code):'retail-orders'):view==='home'?'login':companyView(view)?view:view==='operations'?'operations':view==='staff'?'staff':view==='permissionaudit'?'permission-audit':view==='samples'?'samples':view==='products'?'products':view==='orders'?'workorders':view==='sales'?'sales':view==='moodboards'?'moodboards':view==='meetingmaterials'?(!home&&url.hash.startsWith('#meeting-materials')?url.hash.slice(1):'meeting-materials'):view==='editor'?'workorder='+encodeURIComponent(code):url.hash;history[replace?'replaceState':'pushState']({aiselUnified:true,view,code:code||null},'',url);}
 async function navigationWait(task,intent=navigationRevision){
  let timer;try{return await Promise.race([Promise.resolve(task),new Promise((_,reject)=>{timer=setTimeout(()=>{if(intent===navigationRevision)navigationRevision++;reject(Error('연결 시간이 길어지고 있습니다. 입력은 유지했습니다. 다른 메뉴로 이동하거나 다시 시도해 주세요.'));},30000);})]);}
  finally{clearTimeout(timer);}
 }
 async function guard(target,intent=navigationRevision){
  const isCurrent=()=>intent===navigationRevision;
  if(current==='designIdeas'&&!await window.AiselDesignIdeas.canLeave())return false;
  if(companyView(current)&&window.AiselCompanyERP?.canLeave()===false)return false;
  if((current==='meetingmaterials'||window.AiselMeetingMaterials?.visible)&&window.AiselMeetingMaterials?.canLeave({allowDraft:true})===false)return false;
  if(current==='operations'&&target!=='operations'&&window.AiselOperations?.canLeave({allowDraft:true})===false){info('작성 중인 요청을 저장하거나 닫은 뒤 이동해 주세요.');return false;}
  // A menu switch keeps the same account and document alive. Once the current
  // input is durable locally, the reference request can finish in its own pane.
  // Identity changes below still use the default server-confirmed save guard.
  if(current==='references'&&target!=='references'&&(!await RC.canLeave({allowLocal:true,isCurrent})||!isCurrent()))return false;
  if(current==='designmeeting'&&(!await DM.canLeave({allowLocal:true,isCurrent})||!isCurrent()))return false;
  if(current==='moodboards'&&target!=='moodboards'&&(!await window.AiselMoodboards.save()||!isCurrent()))return false;
  if(!isCurrent()||!await A.leave({allowLocal:true,isCurrent})||!isCurrent())return false;
  if(current==='references'&&target!=='references'&&(!isCurrent()||!await RC.leave({allowLocal:true,isCurrent})||!isCurrent()))return false;
  return isCurrent();
 }
 function drainNavigation(completed=true){
  if(busy||!pendingNavigation)return;
  const next=pendingNavigation;pendingNavigation=null;
  // A failed destination must not swallow a later menu choice. Re-run every save/permission guard.
  show(next.view,next.options).then(next.resolve,()=>next.resolve(false));
 }
 async function restoreAfterOpenFailure(view,previousCode,previousLocation){
  // Detach the failed subscription before a late response can replace another screen.
  A.hide();select(view);
  if(view==='home'){renderHome();}
  else if(view==='designmeeting')window.AiselDesignMeetingAdapter.restore();
  else if(view==='references')await RC.show({history:false,preserveDetail:true,background:true});
  else if(view==='moodboards')await window.AiselMoodboards.show();
  else if(view==='meetingmaterials')await (await meetingMaterials()).show();
  else if(['products','samples'].includes(view))mount();
  else if(companyView(view))companyView(view).show();
  else if(view==='designIdeas')await window.AiselDesignIdeas?.show();
  else if(view==='retailOrders')window.AiselRetailOrders?.show();
  else if(view==='staff')window.AiselStaffDirectory?.show();
  else if(view==='permissionaudit')window.AiselPermissionAudit?.show();
  else if(view==='operations')window.AiselOperations?.show();
  else if(view==='sales')await A.sales();
  else if(view==='editor'&&previousCode)await A.open(previousCode);
  else{await A.orders();select('orders');}
  restoreLocation(previousLocation);
 }
 async function show(view,{history:writeHistory=true,replace=false,code,id,home=false}={}){
  if((view==='orders'||view==='editor')&&allowedView('retailOrders'))view='retailOrders';
  if(!['home','designIdeas','products','samples','retailOrders','orders','sales','editor','references','designmeeting','moodboards','meetingmaterials','staff','permissionaudit','operations'].includes(view)&&!companyView(view))return false;
  if(!allowedView(view)){info('이 메뉴는 담당 권한이 있는 계정에서 사용할 수 있습니다.');return false;}
  if(view==='moodboards'&&current===view&&window.AiselMoodboards?.visible&&!home)return true;
  if(view==='editor'&&(typeof code!=='string'||!code.trim()||code.length>160||/[.#$\[\]\/\u0000-\u001f]/.test(code)))return false;
  // Keep the latest destination while an input save is finishing.
  if(busy)return new Promise(resolve=>{pendingNavigation?.resolve(false);pendingNavigation={view,options:{history:writeHistory,replace,code,id,home},resolve};});
  const previousView=current,previousCode=window.AiselWorkorderMeetingPhotos?.currentCode,previousLocation={state:history.state,url:location.href},intent=navigationRevision;
  busy=true;let completed=false,openingEditor=false;
  try{
   // Returning to a list must also respect the detail pane's own save guard.
   if(home&&window.AiselMeetingMaterials?.visible&&window.AiselMeetingMaterials?.canLeave()===false)return false;
   if(!await navigationWait(guard(view,intent),intent)||intent!==navigationRevision)return false;
   if((['staff','permissionaudit'].includes(view)||['company-hiring','company-recruitmentReferences','company-attendance','company-leave','company-automation','company-evaluation','company-apiUsage'].includes(view))&&(!window.AiselManagement||!await window.AiselManagement.require()))return false;
   if(intent!==navigationRevision||!allowedView(view))return false;info();if(view!=='editor')returnToProducts=false;
   if(view==='references'){if(await RC.show({history:writeHistory,background:true,preserveDetail:!!id,...(id?{id}:{})})===false)return false;select(view);completed=true;return true;}
   if(view==='designmeeting'){
    if(home||id===null||typeof id==='string'&&id.startsWith('#design-meeting-presentation?')){
     id=home||id===null?'#design-meeting-presentation?list=1':id;
     const materials=await navigationWait(meetingMaterials(),intent);if(intent!==navigationRevision||!allowedView(view))return false;
     A.hide();select(view,{keepMaterials:true});$('designMeetingView').hidden=true;
     await materials.show({hash:id,present:true,background:true});document.body.dataset.aiselListView='designmeeting';
     if(writeHistory)history[replace?'replaceState':'pushState']({aiselUnified:true,view,id},'',id);
    }else{if(await DM.show({history:writeHistory,preserveDetail:false,background:true})===false)return false;select(view);}
    completed=true;return true;
   }
   if(intent!==navigationRevision)return false;
   A.hide();select(view);
   if(view==='home'){document.body.dataset.aiselListView='home';}
   else if(['products','samples'].includes(view)){mount();$('appBrandHeader').hidden=false;$('appPageTitle').textContent=view==='samples'?'샘플현황':'출고현황';document.body.dataset.aiselListView='products';}
   else if(view==='moodboards'){
    const openingUid=window.AiselAccess.session?.uid;
    if(!window.AiselMoodboards)throw Error('무드보드 화면을 불러오지 못했습니다. 새로고침 후 다시 열어주세요.');
    const opened=await window.AiselMoodboards.show({home});
    if(openingUid!==window.AiselAccess.session?.uid||!allowedView(view)){window.AiselMoodboards.hide();return false;}
    if(opened===false){await restoreAfterOpenFailure(previousView,previousCode,previousLocation);return false;}
    if(intent!==navigationRevision)return false;
    document.body.dataset.aiselListView='moodboards';
   }
   else if(view==='meetingmaterials'){
    const materials=await navigationWait(meetingMaterials(),intent);if(intent!==navigationRevision||!allowedView(view))return false;
    await materials.show({hash:home?'#meeting-materials':id,background:true});if(intent!==navigationRevision||!allowedView(view)){materials.hide();return false;}
    document.body.dataset.aiselListView='meetingmaterials';
   }
   else if(companyView(view)){if(companyView(view).show()===false)throw Error('업무 화면을 열지 못했습니다.');document.body.dataset.aiselListView=view;}
   else if(view==='operations'){
    if(!window.AiselOperations?.show())throw Error('업무 연결 화면을 불러오지 못했습니다. 다시 열어주세요.');
    document.body.dataset.aiselListView='operations';
   }
   else if(view==='permissionaudit'){if(!window.AiselPermissionAudit?.show())throw Error('권한 점검 화면을 열지 못했습니다. 새로고침해주세요.');document.body.dataset.aiselListView='permissionaudit';}
   else if(view==='staff'){
    if(!window.AiselStaffDirectory)await new Promise(resolve=>queueMicrotask(resolve));
    if(!window.AiselStaffDirectory?.show())throw Error('직원 목록을 불러오지 못했습니다. 새로고침 후 다시 열어주세요.');
    document.body.dataset.aiselListView='staff';
   }
   else if(view==='retailOrders'){document.body.dataset.aiselListView=view;window.AiselRetailOrders.show(code);}
   else if(view==='designIdeas'){document.body.dataset.aiselListView=view;await window.AiselDesignIdeas.show();if(intent!==navigationRevision||!allowedView(view))return false;}
   else if(view==='orders')await A.orders();
   else if(view==='sales'){await A.sales();window.AiselSheetSalesSource?.refreshIfStale?.();}
   else if(view==='editor'){
    openingEditor=true;
    // Resolve historic identifiers before waiting for the loaded-code event.
    if(window.AiselAccess?.request&&!window.AiselAccess.session?.legacy){
     const resolved=await window.AiselAccess.request('resolveWorkorderCode',{code});
     if(intent!==navigationRevision||!allowedView(view))return false;
     if(resolved?.code)code=resolved.code;
    }
    const waiting=window.AiselWorkorderMeetingPhotos?.expectOpen(code);
    try{
     if(await A.open(code)===false)throw Error('작업지시서를 열 수 없습니다. 입력 내용은 유지했습니다. 다시 열어주세요.');
     if(waiting&&!await waiting.ready)throw waiting.error||Error('작업지시서를 불러오지 못했습니다. 입력 내용은 유지했습니다. 다시 열어주세요.');
    }finally{waiting?.cancel();}
    returnToProducts=['products','samples'].includes(previousView);if(returnToProducts)returnStatusView=previousView;
   }
   select(view);
   if(writeHistory)route(view,replace,code,home);
   else if(view==='editor')route(view,true,code);
   window.scrollTo(0,0);completed=true;return true;
  }catch(e){
   if(openingEditor){try{await restoreAfterOpenFailure(previousView,previousCode,previousLocation);}catch(_){A.hide();}}
   info(e.message||'화면을 열지 못했습니다. 다시 시도해주세요.');return false;
  }
  finally{busy=false;drainNavigation(completed);}
 }
 async function referenceBridge(action,payload){
  const session=window.AiselAuth,generation=session?.generation,uid=session?.currentUser()?.uid||null;
  // refAccess already checks the authenticated backend contract. A separate
  // unauthenticated health GET adds another Apps Script round trip before every
  // cold entry; it neither authorizes the user nor makes the following POST safer.
  const result=await DM.bridge(action,[],payload);
  if(session&&(generation!==session.generation||uid!==(session.currentUser()?.uid||null)))throw Object.assign(Error('로그인 계정이 변경되었습니다. 다시 확인해주세요.'),{code:'session_changed'});
  if(action==='refAccess'&&validRoles.includes(result?.role)){knownRole=result.role;rememberRole(knownRole);applyRole();}
  return result;
 }
 RC.configure({bridge:referenceBridge,login:()=>DM.login({scope:'reference'}),beforeShow:async()=>{
  if(!await guard('references'))return false;A.hide();select('references');$('appBrandHeader').hidden=false;$('appPageTitle').textContent='레퍼런스';document.body.dataset.aiselListView='references';return true;
 }});
 // Capture before the existing tab handlers so only one navigation runs.
 main.addEventListener('click',e=>{const b=e.target.closest('.maintab[data-main]');if(!b)return;landingOpen=false;e.preventDefault();e.stopImmediatePropagation();show(b.dataset.main,{home:b.dataset.main==='designmeeting'});},true);
 // The shared heading returns to the current menu's list through the same
 // permission checks, save guards and queued navigation as the sidebar.
 let titleNavigation=0;
 $('appPageTitle').addEventListener('click',async()=>{
  if(!current)return;
  const request=++titleNavigation,title=$('appPageTitle');
  landingOpen=false;
  title.setAttribute('aria-busy','true');
  info('입력 내용을 확인하고 목록으로 이동 중…');
  try{
   const opened=await show(current==='editor'?'orders':current,{home:true});
   if(request===titleNavigation&&!opened&&(!notice.textContent||notice.textContent==='입력 내용을 확인하고 목록으로 이동 중…'))info('현재 입력 내용을 유지했습니다. 저장 상태를 확인한 뒤 다시 눌러주세요.');
  }finally{if(request===titleNavigation)title.removeAttribute('aria-busy');}
 });
 window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==frame?.contentWindow)return;
  const data=e.data||{};
  if(data.type==='aisel-status-ready'){post('aisel-status-config',{canOpenWorkorder:allowedWorkorder(),state:productState});window.AiselAuth?.syncFrame?.();}
  if(data.type==='aisel-status-state'){
   const next=data.state?.view==='samples'?'samples':'products';
   if(requestedStatusView&&next!==requestedStatusView)return;
   requestedStatusView=null;productState=data.state;
   if(['products','samples'].includes(current)&&next!==current&&allowedView(next)){select(next);route(next,true);frame.title=next==='samples'?'샘플현황':'출고현황';}
  }
  if(data.type==='aisel-status-open-workorder'&&allowedWorkorder()&&typeof data.code==='string'){
   productState=data.state||productState;show('editor',{code:data.code});
  }
 });
 window.addEventListener('aisel-owner-auth-change',()=>{if(window.AiselAuth)return;knownRole=null;applyRole();restoreLanding();});
 window.addEventListener('aisel-session-change',()=>{knownRole=null;applyRole();restoreLanding();});
 window.addEventListener('aisel-view-change',e=>{if(e.detail?.view)select(e.detail.view);});
 window.addEventListener('aisel-legacy-view-change',e=>{
  if(busy)return;queueMicrotask(()=>{if(busy)return;select(e.detail.view==='orders'?(A.editorVisible()?'editor':'orders'):e.detail.view);});
 });
 $('backToListBtn').addEventListener('click',e=>{if(!returnToProducts)return;e.preventDefault();e.stopImmediatePropagation();show(returnStatusView,{replace:true}).then(ok=>{if(ok)returnToProducts=false;});},true);
 function historyTarget(state,hash){
  if(hash==='#design-ideas')return {owner:'unified',view:'designIdeas'};
  if(hash==='#retail-orders')return {owner:'unified',view:'retailOrders'};
  if(/^#retail-order=AS-[a-z0-9-]+$/i.test(hash))return {owner:'unified',view:'retailOrders',code:hash.slice(14)};
  if(hash==='#login')return {owner:'unified',view:'home'};
  if(/^#company-[A-Za-z]+$/.test(hash))return {owner:'unified',view:hash.slice(1)};
  if(state?.aiselReference||/^#references?$|^#reference=/.test(hash))return {owner:'reference',view:'references'};
  if(/^#design-meeting-presentation\?/.test(hash))return {owner:'unified',view:'designmeeting',id:hash};
  if(state?.aiselDesignMeeting||/^#design-meeting(?:=|$)/.test(hash))return {owner:'meeting',view:'designmeeting'};
  if(/^#meeting-materials(?:\?|$)/.test(hash))return {owner:'unified',view:'meetingmaterials',id:hash};
  if(hash==='#moodboards')return {owner:'unified',view:'moodboards'};
  if(state?.aiselUnified)return {owner:'unified',view:state.view,code:state.code,id:state.id};
  if(state?.aisel)return {owner:'legacy',view:state.view==='editor'?'editor':state.view==='sales'?'sales':'orders'};
  return null;
 }
 function restoreLocation(previous){history.replaceState(previous.state,'',previous.url);}
 // Capture cross-module browser navigation before legacy/detail listeners can hide unsaved input.
 window.AiselUnifiedNavigationPreflight=async e=>{
  if(replayingPop)return;
  landingOpen=false;
  const target=historyTarget(e.state,location.hash);if(!target)return;
  const previous=lastLocation,next={state:e.state,url:location.href};
  if(!allowedView(target.view)){e.stopImmediatePropagation();restoreLocation(previous);info('이 메뉴는 담당 권한이 있는 계정에서 사용할 수 있습니다.');return;}
  if(target.owner!=='unified'&&target.view===current){lastLocation=next;return;}
  e.stopImmediatePropagation();
  if(busy){restoreLocation(previous);const id=target.id||(target.owner==='reference'&&new URL(next.url).hash.startsWith('#reference=')?decodeURIComponent(new URL(next.url).hash.slice(11)):undefined);await show(target.view,{history:true,code:target.code,id});return;}
  if(target.owner==='unified'){
   if(!await show(target.view,{history:false,code:target.code,id:target.id})){restoreLocation(previous);return;}
   lastLocation=next;return;
  }
  let completed=false;
  try{
   busy=true;
   if(!await navigationWait(guard(target.view))){restoreLocation(previous);return;}
   if(target.owner==='reference'){
    const id=new URL(next.url).hash.startsWith('#reference=')?decodeURIComponent(new URL(next.url).hash.slice(11)):undefined;
    if(await RC.show({history:false,id,preserveDetail:!!id})===false){restoreLocation(previous);return;}
   }else if(target.owner==='meeting'){
    if(await DM.show({history:false,preserveDetail:true})===false){restoreLocation(previous);return;}
   }else{returnToProducts=false;A.hide();select(target.view);}
   select(target.view);lastLocation=next;
   // Their own handlers restore list/detail scroll after the shared leave guard succeeds.
   replayingPop=true;
   try{window.dispatchEvent(new PopStateEvent('popstate',{state:next.state}));}finally{replayingPop=false;}
   completed=true;
  }catch(error){restoreLocation(previous);info(error.message||'화면을 열지 못했습니다.');}
  finally{busy=false;drainNavigation(completed);}
 };
 window.AiselUnified={show,home(){landingOpen=false;initialRoutePending=false;return show('home');},get view(){return current;}};
 // Conversion and reopening a linked meeting use the same save guard, route and
 // acknowledged editor load as every other cross-menu workorder navigation.
 if(window.AiselDesignMeetingAdapter)window.AiselDesignMeetingAdapter.open=code=>show('editor',{code});
 applyRole();
 // An initial URL is opened only after the access grant arrives. Opening a
 // collection earlier races auth restoration and can replace its detail hash
 // with the role's landing page.
 function requestedLocation(locationSnapshot){
  const hash=locationSnapshot?.hash??location.hash;
  try{
   if(/^#reference=/.test(hash))return {view:'references',id:decodeURIComponent(hash.slice(11))};
   if(/^#references?$/.test(hash))return {view:'references'};
   if(/^#design-meeting-presentation\?/.test(hash))return {view:'designmeeting',id:hash};
   if(/^#design-meeting(?:=|$)/.test(hash))return {view:'designmeeting',id:hash.startsWith('#design-meeting=')?decodeURIComponent(hash.slice(16)):null};
   if(/^#meeting-materials(?:\?|$)/.test(hash))return {view:'meetingmaterials',id:hash};
   if(hash==='#moodboards')return {view:'moodboards'};
   if(hash==='#retail-orders')return {view:'retailOrders'};
   if(/^#retail-order=AS-[a-z0-9-]+$/i.test(hash))return {view:'retailOrders',code:hash.slice(14)};
   if(/^#workorder=/.test(hash))return {view:allowedView('retailOrders')?'retailOrders':'editor',code:decodeURIComponent(hash.slice(11))};
   const reloadCode=window.AiselReloadStartup?.workorderCode;
   if(reloadCode)return {view:allowedView('retailOrders')?'retailOrders':'editor',code:reloadCode};
   if(hash==='#login')return {view:'home'};
   if(hash==='#design-ideas')return {view:'designIdeas'};
   if(hash==='#workorders')return {view:allowedView('retailOrders')?'retailOrders':'orders'};
   if(/^#company-[A-Za-z]+$/.test(hash))return {view:hash.slice(1)};
   if(hash==='#operations')return {view:'operations'};
   if(hash==='#staff')return {view:'staff'};
   if(hash==='#permission-audit')return {view:'permissionaudit'};
   if(hash==='#sales')return {view:'sales'};
   if(hash==='#products')return {view:'products'};
   if(hash==='#samples')return {view:'samples'};
   const code=new URLSearchParams(locationSnapshot?.search??location.search).get('code');if(code)return {view:allowedView('retailOrders')?'retailOrders':'editor',code};
  }catch(_){}
  return null;
 }
 async function openInitialLocation(){
  initialRouteInFlight=true;
  try{
  const requested=requestedLocation(initialLocation),target=requested&&allowedView(requested.view)?requested:{view:landingView()};
  const hash=location.hash,intent=navigationRevision,uid=window.AiselAccess.session?.uid;
  const opened=await show(target.view,{history:target!==requested,replace:true,code:target.code,id:target.id});
  if(opened&&target.view==='editor')return true;
  if(!opened&&!current&&uid===window.AiselAccess.session?.uid)return show(landingView(),{replace:true});
  if(!opened||target.view!=='designmeeting'||!target.id||target.id.startsWith('#design-meeting-presentation?'))return opened;
  if(intent!==navigationRevision||hash!==location.hash||uid!==window.AiselAccess.session?.uid||current!=='designmeeting'||!allowedView('designmeeting'))return false;
  return await DM.open(target.id,{history:false});
  }finally{initialRouteInFlight=false;}
 }
 if(window.AiselAccess?.session){initialRoutePending=false;openInitialLocation().catch(error=>info(error.message));}
 // Reuse existing Firebase auth restoration; do not perform another role lookup.
 // The member app is normally lazy. Restore it only when this device has a recent landing hint.
 try{
  const hint=JSON.parse(localStorage.getItem(landingKey)),age=Date.now()-hint?.checkedAt;
  if(landingOpen&&hint?.uid&&validRoles.includes(hint.role)&&age>=0&&age<86400000&&window.firebase&&!(firebase.apps||[]).some(app=>app.name==='aiselDesignMeeting'))firebase.initializeApp(firebase.app().options,'aiselDesignMeeting');
 }catch(_){}
 for(const app of window.firebase?.apps||[]){try{app.auth().onAuthStateChanged(()=>queueMicrotask(restoreLanding));}catch(_){} }
 initCommonSession();

 function initCommonSession(){
  const sdk=window.firebase;if(!sdk?.auth||!sdk.apps?.length)return;
  let app,auth;
  try{app=sdk.apps.find(a=>a.name==='aiselSalesReadOnly')||sdk.initializeApp(sdk.app().options,'aiselSalesReadOnly');auth=app.auth();}catch(_){return;}
  const header=$('appBrandHeader'),button=document.createElement('button');button.id='aiselSessionButton';button.type='button';button.textContent='로그인';button.setAttribute('aria-haspopup','dialog');header.append(button);
  const dialog=document.createElement('dialog');dialog.id='aiselAccountDialog';dialog.className='noprint';dialog.setAttribute('aria-labelledby','aiselAccountTitle');
  dialog.innerHTML='<div class="account-heading"><h2 id="aiselAccountTitle">로그인</h2><button type="button" id="aiselAccountClose" aria-label="계정 창 닫기">×</button></div><p id="aiselAccountIdentity"></p><p id="aiselAccountStatus" role="status" aria-live="polite"></p><form id="aiselEmailLogin"><label for="aiselLoginEmail">아이디</label><input id="aiselLoginEmail" type="text" autocomplete="username" required><label for="aiselLoginPassword">비밀번호</label><input id="aiselLoginPassword" type="password" autocomplete="current-password" required><button type="submit">로그인</button><button id="aiselResetPassword" type="button">로그인 도움말</button></form><div class="account-actions"><button type="button" id="aiselAccountGoogle">Google 계정으로 로그인</button><button type="button" id="aiselMeetingTools" hidden>디자인회의 설정</button><button type="button" id="aiselAccountLogout" hidden>로그아웃</button></div>';
  // Native keyboard dictation is ordinary text input; no recording or AI calls.
  const dictationHelp=document.createElement('details');dictationHelp.id='aiselDictationHelp';
  dictationHelp.innerHTML='<summary>말로 입력 안내</summary><ol><li>글을 쓸 칸을 눌러 키보드를 여세요.</li><li>키보드의 마이크를 누르고 말하세요.</li><li>입력된 글을 확인한 뒤 기존 저장 버튼을 누르세요.</li></ol><p>메모·수정사항·상품명·검색어를 말로 입력할 수 있어요. 선택·체크·저장 버튼은 손으로 눌러주세요.</p><details><summary>마이크가 안 보일 때</summary><p><strong>아이폰</strong><br>설정 → 일반 → 키보드 → 받아쓰기 활성화를 켜세요.</p><p><strong>갤럭시</strong><br>설정 → 일반 → 삼성 키보드 설정 → 음성 입력에서 확인하세요. 기기와 키보드에 따라 메뉴·마이크 위치가 달라요.</p></details><p class="dictation-help-note">휴대폰 기본 키보드의 음성 입력을 사용해요. 앱에서 녹음을 시작하는 버튼은 아닙니다.</p>';
  dialog.append(dictationHelp);
  document.body.append(dialog);document.body.dataset.aiselCommonSession='ready';
  const google=$('aiselAccountGoogle'),logoutButton=$('aiselAccountLogout'),meetingTools=$('aiselMeetingTools'),status=$('aiselAccountStatus'),identity=$('aiselAccountIdentity');
  let resolveInitialized;const initialized=new Promise(resolve=>{resolveInitialized=resolve;});
  let generation=0,previousUid,authReady=false,suppressMigration=false,migration=null,sessionBusy=false,loginFlight=null,resolveLogin=null,rejectLogin=null;
  let normalization=null,normalizedUid=null,loggingOut=false,normalizationError='',saveGuardDepth=0;
  const listeners=new Set(),sameProject=a=>a.options?.projectId===app.options?.projectId;
  const currentUser=()=>auth.currentUser||null;
  const cancelled=()=>Object.assign(Error('로그인을 취소했습니다.'),{code:'auth/popup-closed-by-user'});
  function renderAccount(){const user=currentUser();button.textContent=user?'계정':'로그인';button.setAttribute('aria-label',user?'로그인 계정과 로그아웃':'로그인');$('aiselAccountTitle').textContent=user?'계정':'로그인';identity.textContent=window.AiselAccess?.session?.loginId||user?.email||'';identity.hidden=!user;google.hidden=!!user&&!normalizationError;google.textContent=user?'계정 연결 확인':'Google 계정으로 로그인';logoutButton.hidden=!user;logoutButton.disabled=sessionBusy;meetingTools.hidden=!user||!allowedView('designmeeting');$('aiselEmailLogin').hidden=!!user;meetingTools.disabled=sessionBusy;}
  function sessionDetail(reason){const user=currentUser();return {uid:user?.uid||null,email:user?.email||'',generation,reason};}
  function clearNormalizationError(){if(normalizationError&&notice.textContent===normalizationError)info();normalizationError='';}
  function syncFrame(reason='sync',requestId){post('aisel-session-change',{...sessionDetail(reason),requestId});}
  function publish(reason){
   const user=currentUser(),uid=user?.uid||null,old=previousUid;renderAccount();if(uid===old)return;
   previousUid=uid;generation++;normalizedUid=null;clearNormalizationError();if(old&&uid!==old)suppressMigration=true;
   const detail={...sessionDetail(reason),previousUid:old||null};
   window.dispatchEvent(new CustomEvent('aisel-session-change',{detail}));listeners.forEach(fn=>{try{fn(detail);}catch(_){}});syncFrame(reason);
  }
  async function settle(){saveGuardDepth++;try{if(!await A.leave())return false;if(!await DM.canLeave())return false;if(!await RC.canLeave())return false;if(window.AiselMoodboards&&!await window.AiselMoodboards.save())return false;return true;}finally{saveGuardDepth--;}}
  function conflictingSessions(uid){return sdk.apps.filter(a=>a!==app&&sameProject(a)).filter(a=>{try{const other=a.auth().currentUser;return other?.uid&&!other.isAnonymous&&other.uid!==uid;}catch(_){return false;}});}
  function ready(options={}){
   const user=currentUser(),uid=user?.uid||null;if(!uid){normalizedUid=null;return Promise.resolve(null);}
   // A collection save inside our own guard already uses the canonical token.
   // Let that guarded request finish; awaiting its parent normalization would deadlock.
   if(options.allowGuardRequest===true&&saveGuardDepth>0)return Promise.resolve(user);
   if(loggingOut)return Promise.reject(Object.assign(Error('로그아웃 중입니다.'),{code:'session_changed'}));
   if(normalization)return normalization.uid===uid?normalization.promise:normalization.promise.catch(()=>{}).then(ready);
   if(!conflictingSessions(uid).length){normalizedUid=uid;clearNormalizationError();return Promise.resolve(user);}
   normalizedUid=null;const expected=generation,entry={uid,promise:null};
   entry.promise=(async()=>{
    if(!await settle())throw Object.assign(Error('입력한 내용을 저장한 뒤 계정 연결을 다시 확인해주세요.'),{code:'save_pending'});
    if(expected!==generation||uid!==currentUser()?.uid)throw Object.assign(Error('로그인 계정이 변경되었습니다.'),{code:'session_changed'});
    for(const other of conflictingSessions(uid)){
     if(expected!==generation||uid!==currentUser()?.uid||loggingOut)throw Object.assign(Error('로그인 계정이 변경되었습니다.'),{code:'session_changed'});
     const otherUid=other.auth().currentUser?.uid;if(otherUid&&otherUid!==uid)await other.auth().signOut();
    }
    if(expected!==generation||uid!==currentUser()?.uid||conflictingSessions(uid).length)throw Object.assign(Error('계정 연결 해제를 확인하지 못했습니다. 다시 확인해주세요.'),{code:'session_changed'});
    normalizedUid=uid;clearNormalizationError();return currentUser();
   })().catch(error=>{if(expected===generation&&uid===currentUser()?.uid){normalizationError=error.message;status.textContent=error.message;info(error.message);}throw error;}).finally(()=>{if(normalization===entry)normalization=null;renderAccount();});
   normalization=entry;return entry.promise;
  }
  function finishLogin(error,result){const resolve=resolveLogin,reject=rejectLogin;resolveLogin=rejectLogin=null;loginFlight=null;if(error)reject?.(error);else resolve?.(result);}
  function login(){
   if(currentUser())return ready().then(user=>({user}));if(loginFlight)return loginFlight;
   loginFlight=new Promise((resolve,reject)=>{resolveLogin=resolve;rejectLogin=reject;});const result=loginFlight;
   renderAccount();status.textContent='입력한 내용을 확인하고 있습니다.';google.disabled=true;dialog.showModal();
   Promise.all([settle(),migration||Promise.resolve()]).then(([ok])=>{if(!loginFlight)return;if(ok&&currentUser()){finishLogin(null,{user:currentUser()});dialog.close();}else if(ok){status.textContent='';google.disabled=false;}else{status.textContent='입력한 내용을 저장한 뒤 다시 로그인해주세요.';finishLogin(Object.assign(Error(status.textContent),{code:'save_pending'}));}}).catch(error=>{status.textContent=error.message||'입력한 내용을 확인하지 못했습니다.';finishLogin(error);});
   return result;
  }
  async function signInWithStaffPassword(loginId,password){
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),25000);
   try{
    const response=await fetch('https://asia-southeast1-aisel-workorder.cloudfunctions.net/staffLoginV247',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',signal:controller.signal,body:JSON.stringify({loginId,password})});
    const result=await response.json();
    if(!response.ok||result.ok!==true||typeof result.customToken!=='string'||!result.customToken)throw Object.assign(Error('로그인하지 못했습니다.'),{code:response.status===429?'auth/too-many-requests':'auth/invalid-credential'});
    return await auth.signInWithCustomToken(result.customToken);
   }finally{clearTimeout(timeout);}
  }
  $('aiselEmailLogin').addEventListener('submit',event=>{
   event.preventDefault();if(sessionBusy||!loginFlight||!event.target.reportValidity())return;
   sessionBusy=true;suppressMigration=true;status.textContent='로그인 중…';renderAccount();
   const password=$('aiselLoginPassword'),loginId=$('aiselLoginEmail').value.trim();
   // Staff passwords are checked by the owner-managed server credential store.
   // The internal Firebase email alias must use that same route, never email/password auth.
   const staffId=loginId.toLowerCase().replace(/@staff\.aisel\.invalid$/,'');
   const signIn=staffId.includes('@')?auth.signInWithEmailAndPassword(loginId,password.value):signInWithStaffPassword(staffId,password.value);
   Promise.resolve(signIn).then(async result=>{
    password.value='';publish('login');await ready();await verifySession();finishLogin(null,result);dialog.close();
   }).catch(error=>{status.textContent=/too-many-requests/.test(error.code||'')?'로그인 시도가 많습니다. 잠시 후 다시 시도해주세요.':'아이디와 비밀번호를 확인해주세요.';}).finally(()=>{password.value='';sessionBusy=false;renderAccount();});
  });
  window.addEventListener('aisel-access-change',renderAccount);
  $('aiselResetPassword').addEventListener('click',()=>{
   if(sessionBusy)return;
   status.textContent='비밀번호를 잊었거나 로그인이 안 되면 대표님에게 확인해주세요.';
  });
  google.addEventListener('click',()=>{
   if(sessionBusy||google.disabled)return;
   if(currentUser()){
    sessionBusy=true;google.disabled=true;status.textContent='계정 연결을 확인하고 있습니다.';
    ready().then(user=>{status.textContent='';finishLogin(null,{user});dialog.close();},error=>{status.textContent=error.message;}).finally(()=>{sessionBusy=false;google.disabled=false;renderAccount();});return;
   }
   if(!loginFlight)return;sessionBusy=true;google.disabled=true;status.textContent='로그인 중…';suppressMigration=true;
   const provider=new sdk.auth.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
   // Invoke the popup synchronously from this click, after the save guard has settled.
   let popup;try{popup=auth.signInWithPopup(provider);}catch(error){popup=Promise.reject(error);}
   Promise.resolve(popup).then(async result=>{publish('login');await ready();status.textContent='';finishLogin(null,result);dialog.close();}).catch(error=>{status.textContent=normalizationError||(/popup-closed-by-user|cancelled-popup-request/.test(error?.code||'')?'로그인을 취소했습니다. 다시 로그인할 수 있습니다.':'로그인하지 못했습니다. 다시 시도해주세요.');}).finally(()=>{sessionBusy=false;google.disabled=false;renderAccount();});
  });
  function frameDisconnect(){
   if(!frame?.contentWindow)return Promise.resolve();const target=frame.contentWindow,requestId='session-'+crypto.randomUUID();
   return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{window.removeEventListener('message',receive);reject(Error('샘플 시트 연결 해제를 확인하지 못했습니다. 다시 로그아웃해주세요.'));},12000);
    function receive(e){if(e.origin!==location.origin||e.source!==target||e.data?.type!=='aisel-session-cleared'||e.data.requestId!==requestId)return;clearTimeout(timer);window.removeEventListener('message',receive);e.data.ok?resolve():reject(Error('샘플 시트 연결 해제를 확인하지 못했습니다.'));}
    window.addEventListener('message',receive);target.postMessage({type:'aisel-session-change',...sessionDetail('logout'),uid:null,email:'',requestId},location.origin);
   });
  }
  async function logout(){
   await window.AiselManagement?.lock();
   if(sessionBusy)return false;sessionBusy=true;renderAccount();status.textContent='입력한 내용을 확인하고 있습니다.';
   try{
    if(!await settle()){status.textContent='입력한 내용을 저장한 뒤 다시 로그아웃해주세요.';return false;}
    suppressMigration=true;loggingOut=true;if(migration)await migration.catch(()=>{});if(normalization)await normalization.promise.catch(()=>{});await frameDisconnect();
    const outcomes=await Promise.allSettled(sdk.apps.filter(a=>{const user=a.auth().currentUser;return sameProject(a)&&user&&!user.isAnonymous;}).map(a=>a.auth().signOut()));publish('logout');
    if(outcomes.some(r=>r.status==='rejected'))throw Error('일부 연결을 해제하지 못했습니다. 다시 로그아웃해주세요.');
    status.textContent='';dialog.close();return true;
   }catch(error){status.textContent=error.message||'로그아웃하지 못했습니다.';return false;}finally{loggingOut=false;sessionBusy=false;renderAccount();}
  }
  async function verifySession(){
   const expected=generation,uid=currentUser()?.uid;if(!uid)return;
   try{
    const access=await window.AiselAccess.refresh();
    if(expected!==generation||uid!==currentUser()?.uid)return;
    knownRole=access.role;rememberRole(knownRole);applyRole();restoreLanding();
    if(!staffEntry&&!access.permissions?.ownOnly&&currentUser()?.emailVerified&&DM.verifyAccess)await DM.verifyAccess();
   }catch(error){if(expected===generation&&uid===currentUser()?.uid)info(error.message||'메뉴 권한을 확인하지 못했습니다.');}
  }
  function requestLogin(){return login().then(async result=>{await verifySession();return result;});}
  button.addEventListener('click',()=>{if(currentUser()){renderAccount();status.textContent=normalizationError;dialog.showModal();}else requestLogin().catch(error=>{if(!/popup-closed-by-user|cancelled-popup-request/.test(error?.code||''))info(error.message||'로그인하지 못했습니다.');});});
  logoutButton.addEventListener('click',logout);
  meetingTools.addEventListener('click',async()=>{if(sessionBusy)return;dialog.close();if(current==='designmeeting'||await show('designmeeting'))DM.openTools?.();});
  $('aiselAccountClose').addEventListener('click',()=>{if(!sessionBusy)dialog.close();});
  dialog.addEventListener('cancel',event=>{if(sessionBusy)event.preventDefault();});dialog.addEventListener('close',()=>{$('aiselLoginPassword').value='';if(loginFlight&&!sessionBusy)finishLogin(cancelled());});
  async function reauthenticateWithPassword(password){
   const user=currentUser(),s=window.AiselAccess?.session;if(!user||user.uid!==s?.uid)throw Error('로그인 상태를 확인해 주세요.');
   if(s.credentialMode==='owner_managed'){const result=await signInWithStaffPassword(s.loginId,password);if(result.user.uid!==user.uid)throw Error('계정이 변경되었습니다.');return result;}
   return user.reauthenticateWithCredential(sdk.auth.EmailAuthProvider.credential(user.email,password));
  }
  window.AiselAuth={currentUser,ready,initialized,login,requestLogin,logout,reauthenticateWithPassword,subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},syncFrame,get generation(){return generation;},get normalized(){return normalizedUid===(currentUser()?.uid||null)&&!normalizationError;}};
  window.dispatchEvent(new CustomEvent('aisel-session-ready'));
  async function adoptExistingSession(){
   if(!authReady||currentUser()||suppressMigration||migration||loginFlight||sessionBusy||typeof auth.updateCurrentUser!=='function')return;
   const prior=sdk.apps.filter(a=>a!==app&&sameProject(a)&&a.name!=='aiselShootingSamples').map(a=>{try{return a.auth().currentUser;}catch(_){return null;}}).find(user=>user?.uid&&user.emailVerified);
   if(!prior)return;migration=Promise.resolve(auth.updateCurrentUser(prior));try{await migration;publish('restore');}catch(_){/* Existing session remains intact; sign-in can be retried from the common entry. */}finally{migration=null;}
  }
  auth.onAuthStateChanged(()=>{authReady=true;publish('auth');if(!loggingOut)ready().then(scheduleGalleryWarm).catch(()=>{});Promise.resolve(adoptExistingSession()).then(resolveInitialized,resolveInitialized);});
  for(const other of sdk.apps.filter(a=>a!==app&&sameProject(a))){try{other.auth().onAuthStateChanged(()=>{adoptExistingSession();if(currentUser()&&!loggingOut)ready().catch(()=>{});});}catch(_){} }
  renderAccount();
 }
})();






