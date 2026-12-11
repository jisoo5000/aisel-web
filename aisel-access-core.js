/* Account-scoped access transport. Backend policy, never display names, grants access. */
(function(root){
 'use strict';
 const endpoint='https://asia-southeast1-aisel-workorder.cloudfunctions.net/accessV233';
 const rolloutUrl='https://aisel-workorder-default-rtdb.asia-southeast1.firebasedatabase.app/aiselAccess/v1/config/enabled.json';
 const listeners=new Set(),controllers=new Set();
 let session=null,epoch=0,flight=null,started=false,timer=null,lastError='';
 const edition=document.documentElement?.dataset?.appEdition;
 const scopedEntry=edition==='staff'||edition==='owner';
 const auth=()=>root.AiselAuth,user=()=>auth()?.currentUser?.();
 const changed=()=>Object.assign(Error('로그인 계정이 변경되었습니다. 다시 확인해주세요.'),{code:'session_changed'});
 function emit(){
  if(scopedEntry){
   const html=document.documentElement;
   html.toggleAttribute('data-entry-editor',!!session&&['owner','designer'].includes(session.role)&&session.permissions?.views?.includes('orders')===true);
   html.toggleAttribute('data-entry-ready',!!session);
  }
  for(const fn of listeners)try{fn(session,lastError);}catch(error){console.error(error);}root.dispatchEvent(new CustomEvent('aisel-access-change',{detail:{session,error:lastError}}));}
 function watchWorkorderList(db, account, notify) {
  const owner = account.role === 'owner';
  const index = db.ref('workorderIndex');
  const access = db.ref('aiselAccess/v1');
  const roster = owner ? index : access.child('byUid').child(account.uid);
  const connection = db.ref('.info/connected');
  const records = new Map();
  let connected = false, loaded = false, stopped = false, failed = false, queued = false;
  let rosterListening = false;
  const waiters = new Set();

  function ready() {
   return connected && loaded && !failed && [...records.values()].every(row => row.itemReady && row.assignmentReady);
  }
  function publish() {
   if (queued || stopped) return;
   queued = true;
   queueMicrotask(() => {
    queued = false;
    if (stopped) return;
    if (ready() || failed) {
     for (const resolve of waiters) resolve();
     waiters.clear();
    }
    if (ready() || failed) notify();
   });
  }
  function listen(row, ref, field) {
   const receive = snapshot => {
    if (records.get(row.code) !== row || stopped) return;
    row[field] = snapshot ? snapshot.val() : null;
    row[field+'Ready'] = true;
    publish();
   };
   row.subscriptions.push([ref, receive]);
   ref.on('value', receive, () => receive(null));
  }
  function remove(row) {
   records.delete(row.code);
   for (const [ref, receive] of row.subscriptions) ref.off('value', receive);
  }
  function rosterChanged(snapshot) {
   if (stopped) return;
   const values = snapshot.val() || {};
   if (!owner && Object.keys(values).length > 5000) {unavailable();return;}
   for (const [code, row] of records) if (!Object.hasOwn(values, code)) remove(row);
   for (const code of Object.keys(values)) {
    let row = records.get(code);
    if (!row) {
     row = {code, subscriptions:[], itemReady:owner, assignmentReady:false};
     records.set(code, row);
     listen(row, access.child('assignments').child(code), 'assignment');
     if (!owner) listen(row, index.child(code), 'item');
    }
    if (owner) row.item = values[code];
   }
   loaded = true;
   publish();
  }
  function unavailable() {
   for (const row of records.values()) remove(row);
   failed = true;
   publish();
  }
  function connectionChanged(snapshot) {
   connected = snapshot.val() === true;
   if (connected && !rosterListening) {
    failed = false;
    rosterListening = true;
    roster.on('value', rosterChanged, unavailable);
   } else if (!connected && rosterListening) {
    roster.off('value', rosterChanged);
    rosterListening = false;
    loaded = false;
    for (const row of records.values()) remove(row);
   }
  }
  connection.on('value', connectionChanged);
  return {
   async read() {
    if (!ready() && !failed && !stopped) {
     await new Promise(resolve => {
      const wake = () => {clearTimeout(timer); waiters.delete(wake); resolve();};
      const timer = setTimeout(wake, 6000);
      waiters.add(wake);
     });
    }
    if (!ready() || stopped) return null;
    const items = {}, assignments = {};
    for (const [code, row] of records) {
     const a = row.assignment;
     if (!row.item || (!owner && (!a || a.ownerOnly === true || a.assigneeUid !== account.uid))) continue;
     items[code] = row.item;
     if (a) assignments[code] = Object.fromEntries(['assigneeUid','assigneeName','creatorUid','creatorName','revision','editorUids'].filter(key=>Object.hasOwn(a,key)).map(key=>[key,a[key]]));
    }
    return {ok:true, items, assignments};
   },
   stop() {
    stopped = true;
    connection.off('value', connectionChanged);
    roster.off('value', rosterChanged);
    for (const row of records.values()) remove(row);
    for (const wake of waiters) wake();
    waiters.clear();
   }
  };
 }
 let workorderList = null, listScope = '';
 function closeWorkorderList() {
  workorderList?.stop();
  workorderList = null;
  listScope = '';
 }
 async function currentWorkorderList(account) {
  // Recheck the server-managed identity before reusing any list data.
  await refresh();
  if (!session?.permissions?.views?.includes('orders') || !session.active || session.legacy || session.passwordChangeRequired || session.uid !== account.uid ||
      !(session.role === 'owner' || (session.role === 'designer' && session.permissions?.ownOnly))) return null;
  const app = root.firebase?.apps?.find(candidate => candidate.name === 'aiselSalesReadOnly');
  if (!app || app.auth().currentUser?.uid !== account.uid) return null;
  const scope = JSON.stringify([epoch, account.uid, session.role, session.revision, session.credentialVersion]);
  if (listScope !== scope) {
   closeWorkorderList();
   listScope = scope;
   workorderList = watchWorkorderList(app.database(), session, () => {
    if (listScope === scope && !document.hidden) root.dispatchEvent(new CustomEvent('aisel-access-workorders-changed'));
   });
  }
  return workorderList.read();
 }
 function clear(){closeWorkorderList();epoch++;session=null;flight=null;lastError='';for(const controller of controllers)controller.abort();controllers.clear();emit();}
 async function request(action,payload={}){
  const expected=epoch,account=user(),generation=auth()?.generation;
  if(!account?.uid||account.isAnonymous)throw Object.assign(Error('로그인해주세요.'),{code:'unauthenticated'});
  if(session?.legacy&&action!=='session')throw Object.assign(Error('로그인 후 계정 권한을 확인해주세요.'),{code:'permission_denied'});
  if(scopedEntry&&action!=='session'&&(!session||session.uid!==account.uid))throw Object.assign(Error('계정 권한을 먼저 확인해주세요.'),{code:'permission_denied'});
  await auth().ready();const token=await account.getIdToken();
  if(expected!==epoch||account.uid!==user()?.uid||generation!==auth()?.generation)throw changed();
  if(action==='listWorkorders' && scopedEntry){
   const value=await currentWorkorderList(account);
   if(expected!==epoch||account.uid!==user()?.uid||generation!==auth()?.generation||!session?.active)throw changed();
   if(value)return value;
  }
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),25000);controllers.add(controller);
  try{
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({...payload,action,...(root.AiselManagement?.proof()?{managementSession:root.AiselManagement.proof()}:{})}),credentials:'omit',cache:'no-store',signal:controller.signal});
   const result=await response.json();
   if(expected!==epoch||account.uid!==user()?.uid||generation!==auth()?.generation)throw changed();
   if(!response.ok||result.ok!==true){
    const code=result.code||result.error||'access_failed';
    const messages={management_login_required:'관리 영역에 다시 로그인해주세요.',invalid_login_id:'아이디는 영문 소문자로 시작하는 영문·숫자·밑줄 4~32자로 입력해주세요.',login_id_exists:'이미 등록된 아이디입니다.',password_change_required:'대표님에게 비밀번호 설정을 요청해주세요.',owner_password_management_required:'비밀번호는 대표님만 설정할 수 있습니다.',owner_managed_login_required:'로그아웃한 뒤 대표님에게 받은 아이디와 비밀번호로 다시 로그인해주세요.',invalid_password:'비밀번호는 12~128자로 입력해주세요.',credential_busy:'비밀번호 변경 처리 중입니다. 잠시 후 다시 시도해주세요.',password_reissue_required:'대표님에게 비밀번호 재발급을 요청해주세요.',permission_denied:'이 계정으로 사용할 수 없는 자료입니다.',unauthenticated:'로그인 후 다시 확인해주세요.',protection_not_active:'접근 제한 준비를 먼저 완료해주세요. 계정은 아직 중지되지 않았습니다.',email_already_exists:'이미 등록된 이메일입니다. 기존 계정 연결을 이용해주세요.',invalid_staff:'이름·이메일·12자 이상의 초기 비밀번호를 확인해주세요.',revision_conflict:'다른 곳에서 변경된 정보입니다. 목록을 다시 열어 확인해주세요.',assignment_conflict:'담당자가 변경된 자료입니다. 대상을 다시 확인해주세요.',unknown_member:'직원이 이 앱에서 먼저 로그인했는지와 입력한 이메일을 확인해주세요.',email_verification_required:'이메일 인증이 완료된 계정만 연결할 수 있습니다. 직원의 로그인과 이메일 인증을 먼저 완료해주세요.',staff_role_conflict:'기존 직원 권한과 다릅니다. 현재 등록된 권한을 선택해주세요.',managed_profile_conflict:'이미 관리 중인 계정의 이메일 또는 권한과 다릅니다. 직원 목록에서 현재 정보를 확인해주세요.',workorder_exists:'이미 사용 중인 품번입니다. 새 품번을 선택해주세요.',sales_source_not_ready:'판매성과 연결을 준비 중입니다. 잠시 후 다시 확인해주세요.'};
    throw Object.assign(Error(messages[code]||result.message||'계정 권한을 확인하지 못했습니다. 다시 시도해주세요.'),{code});
   }
   return result;
  }finally{clearTimeout(timeout);controllers.delete(controller);}
 }
 // The legacy workorder app was public before account rollout. Its existing
 // path remains available only after a fresh, exact server flag confirms that
 // protection is not active. No cached flag or failed authenticated request
 // can grant this mode, and it never grants sales, staff or collection access.
 async function guestSession(expected){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);controllers.add(controller);
  try{
   const response=await fetch(rolloutUrl,{method:'GET',credentials:'omit',cache:'no-store',signal:controller.signal});
   if(!response.ok)throw Error('접근 설정을 확인하지 못했습니다. 다시 연결해주세요.');
   const value=await response.json();
   if(expected!==epoch||user()&&!user().isAnonymous)throw changed();
   if(value!==null&&value!==false&&value!==true)throw Error('접근 설정을 확인하지 못했습니다. 다시 연결해주세요.');
   if(value===true)return null;
   return {ok:true,uid:'',role:'legacy',active:true,enabled:false,legacy:true,permissions:{views:['orders','editor'],ownOnly:false}};
  }finally{clearTimeout(timeout);controllers.delete(controller);}
 }
 function refresh(){
  if(flight)return flight;
  const expected=epoch,account=user();
  const proof=!account||account.isAnonymous?(scopedEntry?Promise.resolve(null):guestSession(expected)):request('session');
  const next=proof.then(value=>{if(expected!==epoch)throw changed();if(scopedEntry&&value){
    const common=value.active===true&&value.uid===account?.uid&&!value.legacy&&!value.passwordChangeRequired;
    const roleOk=edition==='owner'?value.role==='owner':['owner','designer','md','logistics','cs'].includes(value.role);
    const assignmentOk=value.role!=='designer'||value.permissions?.ownOnly===true;
    if(!common||!roleOk||!assignmentOk)throw Object.assign(Error(edition==='owner'?'대표 계정으로 로그인해주세요.':'이 계정의 작업 권한을 확인해주세요.'),{code:'permission_denied'});
   }
   const signature=JSON.stringify(value);lastError='';if(JSON.stringify(session)!==signature){closeWorkorderList();session=value;emit();}return session;}).catch(error=>{if(expected===epoch){closeWorkorderList();session=null;lastError=error.message;emit();}throw error;}).finally(()=>{if(flight===next)flight=null;});
  flight=next;return next;
 }
 function subscribe(fn){listeners.add(fn);fn(session,lastError);return ()=>listeners.delete(fn);}
 function allowed(view){if(!session?.active)return false;return session.permissions?.views?.includes(view==='editor'?'orders':view)===true;}
 // A legacy listener requires either a verified account or the confirmed
 // pre-rollout guest workorder mode. Protected staff use scoped APIs.
 function watchLegacy(ref,event,callback,error){
  let attached=false,boundUid='',handler=null;
  return subscribe(value=>{
   const allow=!!value?.active&&!value.permissions?.ownOnly&&(!scopedEntry||value.role==='owner'),uid=value?.uid||'';
   if(allow===attached&&(!allow||uid===boundUid))return;
   if(attached&&handler)ref.off(event,handler);attached=allow;boundUid=uid;
   if(!allow){handler=null;return;}
   const expected=epoch;
   handler=snapshot=>{if(attached&&expected===epoch&&session?.uid===uid&&!session.permissions?.ownOnly)callback(snapshot);};
   ref.on(event,handler,error||(()=>{}));
  });
 }
 // Display projection only: legacy designer remains the original document field.
 function projectWorkorders(items,assignments={}){
  return Object.fromEntries(Object.entries(items||{}).map(([code,item])=>{
   const projected={...item};
   if(Object.prototype.hasOwnProperty.call(assignments,code))projected.currentAssigneeName=String(assignments[code]?.assigneeName||'').trim();
   return [code,projected];
  }));
 }
 // The authenticated account supplies only the default for a NEW workorder.
 // UI readiness only. The server and database rules independently authenticate
 // managed staff; never mutate Firebase's emailVerified claim.
 function collectionIdentity(account){
  if(!account?.uid||account.isAnonymous)return false;
  if(account.emailVerified===true)return true;
  return account.uid===user()?.uid&&account.uid===session?.uid&&session.active===true&&(session.role==='designer'||session.permissions?.menuAllowlist?.includes('references'))&&
   session.credentialMode==='owner_managed'&&session.credentialState==='ready'&&!session.passwordChangeRequired&&
   allowed('references')&&(session.role!=='designer'||allowed('designmeeting'));
 }
 function defaultDesigner(){
  if(!session?.uid||session.uid!==user()?.uid||session.active!==true||!['designer','md','logistics'].includes(session.role)||session.passwordChangeRequired)return '';
  const name=String(session.displayName||'').trim();
  return name&&!name.includes('@')&&name.length<=80?name:'';
 }
 function start(){if(started||!auth())return;started=true;
  auth().subscribe(()=>{clear();refresh().catch(()=>{});});
  auth().initialized.then(()=>refresh()).catch(()=>{});
  timer=setInterval(()=>{if(!document.hidden)refresh().catch(()=>{});},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh().catch(()=>{});});
 }
 root.AiselAccess={request,refresh,subscribe,allowed,collectionIdentity,watchLegacy,projectWorkorders,defaultDesigner,start,get session(){return session;},get legacy(){return session?.legacy===true;},get generation(){return epoch;},get ownOnly(){return !!session?.permissions?.ownOnly;},get isOwner(){return session?.role==='owner'&&session.active===true;}};
 root.addEventListener('aisel-session-ready',start);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window);
