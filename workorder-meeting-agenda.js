(function () {
  'use strict';
  const byId=id=>document.getElementById(id);
  const toggle=byId('meetingPlanButton'), adapter=window.AiselEditorAdapter;
  if(!toggle || !adapter) return;
  const allowed=()=>{
    const a=window.AiselAccess,s=a?.session;
    return a?.isOwner===true||!!(s?.active&&s.uid&&s.role==='designer'&&s.permissions?.ownOnly===true&&a.allowed('editor'));
  };
  function button(text,action){
    const el=document.createElement('button');el.type='button';el.textContent=text;el.addEventListener('click',action);return el;
  }
  const panel=document.createElement('dialog');
  panel.className='agenda-panel noprint';panel.setAttribute('aria-labelledby','agendaTitle');
  const header=document.createElement('header'),title=document.createElement('h2');
  title.id='agendaTitle';title.textContent='디자인회의 · 작업지시서';
  const rows=document.createElement('ul'),empty=document.createElement('p');
  empty.textContent='예정으로 담아둔 작업지시서가 없습니다.';
  header.append(title,button('닫기',()=>panel.close()));panel.append(header,rows,empty);document.body.append(panel);
  let listVersion=0;
  async function list(){
    const token=++listVersion,uid=window.AiselAccess.session?.uid;rows.replaceChildren();
    empty.hidden=false;empty.textContent='예정 작업지시서를 불러오는 중입니다.';
    if(!allowed())return;
    const saved=window.AiselAgendaRows().filter(item=>permittedCode(item.code)),codes=new Set(saved.map(item=>item.code));
    let drafts=[];try{drafts=await window.AiselUnnumberedAgenda.items();}catch{}
    if(token!==listVersion||!allowed()||uid!==window.AiselAccess.session?.uid)return;
    const items=[...saved,...drafts.filter(item=>!codes.has(item.code))];
    for(const item of items.sort((a,b)=>a.name.localeCompare(b.name,'ko'))){
      const row=document.createElement('li'),meta=document.createElement('small');
      const link=button(item.name,async()=>{
        if(!allowed())return;
        panel.close();
        try{if(item.id)await window.AiselUnnumberedAgenda.open(item.id);else await window.AiselUnified.show('editor',{code:item.code});}
        catch(error){window.alert(error.message||'작업지시서를 열지 못했습니다.');}
      });
      meta.textContent=[item.id?(item.season||'26F').replace(/F$/,'FW').replace(/S$/,'SS')+' · 품번 미정':item.code,item.designer].filter(Boolean).join(' · ');link.append(meta);row.append(link);rows.append(row);
    }
    empty.textContent='예정으로 담아둔 작업지시서가 없습니다.';empty.hidden=items.length>0;
  }
  const entries=[];
  function entry(id,label,host){
    if(!host||byId(id))return;
    const b=button(label,()=>{if(allowed()){list();panel.showModal();}});
    b.id=id;b.className='agenda-entry noprint';b.hidden=!allowed();host.append(b);entries.push(b);
  }
  entry('meetingAgenda','작업지시서',byId('dmFilters'));
  entry('ideasAgenda','작업지시서',byId('designIdeasView'));
  function mountMeetingEntries(){
    entry('presentationAgenda','작업지시서',document.querySelector('#aiselMeetingMaterialsView .amm-navigation'));
    entry('ideasAgenda','작업지시서',byId('designIdeasView'));
  }
  new MutationObserver(mountMeetingEntries).observe(document.body,{childList:true});
  mountMeetingEntries();
  // The editor owns the record. Search and displayed names never select a write target.
  const clean=v=>String(v??'').trim();
  const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const element=(tag,text,cls)=>{
    const node=document.createElement(tag);
    if(text!==undefined) node.textContent=text;
    if(cls)node.className=cls;
    return node;
  };
  const action=(text,onClick,cls)=>{
    const b=button(text,onClick);if(cls)b.className=cls;return b;
  };
  const historyOf=log=>Object.values(log?.entries||{}).sort((a,b)=>b.at-a.at);
  const matching=(entry,colors)=>entry?.lines?.length>0 && colors.length===entry.lines.length &&
    entry.lines.every(line=>colors.includes(line.color));
  const putQuantities=(draft,entry)=>{
    draft.preset=entry.preset;
    draft.defaultQty='';
    draft.quantities=Object.create(null);
    for(const row of entry.lines)for(const [i,size] of entry.sizes.entries()){
      draft.quantities[orderQuantityKey_(row.color,size)]=row.qty[i];
    }
    draft.userEdited=false;draft.memoRevision=entry.id;
  };
  window.AiselMeetingMemo={refresh:summary,seed(draft,log,colors){
    const entry=log?.entries?.[log.revision];
    if(entry?.transfer&&!entry.resample&&clean(entry.factory)===clean(byId('factory')?.value)&&matching(entry,colors))putQuantities(draft,entry);
  }};
  const css=element('style');
  css.textContent=[
    'body .amemo[hidden],body #amEditor[hidden],body #amGallery[hidden],body .amemo [hidden]{display:none!important}',
    'body .amemo{font-family:inherit;color:#313945;font-size:14px;line-height:1.5;box-sizing:border-box;width:min(570px,calc(100vw - 24px));max-width:none;padding:0;border:1px solid #d6dae0;border-radius:14px;max-height:88vh;max-height:90dvh;overflow:auto;overscroll-behavior:contain;background:#fff;margin:auto;box-shadow:0 16px 60px #18253522;word-break:keep-all;overflow-wrap:anywhere;text-align:left}',
    '.amemo::backdrop{background:#19273854}.amemo *{box-sizing:border-box;min-width:0}',
    '.amemo .am-body{padding:14px 18px 18px;display:grid;gap:12px}.amemo .am-head,.amemo .am-foot{padding:12px 18px;position:sticky;top:0;background:white;z-index:2;border-bottom:1px solid #e4e6ea;display:flex;gap:8px;align-items:center;justify-content:space-between}',
    '.amemo .am-foot{top:auto;bottom:0;border:0;border-top:1px solid #e4e6ea;flex-wrap:wrap}.amemo h2{font-size:17px;font-weight:650;color:#252d38;margin:0}.amemo h3{font-size:14px;margin:0}.amemo small,.amemo p{font-size:13px;color:#5d6876;margin:0;white-space:pre-wrap}',
    '.amemo button,body #amEditor,body #amGallery{font:inherit;font-size:14px;color:#34383c;line-height:1.35;border:1px solid #d4d9df;background:#fff;min-height:36px;padding:7px 12px;border-radius:7px;cursor:pointer;box-sizing:border-box;letter-spacing:-.02em;white-space:normal}',
    '.amemo button:disabled{opacity:.6;cursor:wait}.amemo button.am-primary{background:#38495e;color:white;border-color:#38495e}.amemo button:focus-visible,.amemo :is(input,textarea,select):focus-visible{outline:2px solid #798ea9;outline-offset:1px}',
    '.amemo .am-field{font-weight:600;font-size:13px;display:flex;flex-flow:column;gap:4px}.amemo :is(input:not([type=checkbox]),select,textarea){border:1px solid #d8dce1;border-radius:6px;color:#222b37;background:#fff;font:inherit;font-size:16px;line-height:1.35;font-weight:400;padding:9px 10px;width:100%;min-height:41px;height:auto;max-width:100%;text-align:left}',
    '.amemo .am-tick{font-size:14px;display:flex;gap:7px;align-items:center;cursor:pointer;min-height:30px}.amemo input[type=checkbox]{width:17px;height:17px;accent-color:#38495e;flex:none;margin:0}.amemo .am-duo{display:grid;gap:8px;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr)}',
    '.amemo .am-qty{display:grid;gap:8px;background:#f4f6f8;border-radius:9px;padding:10px}.amemo .am-color{display:flex;align-items:center;gap:6px}.amemo .am-sizes{display:grid;gap:5px;grid-template-columns:repeat(auto-fit,minmax(57px,1fr))}.amemo .am-sizes input{text-align:center;padding:7px 3px}.amemo .am-sizes label{text-align:center}.amemo .am-group{display:grid;gap:7px}',
    '.amemo .am-list{display:grid;gap:6px}.amemo .am-list button{text-align:left;display:block;width:100%;padding:10px 12px;overflow-wrap:anywhere}.amemo .am-list button:hover{background:#f1f4f9}.amemo .am-list small,.amemo details small{display:block;margin-top:3px}',
    '.amemo .am-error{color:#a22e26;flex:1 1 60%;font-size:13px}.amemo .am-error:empty{display:none}.amemo .am-link{color:#445974;font-weight:550;background:#eef2f7;border-radius:7px;padding:9px 11px;white-space:pre-line;font-size:13px}',
    '.amemo summary{cursor:pointer;padding:6px 0;font-weight:600}.amemo article{border-top:1px solid #e2e6eb;padding:9px 0;white-space:pre-wrap}.amemo .am-foot button:last-child{margin-left:auto}',
    'body #amEditor{display:flex;align-items:center;justify-content:space-between;gap:8px;box-sizing:border-box;width:100%;min-width:0;max-width:100%;margin:0;border:1px solid var(--workorder-editor-line,#dedede);border-bottom:0;border-radius:0;background:#f4f6f9;min-height:36px;height:auto;color:#394d64;font-size:14px;padding:7px 10px;text-align:left;white-space:normal;overflow-wrap:anywhere}body #amEditor::after{content:"›";flex:none;margin-left:auto}',

    '@media(max-width:500px){.amemo .am-body,.amemo .am-head,.amemo .am-foot{padding:12px}.amemo .am-duo{grid-template-columns:1.3fr 1fr}.amemo .am-meta{grid-template-columns:1fr}.amemo .am-field input[type=date]{max-width:100%}}',
    '@media print{body #amEditor,body #amGallery,body .amemo{display:none!important}}'
  ].join('\n');
  document.head.append(css);
  const memo=element('dialog',undefined,'amemo noprint');
  memo.setAttribute('aria-labelledby','amemoTitle');document.body.append(memo);
  let busy=false, changed=false, token=0, sessionId='';
  const liveUid=()=>window.AiselAccess?.session?.uid||'';
  const amGallery=action('',()=>picker()),productLabel=element('span','제품 선택');
  amGallery.append(productLabel);amGallery.setAttribute('aria-label','제품 선택');
  amGallery.setAttribute('aria-haspopup','dialog');amGallery.setAttribute('aria-expanded','false');
  amGallery.id='amGallery';amGallery.hidden=true;
  const amEditor=action('회의 메모',()=>editor());
  amEditor.className='noprint';amEditor.id='amEditor';amEditor.hidden=true;
  document.querySelector('#editorView .editor-mobile-head').after(amEditor);
  function summary(){
    if(typeof meetingJournal_==='undefined'||!allowed())return;
    const last=historyOf(meetingJournal_)[0];
    const label=last?'회의 메모  ·  '+(!currentCode&&formDraft_?'이 기기 초안  ·  ':'')+last.date.slice(5).replace('-','/')+'  '+last.name+(last.total?'  ·  '+last.total+'장 예정':''):'회의 메모';
    if(amEditor.textContent!==label)amEditor.textContent=label;
  }
  // A memo dialog is outside the main form. Scope unfinished text to its
  // author and exact product (or private notebook page and part) on this device.
  let scratch=null;
  function protectMemo(parts,version,body,error,known=()=>false){
    if(!sessionId||!parts[1])return;
    const key='aisel.memo.edit.v1:'+JSON.stringify([sessionId,...parts]);
    const controls=()=>[...body.querySelectorAll('input,textarea,select')].filter(el=>!el.closest('.am-qty')&&el.type!=='checkbox');
    const grid=body.querySelector('.am-qty');
    const snapshot=()=>({fields:controls().map(el=>[el.type,el.value,el.dataset.memoManual==='1']),quantity:grid?.memoSnapshot?.()});
    let last=null,canWrite=true;
    const warn=()=>{error.textContent='기기 임시 보관 실패 · 이 창을 닫지 말고 저장해 주세요.';};
    const current=()=>sessionId===liveUid()&&memo.open&&allowed();
    function write(pending){
      if(!changed||!current()||!canWrite)return;
      try{
        if(localStorage.getItem(key)!==last){
          error.textContent='다른 창에서 작성 중인 메모가 있어 이 창의 임시 보관을 멈췄습니다. 닫기 전에 저장해 주세요.';return;
        }
        const value=JSON.stringify({...snapshot(),version,pending});
        localStorage.setItem(key,value);last=value;
      }catch{warn();}
    }
    function clear(){
      if(!canWrite||last===null)return;
      try{if(localStorage.getItem(key)===last)localStorage.removeItem(key);}catch{}
      last=null;
    }
    scratch={write,clear};
    try{
      last=localStorage.getItem(key);if(!last)return;
      const data=JSON.parse(last);
      if(data.pending&&known(data.pending)){clear();return;}
      const fields=controls();
      if(data.version!==version||!Array.isArray(data.fields)||data.fields.length!==fields.length||
          !fields.every((e,i)=>e.type===data.fields[i][0])||!!grid!==!!data.quantity){
        // Never put an old value over a newer server version.
        canWrite=false;
        const copy=element('textarea');copy.readOnly=true;copy.rows=4;
        copy.value=[...(data.fields||[]).map(p=>p[1]),...(data.quantity?.rows||[]).map(r=>[r.color,...r.values].join(' / '))].join('\n');
        body.prepend(field('다른 기기에서 변경됨 · 이전에 작성한 내용',copy));return;
      }
      fields.forEach((e,i)=>{e.value=data.fields[i][1];if(data.fields[i][2])e.dispatchEvent(new Event('input'));if(e.tagName==='SELECT')e.dispatchEvent(new Event('change'));});
      grid?.memoRestore?.(data.quantity);
      changed=true;
      body.prepend(element('small','이 기기에서 저장 전 작성하던 메모를 불러왔습니다.'));
    }catch{canWrite=false;warn();}
  }
  memo.addEventListener('change',()=>{if(memo.dataset.mode==='edit'){changed=true;scratch?.write();}});
  memo.addEventListener('click',e=>{
    if(memo.dataset.mode==='edit'&&e.target.closest('.am-body button'))queueMicrotask(()=>scratch?.write());
  });
  function dismiss(){
    amGallery.setAttribute('aria-expanded','false');
    scratch=null;
    ++token;busy=false;changed=false;
    if(memo.open)memo.close();memo.replaceChildren();
  }
  function closeMemo(){
    if(busy)return;
    if(changed&&!window.confirm('작성 중인 메모를 저장하지 않고 닫을까요?'))return;
    scratch?.clear();dismiss();
  }
  memo.addEventListener('cancel',e=>{e.preventDefault();closeMemo();});
  memo.addEventListener('input',()=>{if(memo.dataset.mode==='edit'){changed=true;scratch?.write();}});
  window.addEventListener('beforeunload',e=>{if(memo.open&&changed){e.preventDefault();e.returnValue='';}});
  function shell(title,mode){
    ++token;sessionId=liveUid();memo.dataset.mode=mode;
    changed=false;busy=false;
    const heading=element('h2',title);heading.id='amemoTitle';
    const head=element('div',undefined,'am-head'),body=element('div',undefined,'am-body'),foot=element('div',undefined,'am-foot');
    const error=element('div','','am-error');error.setAttribute('role','alert');
    const close=action('닫기',closeMemo);head.append(heading,close);foot.append(error);
    memo.replaceChildren(head,body,foot);if(!memo.open)memo.showModal();memo.scrollTop=0;
    return {body,foot,error,seq:token};
  }
  const input=(type,value,hint)=>{
    const f=element('input');f.type=type;f.value=value||'';f.autocomplete='off';
    if(hint)f.placeholder=hint;return f;
  };
  function field(label,control,cls='am-field'){
    const wrap=element('label',undefined,cls);
    if(cls==='am-tick')wrap.append(control,document.createTextNode(label));else wrap.append(document.createTextNode(label),control);
    return wrap;
  }
  function norm(value){return clean(value).replace(/\s+/g,'').toLocaleLowerCase('ko');}
  function permittedCode(code){
    if(!allowed()||!Object.hasOwn(allWorkOrders,code))return false;
    return window.AiselAccess.isOwner||workorderAssignments_[code]?.assigneeUid===liveUid();
  }

  // Keep original meeting pages private to this signed-in account on this device.
  // Only one selected product may be copied into the active work order.
  const contacts=()=>typeof factoryContactsMap_==='undefined'?{}:(factoryContactsMap_||{});
  const factoryText=v=>/^(?:공장\s*)?(?:미정|미확정|미지정|나중에|공장명|없음|-)$/.test(clean(v))?'':clean(v);
  // Build once per memo from contacts and accessible cards already in memory.
  function memoFactories(known){
    const book=new Map();
    function add(value){
      const name=factoryText(value);
      if(name&&name.length<=100&&!colorOnly.test(name)&&!book.has(norm(name)))book.set(norm(name),name);
    }
    Object.keys(contacts()).forEach(add);
    for(const [key,record] of Object.entries(allWorkOrders||{}))if(record&&permittedCode(key)){
      add(record.factory);
      if(known&&record.pumMyeong)known.add(norm(record.pumMyeong));
    }
    ['성광','월드','강명사','실루엣'].forEach(add);
    for(const [key,name] of [...book])if(key.endsWith('공장')&&key.length>3&&!book.has(key.slice(0,-2)))book.set(key.slice(0,-2),name);
    return book;
  }
  // Recognize whole names and explicit factory assignments, not arbitrary substrings.
  function factoryCue(value,book,heading=false){
    let text=clean(value).replace(/^메모(?:\s*[:：]\s*|\s+)/,'');
    const bracket=text.match(/^[<〈《\[]\s*([^>〉》\]]+?)\s*[>〉》\]]$/);
    if(bracket)text=bracket[1];
    const label=/^공장(?:명)?(?:\s*[:：=]\s*|\s+)/;
    const marked=label.test(text);
    text=text.replace(label,'').replace(/[.。]$/,'').trim();
    if(!text)return null;
    if(!factoryText(text))return marked||heading||/^(?:미정|공장명|공장\s*미정)$/.test(text)?{name:''}:null;
    if(text.length>120)return null;
    const match=text.match(/^(.+?)(?:\s*공장)?(?:\s*(?:에서|으로|로|에))?\s*((?:재)?샘플?(?:\s*(?:넣을\s*[거꺼것]|진행|의뢰|예정|제작|넣기))?|진행|제작|의뢰|확정|맡기기|보내기)?$/);
    const base=clean(match?.[1]||text);
    const name=book.get(norm(text))||book.get(norm(base));
    if(name)return {name,sample:/샘/.test(match?.[2]||'')};
    const tokens=text.replace(/[?？]/g,' ').split(/[\s,，·/／|｜&+()]+/).filter(Boolean);
    const mentioned=tokens.filter(t=>book.has(norm(t)));
    if(!marked&&!heading&&!book.has(norm(tokens[0]))&&!/[?？]$/.test(text)){
      const pair=text.match(/^(\S+?)(?:과|와|랑)\s*(\S+)$/);
      return pair&&book.has(norm(pair[1]))&&book.has(norm(pair[2]))?{name:'',check:true}:null;
    }
    if(!marked&&!heading&&/[/／|｜]/.test(text)&&tokens.some(t=>!book.has(norm(t))))return null;
    if(mentioned.length>1||((marked||heading||mentioned.length)&&/미정|보류|말고|대신|후보|문의|비교|취소|제외|아님|확인\s*중|변경|또는|아니면|[?？]/.test(text))
       ||((marked||heading)&&/[,，/／|｜&+]/.test(text)))return {name:'',check:true};
    if((marked||heading)&&/^[가-힣A-Za-z0-9_(). -]{1,50}$/.test(text)&&!mentioned.length&&!colorOnly.test(text)&&
       !/스와치|회의|수정|확인|수량|발주|원단|샘플|[0-9]\s*장|공장$|에서\s|진행|부탁|작업|연락|예정|결정|나중|전달/.test(text))return {name:text};
    return null;
  }
  function chooseFactory(cues){
    const names=new Set(cues.map(c=>c.name));
    return cues.some(c=>c.check)||names.size>1?{name:'',check:true}:{name:cues[0]?.name||''};
  }
  // When the user types directly into one product's memo, only prefill a blank
  // field. A manual correction (including clearing it) always takes precedence.
  function suggestMemoFactory(factory,fields){
    if(factoryText(factory.value))return;
    let manual=false,book;
    factory.addEventListener('input',()=>{manual=true;factory.dataset.memoManual='1';});
    const sync=()=>{
      if(manual)return;
      book=book||memoFactories();
      const cues=fields.flatMap(f=>f.value.split(/[\r\n/／|｜]/)).map(v=>factoryCue(v,book)).filter(Boolean);
      factory.value=chooseFactory(cues).name;
    };
    for(const f of fields)f.addEventListener('blur',sync);
    return sync;
  }
  function inlineMemoFactory(line,book,known){
    if(line.length>220||known.has(norm(line))||/^(?:공장|메모|수정|발주|컬러|원단|스와치|샘플\s*컬러)/.test(line))return line;
    // 월드 / 셔링티, 셔링티 (월드), 셔링티 월드
    const lead=line.match(/^([^/／|｜:：]{1,40})\s*[/／|｜:：]\s*(.+)$/);
    if(lead&&book.has(norm(lead[1]))&&!book.has(norm(lead[2])))return lead[2]+' / '+clean(lead[1]);
    const start=line.match(/^(\S+)\s+(.+)$/);
    if(start&&book.has(norm(start[1]))&&start[1]!=='실루엣'&&
       (known.has(norm(start[2]))||/(?:반팔|셔츠|팬츠|스커트|나시|티|가디건|블라우스|니트|자켓|원피스)$/.test(start[2]))&&
       !/말고|변경|보류|대신|제외|샘플|취소/.test(start[2]))return start[2]+' / '+start[1];
    const last=line.match(/^([^/／|｜]+?)\s+(\S+)\s+(\S+)$/);
    if(last&&book.has(norm(last[2]))&&colorOnly.test(last[3]))return clean(last[1])+' / '+last[2]+' / '+last[3];
    const end=line.match(/^([^/／|｜]+?)\s*[(（\[]([^()（）\[\]]+)[)）\]]$/)||line.match(/^([^/／|｜]+?)\s+(\S+)$/);
    if(end&&book.has(norm(end[2]))&&!book.has(norm(end[1]))&&!/말고|보류|취소|제외|변경|[?？]/.test(end[1]))return clean(end[1])+' / '+end[2];
    return line;
  }
  const padExample='홀터나시티 보라색\n\n재샘 랩티\n소매 부리 넓히기\n\n셔링티 / 월드\n배 쪽 줄이기\n블랙 1번 20장 2번 20장';
  const colorOnly=/^(?:블랙|검정|아이보리|베이지|핑크베이지|핑크|여리핑크|보라색|그레이|회색|네이비|차콜|카키|브라운|레드|크림|메란지|화이트|흰색|블루|소라|와인|버건디|[가-힣]{1,6}색)$/;
  function sizeLines(line){
    const plain=line.replace(/^발주(?:\s*수량)?[\s:：]+/,'');
    const full=plain.match(/^([가-힣A-Za-z]+)\s+1번\s*(\d{1,5})\s*장[\s,·/]+2번\s*(\d{1,5})\s*장$/);
    const pair=plain.match(/^([가-힣A-Za-z]+?|아[.·]검)(?:\s*(?:컬러류|컬러|색상)?(?:만)?\s*진행)?\s+1(?:번)?\s*[·.,/]\s*2(?:번)?\s*(?:각\s*|[xX×*]\s*)(\d{1,5})\s*장(?:씩)?$/);
    const m=full||pair;
    if(!m||!Number(m[2])&&!Number(m[3]||0)||/보류|취소|중단|제외|샘플|재샘|변경|추가|확인|예시|발주|진행|수정/.test(m[1]))return [];
    const colors=/^아[.·]검$/.test(m[1])?['아이보리','블랙']:[m[1]];
    return colors.map(color=>({color,qty:[Number(m[2]),Number(m[3]||m[2])]}));
  }
  function splitProducts(line,buffer,section,known){
    if(!buffer.length)return false;
    if(/실루엣|샘플/.test(section)&&/\s+[-–—]\s*\S/.test(line))return true;
    if(/^(?:재샘플?|제쎔|제쌤|재쌤|제품명)(?:\s|[:：])/.test(line))return true;
    if(/^[^/／|｜]{1,42}\s*[\/／|｜]/.test(line)&&!/^(?:수정|메모|발주|공장|컬러|원단|사이즈|스와치)|\d\s*\/\s*\d/.test(line))return true;
    if(/^(?:수정|메모|발주|공장|컬러|원단|사이즈|스와치|보류|변경|추가|취소|[([])|스와치|스와칭|[0-9]+\s*(?:장|cm|센티)|진행$|줄이기$|늘리기$|넓히기$|변경$|확인$|제작$|참고$/i.test(line)||colorOnly.test(line))return false;
    if(/^.+(?:반팔|티|팬츠|스커트|나시|자켓|니트|셔츠|가디건)\s+\S+$/.test(line)&&colorOnly.test(line.split(/\s+/).at(-1)))return true;
    const key=clean(line.split(/[\/／|｜]/)[0]);
    return known.has(norm(key))||(/^.{1,42}$/.test(key)&&(/(?:반팔|긴팔|티셔츠|티|팬츠|슬랙스|스커트|나시|블라우스|가디건|조거|셔츠|니트|자켓|재킷|코트|원피스|바지|조끼|베스트|쇼츠|맨투맨|레깅스|데님|후드|점퍼)$/.test(key)));
  }
  function padParse(value){
    const parts=[],known=new Set(),factories=memoFactories(known);
    const lines=String(value).replace(/\r\n?/g,'\n').split('\n'),blocks=[];
    let group='',section='',buffer=[],groupCheck=false;
    function flush(){if(buffer.length)blocks.push({group,section,groupCheck,lines:buffer});buffer=[];}
    function startGroup(label,cue){
      flush();
      section=cue?.sample||/샘플|실루엣|스와치|회의|확인\s*사항/.test(label)?label:'';
      group=cue?.name||'';groupCheck=!!cue?.check;
      if(group&&!factories.has(norm(group)))factories.set(norm(group),group);
    }
    for(let i=0;i<lines.length;i++){
      const line=clean(lines[i]);
      if(!line||/^(?:-{3,}|—{2,}|─{3,})$/.test(line)){flush();continue;}
      if(/^(?:에이슬\s*)?(?:미팅|디자인\s*회의)\s*\d{1,2}\s*[/.-]\s*\d{1,2}\s*$/.test(line)){startGroup('',null);continue;}
      const heading=line.match(/^[<〈《]\s*([^>〉》]+?)\s*[>〉》]$/);
      if(heading){
        const label=clean(heading[1]);
        startGroup(label,factoryCue(label,factories,true));continue;
      }
      const bracket=line.match(/^\[([^\]]+)\]$|^([^:：]+)[:：]$/);
      const cue=factoryCue(bracket?bracket[1]||bracket[2]:line,factories);
      if(cue){
        const afterQuantity=buffer.length>1&&/\d+\s*장(?:씩)?$/.test(buffer.at(-1));
        const beforeNext=splitProducts(clean(lines[i+1]),buffer,'',known);
        if(!buffer.length||bracket||(beforeNext&&!cue.check&&(afterQuantity||group&&cue.name&&!/^메모/.test(line)))){
          startGroup(line,cue);continue;
        }
        buffer.push(line);continue;
      }
      if(splitProducts(inlineMemoFactory(line,factories,known),buffer,section,known))flush();
      buffer.push(line);
    }
    flush();
    for(const block of blocks){
      const [first,...tail]=block.lines,raw=block.lines.join('\n');
      if(/실루엣|샘플/.test(block.section)&&!tail.length){
        const swatch=first.match(/^(.+?)\s+[-–—]\s*(.+)$/);
        if(swatch){
          for(const name of swatch[1].split(/[,，]/).map(clean).filter(Boolean)){
            const found=parts.find(p=>p.name===name&&p.sampleSection===block.section&&p.factory===block.group&&!block.groupCheck);
            if(found){
              found.color=[...new Set([...found.color.split(' · '),swatch[2]])].join(' · ');
              found.raw+='\n'+name+' - '+swatch[2]; continue;
            }
            parts.push({id:crypto.randomUUID(),name,factory:block.group,factoryIssue:block.groupCheck,raw:name+' - '+swatch[2],resample:false,sampleSection:block.section,
              color:swatch[2],note:block.group==='실루엣'?'실루엣 샘플':'샘플',privateNote:'',amounts:[],quantities:[],kind:'샘플'});
          }
          continue;
        }
      }
      const header=inlineMemoFactory(first,factories,known).replace(/^(?:[-•]\s+|\d+[.)]\s+)/,'').replace(/^제품명(?:\s*[:：]\s*|\s+)/,'');
      const prefix=header.match(/^(?:\[(?:재샘플|재샘|제쎔|제쌤|재쌤)\]|(?:재샘플|재샘|제쎔|제쌤|재쌤)(?=\s|[:：/]))\s*[:：]?\s*/);
      const split=header.slice(prefix?.[0].length||0).replace(/1(?:번)?\s*\/\s*2번(?=\s*(?:각|[xX×*]))/g,'1·2번').split(/\s*[\/／|｜]\s*/);
      let name=clean(split.shift())||header;
      const endColor=name.match(/^(.+?)\s+(\S+)$/);
      if(endColor&&colorOnly.test(endColor[2])&&!known.has(norm(name))){
        name=clean(endColor[1]);split.push(endColor[2]);
      }
      const cues=[];let candidate='';
      const second=clean(split[0]);
      const secondCue=second&&factoryCue(second,factories);
      if(secondCue){cues.push(secondCue);if(!secondCue.sample)split.shift();}
      else if(split.length===1&&tail.length&&/^[가-힣A-Za-z0-9]{2,15}$/.test(second)&&!colorOnly.test(second)&&
         !/(?:수정|확인|메모|발주|변경|없음|보류|추가|교체|기$|임$|함$|정$|장$|cm$)/i.test(second))candidate=split.shift();
      const notes=[],amounts=[],privateNotes=[],colors=[];
      let swatch=/스와치/.test(block.section);
      for(const line of [...split,...tail].map(clean).filter(Boolean)){
        const f=factoryCue(line,factories);
        if(f){cues.push(f);if(!f.sample)continue;}
        if(/스와치|스와칭|스와취/.test(line))swatch=true;
        if(/^메모(?:\s|[:：]|$)/.test(line)||swatch&&/스와치|스와칭|스와취|가져|미팅|확인|준비|^\(/.test(line)){privateNotes.push(line);continue;}
        if(/^발주(?:\s*수량)?(?:\s|[:：]|$)/.test(line)||/\d+\s*장(?:씩)?\s*$/.test(line)||/1\s*[.,·]\s*2\s*[xX×*]\s*\d+/.test(line)){amounts.push(line);continue;}
        if(colorOnly.test(line)){colors.push(line);continue;}
        const note=line.replace(/^수정(?:사항)?\s*[:：]\s*/,'');
        if(!/^(?:-|없음|수정\s*없음)$/.test(note))notes.push(note);
      }
      const decision=cues.length?chooseFactory(cues):{name:block.group,check:block.groupCheck};
      let quantities=amounts.flatMap(sizeLines);
      const hold=/취소|보류|발주\s*(?:안|금지|제외|취소)|재샘|제쌤|제쎔|재쌤|리오더|추가\s*발주|중단|드롭/.test(raw);
      if(prefix||hold||swatch||colors.length||amounts.some(x=>!sizeLines(x).length)||new Set(quantities.map(q=>norm(q.color))).size!==quantities.length)quantities=[];
      const kind=prefix?'재샘':hold?'확인 필요':swatch?'스와치 확인':quantities.length?'발주 예정':amounts.length?'수량 확인':!notes.length&&privateNotes.length&&!colors.length?'내부 메모':'샘플';
      parts.push({id:crypto.randomUUID(),name,factory:decision.name,factoryIssue:!!decision.check,candidate,raw,resample:!!prefix,kind,note:notes.join('\n'),color:colors.join(' · '),
        privateNote:privateNotes.join('\n'),amounts,quantities});
    }
    return parts;
  }

  let notebookDb;
  function padDatabase(){
    if(!notebookDb)notebookDb=new Promise((resolve,reject)=>{
      const request=indexedDB.open('aisel-workorder-meeting-pad',1);
      request.onupgradeneeded=()=>{
        const db=request.result;
        db.createObjectStore('pages',{keyPath:'id'}).createIndex('byWriterDay',['uid','date']);
      };
      request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();notebookDb=null;};resolve(db);};
      request.onerror=()=>reject(request.error);
    }).catch(e=>{notebookDb=null;throw e;});
    return notebookDb;
  }
  async function padRead(uid,date){
    const db=await padDatabase();
    return new Promise((resolve,reject)=>{
      const index=db.transaction('pages').objectStore('pages').index('byWriterDay');
      const request=date?index.getAll([uid,date]):index.openKeyCursor(IDBKeyRange.bound([uid,''],[uid,'9999-12-31']),'prevunique');
      const days=[];
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        if(date){resolve(request.result);return;}
        const cursor=request.result;
        if(!cursor){resolve(days);return;}
        days.push(cursor.key[1]);cursor.continue();
      };
    });
  }
  async function padWrite(uid,id,change,day,raw){
    const db=await padDatabase();
    if(!allowed()||uid!==liveUid())throw Error('로그인 계정을 확인해 주세요.');
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('pages','readwrite'),store=tx.objectStore('pages'),read=day?store.index("byWriterDay").getAll([uid,day]):store.get(id);
      let error,result;
      read.onsuccess=()=>{
        try{
          const key=v=>v.trim().replace(/[ \t]+/g,' ').replace(/\r\n?/g,'\n').replace(/\n+/g,'\n');
          if(day&&read.result.some(row=>key(row.raw)===key(raw)))throw Error('이미 저장한 메모예요. 달력에서 회의 날짜를 다시 선택해 주세요.');
          const prev=day?null:read.result;
          if(!allowed()||uid!==liveUid()||prev&&prev.uid!==uid)throw Error('작성 계정을 확인해 주세요.');
          result=change(prev);
          if(result.id!==id||result.uid!==uid)throw Error('작성자를 확인해 주세요.');
          store.put(result);
        }catch(e){error=e;tx.abort();}
      };
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(error||Error('이 기기에 저장하지 못했습니다. 원문을 복사해 두고 저장 공간을 확인해 주세요.'));
    });
  }
  function padMark(src,link){
    return padWrite(src.uid,src.pageId,page=>{
      const part=page?.parts.find(p=>p.id===src.id);
      if(!part)throw Error('저장된 원문을 다시 확인해 주세요.');
      if(part.link&&part.link.journal!==link.journal)throw Error('다른 제품에 이미 연결된 항목입니다.');
      part.link=link;return page;
    });
  }
  const pad=element('section',undefined,'noprint');pad.id='amNotePad';pad.hidden=true;
  pad.setAttribute('aria-label','디자인회의 메모장');
  const padStyle=element('style');
  padStyle.textContent=[
    '#galleryView #amNotePad{display:block;box-sizing:border-box;background:white;color:#34383c;text-align:left;border:0;border-radius:0;padding:0;width:100%;max-width:100%;margin:6px 0 12px;grid-column:1/-1;font:inherit;font-size:14px;line-height:1.5;overflow-wrap:anywhere;word-break:keep-all}',
    '#amNotePad *{box-sizing:border-box;min-width:0}#galleryView #amNotePad[hidden],#amNotePad [hidden]{display:none!important}',
    '#amNotePad .an-head,#amNotePad .an-meta,#amNotePad .an-footer,#amNotePad .an-line{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:space-between}',
    '#amNotePad .an-meta{justify-content:flex-start;gap:6px 12px}#amNotePad h2{font-size:16px;letter-spacing:-.03em;color:#34383c;margin:0;padding:0;display:block}',
    '#amNotePad button{font:inherit;font-size:14px;color:#34383c;background:#fff;border:1px solid #dedcdd;border-radius:3px;width:auto;max-width:100%;height:auto;min-height:35px;padding:6px 10px;cursor:pointer;line-height:1.4;margin:0}',
    '#amNotePad button:disabled{opacity:.58;cursor:wait}',
    '#amNotePad .an-main{color:#fff;background:#2f3b52;border-color:#2f3b52;font-weight:600;flex:none;padding-inline:16px}#amNotePad .an-link{background:#fff;font-weight:600;white-space:nowrap;flex:none}',
    '#amNotePad .an-body{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:10px}#amNotePad .an-footer>span{flex:1 1 130px}#amNotePad small,#amNotePad .an-hint,#amNotePad .an-footer>span{font-size:13px;line-height:1.5;color:#576779;display:block}',
    '#amNotePad textarea{display:block;width:100%;max-width:100%;min-height:190px;height:clamp(208px,28vh,305px);resize:vertical;font:inherit;font-size:16px;line-height:1.65;letter-spacing:-.015em;background:#fff;color:#34383c;padding:10px 12px;text-align:left;border-radius:3px;border:1px solid #dedcdd;white-space:pre-wrap;overflow-wrap:anywhere;margin:0}',
    '#amNotePad textarea::placeholder{color:#6c727c;opacity:1}#amNotePad :is(button,textarea,select):focus-visible{outline:2px solid #7089a4;outline-offset:1px}#amNotePad .an-status{color:#39654f;font-size:13px}#amNotePad .an-status:empty,#amNotePad .an-items:empty{display:none}#amNotePad .an-status[data-err="1"]{color:#a9382d}',
    '#amNotePad details>summary{cursor:pointer;font-weight:600;color:#3e5165;font-size:14px;padding-block:5px}#amNotePad .an-line{padding:9px 0;border-top:1px solid #e2e7ed}#amNotePad .an-line>div{flex:1 1 125px}#amNotePad .an-line strong{font-size:15px}#amNotePad .an-items{max-height:46vh;overflow:auto;overscroll-behavior:contain}',
    '#amNotePad pre{padding:10px;background:#f5f7fa;color:#37485b;white-space:pre-wrap;font:inherit;font-size:14px;overflow-wrap:anywhere;margin:4px 0 6px;border-radius:6px}#amNotePad .an-chip{border-radius:4px;display:inline-block;color:#744e2e;background:#f9eddf;padding:1px 6px;font-size:12px;font-weight:600;margin-right:6px}',
    '#amNotePad .an-done{color:#346347;font-size:13px;font-weight:600}#amNotePad .an-close{background:transparent;border:0;font-size:13px;padding:4px 0 4px 8px}',
    '@media(max-width:560px){#amNotePad textarea{padding:10px;min-height:206px}#amNotePad .an-head{gap:4px}#amNotePad .an-meta{gap:6px 8px}#amNotePad .an-meta>span{font-size:13px}}',
    '#amNotePad .an-head>span{margin-left:auto;color:#6c727c;font-size:13px}#amNotePad .an-meta{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;position:relative}#amNotePad #amAddProduct{height:38px;min-width:94px;border-color:#bfcddb;color:#2e455c}#amNotePad .an-meta .an-calendar{width:100%;height:36px;padding:0 28px;position:relative;font-size:14px;font-weight:500;text-align:center;font-variant-numeric:tabular-nums;white-space:nowrap}#amNotePad .an-calendar svg{position:absolute;right:10px;top:50%;transform:translateY(-50%);color:#50647a}#amNotePad .an-calendar[aria-expanded=true]{border-color:#71879e}',
    '#amNotePad .an-month{position:absolute;z-index:105;left:0;top:calc(100% + 5px);width:min(100%,340px);background:#fff;border:1px solid #d4dce5;box-shadow:none;padding:9px;border-radius:3px;max-height:min(74dvh,380px);overflow:auto;overscroll-behavior:contain}',
    '#amNotePad .an-month-nav,#amNotePad .an-month-foot{display:flex;align-items:center;justify-content:space-between;gap:6px}#amNotePad .an-month-nav strong{font-size:15px;font-weight:650;color:#25394f}#amNotePad .an-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center;align-items:center;gap:2px;margin:4px 0 8px}#amNotePad .an-days>span{font-size:12px;line-height:28px;color:#667588}',
    '#amNotePad .an-month button{min-height:34px;padding:0 6px;line-height:1;border:0;color:#334052;background:#fff;text-align:center;position:relative}#amNotePad .an-month-nav button{font-size:23px;width:36px}#amNotePad .an-days button{height:36px;font-size:14px;padding:0;font-variant-numeric:tabular-nums;width:100%}#amNotePad .an-month button:hover{background:#edf2f7}#amNotePad .an-days [aria-current=date]{box-shadow:inset 0 0 0 1px #8095a8}#amNotePad .an-days [aria-pressed=true]{color:white;background:#374c63}',
    '#amNotePad .an-days button[data-saved]::after,#amNotePad .an-month-foot small::before{content:"";display:inline-block;width:4px;height:4px;background:currentColor;border-radius:50%}#amNotePad .an-days button[data-saved]::after{position:absolute;bottom:3px;left:calc(50% - 2px)}#amNotePad .an-month-foot{border-top:1px solid #e4e8ed;padding-top:6px}#amNotePad .an-month-foot small{padding-left:6px}#amNotePad .an-month-foot small::before{margin:0 6px 3px 0}#amNotePad .an-month-foot button{font-weight:600;padding:0 10px;background:#f0f4f8;color:#344d67}',
    '@media(max-width:350px){#amNotePad .an-meta{gap:5px}#amNotePad .an-meta .an-calendar{padding:0 22px 0 4px;font-size:13px}#amNotePad .an-calendar svg{right:6px;width:15px}#amNotePad #amAddProduct{min-width:78px;padding-inline:6px}}',
    '#amNotePad #amNoteText{min-height:224px;line-height:24px}#amNotePad details strong{display:block;margin:10px 0 3px;font-weight:600;font-size:14px}#amNotePad .an-chip[data-kind="샘플"]{background:#eef1f4;color:#455468}#amNotePad .an-chip[data-kind="발주 예정"]{background:#e5f1ed;color:#2d5c48}#amNotePad .an-items small{white-space:pre-line}#amNotePad .an-head>button{flex:none}',
    '@media print{#galleryView #amNotePad{display:none!important}}'
  ].join('\n');
  padStyle.textContent+=[
    '#galleryView[data-meeting="1"]>:not(#amDayNav):not(#amNotePad):not(.gallery-head):not(#gallerySheetLinkRow){display:none!important}',
    '#galleryView #amDayNav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));background:white;gap:0;margin:0 0 12px;padding:0;grid-column:1/-1}',
    '#galleryView #amDayNav[hidden]{display:none!important}#galleryView #amDayNav button{box-sizing:border-box;font-family:var(--aisel-font,system-ui,sans-serif);font-weight:500;font-size:14px;line-height:20px;letter-spacing:-.02em;color:#6c727c;border:0;border-bottom:1px solid #e3e5e7;background:#fff;border-radius:0;box-shadow:none;min-height:40px;min-width:0;cursor:pointer;margin:0;padding:0 4px;position:relative}',
    '#galleryView #amDayNav button[aria-pressed=true]{color:#34383c;font-weight:600;border-bottom-color:#34383c}#galleryView #amDayNav button[aria-pressed=true]::after{content:"";position:absolute;bottom:0;left:0;right:0;height:1px;background:#34383c}',
    '#galleryView #amDayNav button:focus-visible,#galleryView .am-pair button:focus-visible{outline:2px solid #2f3b52;outline-offset:2px}#galleryView #amDayNav button:hover{color:#2f3b52}',
    'html:root body #galleryView #galleryActions:not([hidden]):has(+.am-pair #amGallery:not([hidden])){margin-bottom:var(--aisel-list-gap,4px)!important}',
    'html:root body #galleryView .am-pair:has(#amGallery:not([hidden])){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--aisel-list-gap,4px);align-items:stretch;margin:0 0 8px}',
    'html:root body #galleryView .am-pair :is(#galleryAgenda,#amGallery){margin:0!important;box-sizing:border-box;min-width:0;width:100%!important;min-height:var(--aisel-list-height,28px)!important;height:var(--aisel-list-height,28px)!important;padding:0 8px!important;border:1px solid #dedcdd!important;border-radius:var(--aisel-list-radius,3px)!important;box-shadow:none!important;background:white!important;color:var(--wo-toolbar-ink,#626a73)!important;font:500 var(--aisel-list-font,12px)/1.25 var(--aisel-font,system-ui,sans-serif)!important;letter-spacing:normal;text-align:center;white-space:nowrap;cursor:pointer}',
    'html:root body #galleryView .am-pair :is(#galleryAgenda,#amGallery):hover{background:var(--wo-tab-selected,#e9edf2)!important;border-color:var(--wo-tab-line,#cbd2da)!important}',
    '#galleryView #amNotePad .an-rules{margin:0;display:grid;grid-template-columns:max-content minmax(0,1fr);gap:4px 14px;font:400 12px/18px var(--aisel-font,system-ui,sans-serif);color:#626a73;padding:4px 0 8px}#amNotePad .an-rules dt{font-weight:600;color:#34383c}#amNotePad .an-rules :is(dt,dd){padding:0;margin:0;letter-spacing:-.015em}',
    '#galleryView #amNotePad .an-hint{color:#34383c;font-size:13px;line-height:20px}#amNotePad .an-footer{border-top:1px solid #e3e5e7;padding-top:12px}#amNotePad .an-footer>span{font-size:12px;line-height:18px;color:#626a73}#amNotePad .an-next{font-size:13px;line-height:20px;color:#34383c;background:#f6f6f6;margin:8px 0 12px;padding:10px 12px;white-space:pre-line;border-radius:3px}',
    '#amNotePad .an-items .an-controls{gap:4px}#amNotePad .an-items .an-controls button{height:auto;font:500 12px/18px var(--aisel-font,system-ui,sans-serif);min-height:34px;padding:6px 8px}#amNotePad .an-items .an-controls .an-link{color:#2f3b52;background:#eef0f3}#amNotePad .an-items .an-controls .an-link:disabled{cursor:default}',
    '#amNotePad .an-items details small{color:#6c727c;display:block;margin:6px 0}#amNotePad .an-main{min-height:36px;font-size:14px}#amNotePad .an-items .an-thumb{border-radius:3px}#amNotePad .an-meta .an-link{height:36px;padding-block:0}',

    '#galleryView #amNotePad{margin-inline:auto;width:100%;max-width:850px}#amNotePad .an-items{max-height:none;overflow:visible;container-type:inline-size}#amNotePad .an-head{padding:0}#amNotePad .an-meta .an-calendar{grid-column:1/-1}#amNotePad .an-meta:has(.an-link:not([hidden])) .an-calendar{grid-column:auto}',
    '#amNotePad .an-items .an-line{display:grid;grid-template-columns:66px minmax(0,1fr);padding:15px 0;gap:9px 12px;align-items:start;overflow-wrap:anywhere}#amNotePad .an-items .an-thumb{display:flex;align-items:center;justify-content:center;width:66px;height:86px;border-radius:3px;background:#f1f3f6;color:#687582;font-size:12px;overflow:hidden}#amNotePad .an-thumb img{width:100%;height:100%;object-fit:cover}',
    '#amNotePad .an-copy{display:grid;gap:4px;justify-items:start;text-align:left}#amNotePad .an-copy strong{font-size:16px}#amNotePad .an-copy small{font-size:13px;color:#556577;line-height:1.5}#amNotePad .an-controls{display:flex;gap:4px;flex-wrap:wrap;grid-column:1/-1;justify-content:flex-end}#amNotePad button.an-review{background:#fff6e5;color:#805411;border-color:#ebd2a9}#amNotePad button.an-checked{background:#eff8f3;color:#285b46;border-color:#cce3d5}',
    '#amNotePad .an-items h3{font-size:15px;margin:10px 0;color:#33485d}#amNotePad .an-items details{margin:4px 0 8px}#amNotePad .an-items summary{font-size:13px;font-weight:500}#amNotePad .an-items .an-warn{color:#935511}body .amemo .am-link{white-space:pre-line;overflow-wrap:anywhere}',
    '@container (min-width:620px){#amNotePad .an-items .an-line{grid-template-columns:70px minmax(0,1fr) minmax(180px,36%)}#amNotePad .an-controls{grid-column:auto;align-self:center}}'
  ].join('\n');
  padStyle.textContent+=[
    '#galleryView #amNotePad .an-footer .an-more,#galleryView #amNotePad .an-head #amDrawing{display:inline-flex;align-items:center;gap:9px;padding:0 4px 0 0;min-height:36px;background:transparent!important;border:0!important;box-shadow:none!important;color:var(--studio-wine,#50343e);font:400 13px/20px var(--aisel-font,system-ui,sans-serif)}',
    '#galleryView #amNotePad .an-head #amDrawing{padding:0 5px 0 8px;gap:12px}#galleryView #amNotePad .an-head #amDrawing::before{content:"";display:inline-block;width:1px;height:13px;background:#ded9d6}',
    '#amNotePad .an-more::after{content:"＋";font-size:16px;line-height:1}#amNotePad .an-more[aria-expanded=true]::after{content:"−"}',
    '#galleryView #amNotePad .an-writing-help{padding:2px 0 10px}#galleryView #amNotePad .an-rules{padding:10px 0;font-size:13px;line-height:20px}#amNotePad .an-examples{white-space:pre-line;font-size:13px;line-height:20px;color:#635e60;background:#f8f7f6;padding:12px 14px}',
    'html:root[data-app-edition=staff] body #galleryView #amNotePad .am-pair:has(#amDrawing){grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:0}',
    'html:root[data-app-edition=staff] body #galleryView #amNotePad .am-pair :is(#amGallery,#galleryAgenda,#amDrawing){display:inline-flex;align-items:center;justify-content:center;gap:7px;min-width:0!important;width:100%!important;height:42px!important;min-height:42px!important;margin:0!important;padding:0 2px!important;border:0!important;border-radius:0!important;font:500 13px/18px var(--aisel-font,system-ui,sans-serif)!important;background:white!important;color:var(--studio-wine,#50343e)!important;white-space:nowrap}',
    'html:root[data-app-edition=staff] body #galleryView #amNotePad .am-pair #amDrawing::before{content:"";width:16px;height:16px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22black%22 stroke-linejoin=%22round%22 stroke-width=%221.6%22%3E%3Cpath d=%22M8 3a4 4 0 0 0 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z%22/%3E%3C/svg%3E") center / contain no-repeat}',
    '@media(max-width:430px){html:root[data-app-edition=staff] body #galleryView #amNotePad .am-pair :is(#amGallery,#galleryAgenda,#amDrawing)::before{display:none!important}body #fitTools #fitOpen{padding-inline:8px!important;gap:3px}}'
  ].join('');
  padStyle.textContent+=[
    'html:root body dialog.amemo[data-mode=categories]{--gutter:clamp(12px,4.4vw,22px);width:min(538px,calc(100vw - 24px));border:0;border-radius:8px;background:white;color:#343336;box-shadow:0 10px 42px #261f241c}',
    'html:root body dialog.amemo[data-mode=categories] .am-head{padding:7px var(--gutter) 4px;border:none;background:white}',
    'html:root body dialog.amemo[data-mode=categories] .am-head h2{font:400 16px/22px "Pretendard Entry",var(--aisel-font,sans-serif);letter-spacing:-.02em;color:#343336}',
    'html:root body dialog.amemo[data-mode=categories] .am-head button{position:relative;display:grid;place-items:center;min-width:44px;min-height:44px;margin-right:-12px;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important;font-size:0!important;color:#403b3c}',
    'html:root body dialog.amemo[data-mode=categories] .am-head button:before,html:root body dialog.amemo[data-mode=categories] .am-head button:after{content:"";position:absolute;left:calc(50% - 9px);top:calc(50% - .625px);width:18px;height:1.25px;background:currentColor;transform:rotate(45deg)}',
    'html:root body dialog.amemo[data-mode=categories] .am-head button:after{transform:rotate(-45deg)}',
    'html:root body dialog.amemo[data-mode=categories] .am-body{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(6px,2vw,10px);padding:0 var(--gutter) var(--gutter)}',
    'html:root body dialog.amemo[data-mode=categories] .am-body button.am-category{display:grid;grid-template-columns:100%;justify-items:center;align-content:start;gap:9px;width:100%;min-width:0;padding:0!important;border:0!important;background:white!important;border-radius:3px!important;color:#343336!important;font:300 14px/20px "Pretendard Entry",var(--aisel-font,sans-serif)!important;box-shadow:none!important;touch-action:manipulation}',
    'html:root body dialog.amemo[data-mode=categories] .am-category svg{display:block;width:100%;height:auto;aspect-ratio:1/1.12;padding:4% 6%;background:linear-gradient(135deg,#f8f7f5,#f2f0ee);border-radius:3px;stroke-linejoin:round;stroke-linecap:round}',
    'html:root body dialog.amemo[data-mode=categories] .am-body button.am-category:is(:hover,:focus-visible,:active) svg{box-shadow:inset 0 0 0 1px #745966}',
    'html:root body dialog.amemo[data-mode=categories] button:focus-visible{outline:2px solid #624954;outline-offset:2px}',
    'html:root body dialog.amemo[data-mode=categories] button:focus:not(:focus-visible){outline:0!important}',
    '@media(max-height:395px){html:root body dialog.amemo[data-mode=categories] .am-category svg{height:48dvh;padding:2%}}'
  ].join('');
  padStyle.textContent+="html:root body #galleryView #amNotePad#amNotePad .an-meta{display:grid!important;grid-template-columns:minmax(124px,148px) minmax(92px,120px) minmax(90px,1fr)!important;gap:8px!important;position:relative;align-items:center}\nhtml:root body #galleryView #amNotePad#amNotePad .an-meta>:is(#amMeetingDate,#amCategory,#amGallery){grid-column:auto!important;appearance:none!important;display:flex!important;position:relative;align-items:center;justify-content:flex-start;width:100%!important;min-width:0!important;height:40px!important;min-height:40px!important;margin:0!important;padding:0 27px 0 12px!important;border:1px solid #e1dede!important;border-radius:4px!important;background:white!important;text-align:left!important;font:300 14px/20px \"Pretendard Entry\",var(--aisel-font,sans-serif)!important;color:#393536!important;white-space:nowrap}\nhtml:root body #galleryView #amNotePad#amNotePad #amGallery span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;display:block}\nhtml:root body #galleryView #amNotePad#amNotePad #amGallery:after{content:\"\";position:absolute;right:12px;top:43%;width:6px;height:6px;border:solid currentColor;border-width:0 1px 1px 0;transform:rotate(45deg)}\nhtml:root body #galleryView #amNotePad#amNotePad .an-meta>select#amCategory{background:#fff url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23494545'/%3E%3C/svg%3E\") right 10px center no-repeat!important;cursor:pointer}\nhtml:root body #galleryView #amNotePad#amNotePad .an-meta>#amGallery[hidden]{display:none!important}\nhtml:root body #galleryView #amNotePad#amNotePad .an-meta .an-calendar svg{width:16px!important;right:10px!important}\nhtml:root body #galleryView #amNotePad#amNotePad #amWorkspace{overflow:visible;border:1px solid #e1dede;border-radius:5px;background:#fff}\nhtml:root body #galleryView #amNotePad#amNotePad #amDrawing{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px;max-width:542px;padding:12px 10px 10px;margin:auto}\nhtml:root body #galleryView #amNotePad#amNotePad #amDrawing button.am-category{display:grid!important;grid-template-columns:100%;place-items:center;gap:5px;width:100%!important;height:auto!important;min-height:44px!important;border:0!important;border-radius:4px!important;padding:6px 0!important;margin:0!important;font:300 14px/20px \"Pretendard Entry\",var(--aisel-font,sans-serif)!important;color:#393536!important;background:transparent!important}\nhtml:root body #galleryView #amNotePad#amNotePad #amDrawing button.am-category:is(:hover,:focus-visible,:active){background:#f7f5f4!important}\nhtml:root body #galleryView #amNotePad#amNotePad #amDrawing button svg{display:block;width:100%!important;height:clamp(74px,18vw,117px)!important;max-width:100%;background:transparent}\nhtml:root body #galleryView #amNotePad#amNotePad #amWorkspace #amNoteText{border:0!important;border-top:1px solid #eeebeb!important;border-radius:0 0 4px 4px!important;min-height:145px!important;height:clamp(160px,24vh,256px);background:white!important;padding:15px 17px!important;margin:0!important;font:300 16px/1.7 \"Pretendard Entry\",var(--aisel-font,sans-serif)!important;color:#343336!important;vertical-align:top}\nhtml:root body #galleryView #amNotePad#amNotePad #amWorkspace #amNoteText:focus{outline:1px solid #9b848b!important;outline-offset:-1px}\nhtml:root body #galleryView #amNotePad#amNotePad .an-entry:not([hidden]){display:grid;gap:10px}\nhtml:root body #galleryView #amNotePad#amNotePad .an-entry>.an-link{justify-self:end}\nhtml:root body #galleryView #amNotePad#amNotePad #amPrior{padding:12px 14px;border:1px solid #e5e1e1;border-radius:5px;overflow-wrap:anywhere}\nhtml:root body #galleryView #amNotePad#amNotePad #amPrior .an-line{border:0;gap:5px;padding:0 0 9px}\nhtml:root body #galleryView #amNotePad#amNotePad #amPrior .an-line strong{font-weight:400}\nhtml:root body #galleryView #amNotePad#amNotePad #amPrior article{border-top:1px solid #eeebeb;padding:8px 0}\nhtml:root body #galleryView #amNotePad#amNotePad #amPrior p{margin:4px 0;white-space:pre-wrap;line-height:1.65}\nhtml:root body #galleryView #amNotePad#amNotePad #amPrior details{max-height:52dvh;overflow:auto}\nhtml:root body #galleryView #amNotePad#amNotePad #amPrior details details{max-height:none}\nhtml:root body #galleryView #amNotePad#amNotePad #amPrior summary{color:#604750;font-weight:400}\nhtml:root body #galleryView #amNotePad#amNotePad #amPrior article strong{margin:3px 0;font-weight:400}\nhtml:root body #galleryView #amNotePad#amNotePad #amPrior .an-close{padding:7px 6px}\nhtml:root body #galleryView #amNotePad#amNotePad .an-entry[hidden],html:root body #galleryView #amNotePad#amNotePad #amPrior[hidden],html:root body #galleryView #amNotePad#amNotePad #amWorkspace #amNoteText[hidden]{display:none!important}\n@media(max-width:480px){\n html:root body #galleryView #amNotePad#amNotePad .an-meta{grid-template-columns:112px 82px minmax(0,1fr)!important;gap:5px!important}\n html:root body #galleryView #amNotePad#amNotePad .an-meta>:is(#amMeetingDate,#amCategory,#amGallery){padding:0 17px 0 7px!important;font-size:13px!important}\n html:root body #galleryView #amNotePad#amNotePad .an-meta>select#amCategory{background-position:right 6px center!important}\n html:root body #galleryView #amNotePad#amNotePad #amGallery:after{right:7px}\n html:root body #galleryView #amNotePad#amNotePad .an-meta .an-calendar svg{right:5px!important;width:14px!important}\n html:root body #galleryView #amNotePad#amNotePad #amDrawing{padding:8px 4px}\n}\n@media(max-width:355px){\n html:root body #galleryView #amNotePad#amNotePad .an-meta{grid-template-columns:100px 72px minmax(0,1fr)!important;gap:4px!important}\n html:root body #galleryView #amNotePad#amNotePad .an-meta>:is(#amMeetingDate,#amCategory,#amGallery){font-size:12px!important;padding-left:5px!important}\n}\nhtml:root body dialog.amemo[data-mode=products]{position:fixed!important;inset:var(--at-y) auto auto var(--at-x)!important;margin:0!important;width:min(390px,calc(100vw - 20px))!important;max-width:none!important;max-height:var(--at-h)!important;height:auto!important;border:1px solid #ded9da!important;border-radius:7px!important;box-shadow:0 8px 30px #38202a14;padding:0;color:#373436;overflow:auto;overscroll-behavior:contain}\nhtml:root body dialog.amemo[data-mode=products]::backdrop{background:transparent!important}\nhtml:root body dialog.amemo[data-mode=products] .am-head{padding:6px 14px;border:none}\nhtml:root body dialog.amemo[data-mode=products] .am-head h2{font-size:15px;font-weight:400}\nhtml:root body dialog.amemo[data-mode=products] .am-body{padding:0 13px 8px;gap:6px}\nhtml:root body dialog.amemo[data-mode=products] .am-list button{border:0;border-radius:0;border-top:1px solid #f0eeef;padding:9px 4px}\nhtml:root body dialog.amemo[data-mode=products] .am-list strong{font-weight:400}\nhtml:root body dialog.amemo[data-mode=products] .am-list button:hover{background:#f8f6f5}\nhtml:root body dialog.amemo[data-mode=products] .am-foot{padding:6px 12px}\n\nhtml:root body #galleryView #amNotePad .an-entry #amWorkspace:focus-within{border-color:#aa979e}\nhtml:root body #galleryView #amNotePad #amWorkspace #amNoteText:focus{outline:none!important;border-top-color:#aa979e!important}\nhtml:root body #galleryView #amNotePad #amCategory{text-align-last:left!important}\nhtml:root body dialog.amemo[data-mode=products] h3{font-weight:300!important;font-size:13px;color:#70676a}\nhtml:root body dialog.amemo[data-mode=products] .am-list button>strong{font-weight:400!important}\n";
  padStyle.textContent+="/* Meeting and fit tools share the muted plum of the pattern selector. */\n@media screen {\n html:root body #galleryView #amNotePad#amNotePad .an-head{gap:3px 12px;align-items:baseline}\n html:root body #galleryView #amNotePad#amNotePad .an-head>span{color:#685f62;line-height:20px;font-weight:400;overflow-wrap:anywhere}\n html:root body #galleryView #amNotePad#amNotePad .an-head h2{color:#302b2d;font-weight:500}\n html:root body #galleryView #amNotePad#amNotePad #amRecordScope{display:flex;align-items:baseline;flex-wrap:wrap;gap:0 8px;line-height:19px;font-size:12px;font-weight:400;color:#716a6b;letter-spacing:-.015em;margin:3px 0 0;text-align:left;word-break:keep-all;font-variant-numeric:tabular-nums}\n html:root body #galleryView #amNotePad #amRecordScope b{font-weight:500;color:#55464c}\n html:root body #galleryView #amNotePad #amRecordScope span{display:inline-flex;gap:8px;align-items:center}\n html:root body #galleryView #amNotePad #amRecordScope span::before{content:\"\";height:10px;width:1px;background:#d8d1d2}\n html:root body #galleryView #amNotePad#amNotePad .an-footer{border-top:none;padding-top:4px}\n html:root body #galleryView #amNotePad#amNotePad .an-footer button.an-more{font-weight:400!important;color:#62595c!important}\n html:root body #galleryView #amNotePad#amNotePad button.an-main,\n html:root body dialog.amemo button.am-primary{background:#473b40!important;border-color:#473b40!important;color:#fff!important;border-radius:5px!important;box-shadow:none!important;font-weight:400!important;letter-spacing:-.01em;min-height:40px}\n html:root body #galleryView #amNotePad#amNotePad .an-footer button.an-main{min-width:96px;min-height:42px!important;line-height:20px!important}\n html:root body #galleryView #amNotePad#amNotePad .an-month .an-days button[aria-pressed=true]{background:#473b40!important;color:white!important}\n html:root body #galleryView #amNotePad#amNotePad #amWorkspace,\n html:root body #galleryView #amNotePad#amNotePad #amWorkspace textarea{border-color:#e3dfdd!important}\n html:root body #galleryView #amNotePad#amNotePad #amWorkspace:focus-within{border-color:#88747c!important}\n html:root body #galleryView #amNotePad#amNotePad #amWorkspace #amNoteText:focus{border-top-color:#dfd8d9!important}\n html:root body #galleryView #amNotePad#amNotePad #amDrawing .am-category{color:#40393b!important}\n html:root body #editorView #fitTools #fitOpen{background:#f3f0ef!important;color:#493c42!important;border-color:#e5dfde!important;font-weight:400!important}\n html:root body #editorView #fitTools #amEditor{color:#453b40!important;border-color:#e5dfde!important}\n html:root body #galleryView #amNotePad#amNotePad button:focus-visible,html:root body dialog.amemo button:focus-visible{outline:2px solid #806a74!important;outline-offset:2px}\n}\n@media screen and (hover:hover){\n html:root body #galleryView #amNotePad#amNotePad #amDrawing .am-category:hover{background:#f6f4f2!important}\n html:root body #galleryView #amNotePad#amNotePad button.an-main:enabled:hover,html:root body dialog.amemo button.am-primary:enabled:hover{background:#362b30!important;border-color:#362b30!important}\n}";
  padStyle.textContent+="@media screen{\n #galleryView #amNotePad,dialog.amemo,#fitTools{\n  --notes-type:\"Pretendard Entry\",var(--aisel-font,sans-serif);\n  --notes-ink:#353431;--notes-soft:#6c6661;--notes-rule:#e7e4e2;\n }\n html:root body #galleryView #amNotePad .an-toolbar{\n  display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;\n  margin:0;padding:0;position:relative\n }\n html:root body #galleryView #amNotePad#amNotePad .an-body{margin-top:4px;gap:4px}\n html:root body #galleryView #amNotePad#amNotePad .an-toolbar .an-meta{\n  grid-template-columns:96px 71px minmax(0,100px)!important;flex:1;min-width:0;\n  gap:9px!important;position:static!important;justify-content:start\n }\n html:root body #galleryView #amNotePad#amNotePad .an-toolbar .an-meta>:is(#amMeetingDate,#amCategory,#amGallery),\n html:root body #galleryView #amNotePad#amNotePad .an-toolbar #amMyButton{\n  font:300 12px/18.5px var(--notes-type)!important;letter-spacing:0!important;\n  color:var(--notes-ink)!important;box-shadow:none!important;border:0!important;border-radius:0!important;\n  padding:0 17px 0 2px!important;white-space:nowrap;height:40px!important;min-height:40px!important;\n  background-color:transparent!important;cursor:pointer;font-variant-numeric:tabular-nums\n }\n html:root body #galleryView #amNotePad#amNotePad .an-toolbar .an-meta>select#amCategory{background-position:right 4px center!important;background-size:9px 6px!important}\n html:root body #galleryView #amNotePad#amNotePad .an-toolbar .an-calendar svg{width:14px!important;height:14px!important;right:3px!important}\n html:root body #galleryView #amNotePad#amNotePad .an-toolbar #amGallery:after{right:4px;width:5px;height:5px;top:42%}\n html:root body #galleryView #amNotePad .an-toolbar #amMyButton{display:inline-flex;align-items:center;justify-content:flex-end;gap:5px;flex:none}\n html:root body #galleryView #amNotePad#amNotePad .an-toolbar #amMyButton{padding:0 2px!important;color:#55464c!important}\n html:root body #galleryView #amNotePad .an-toolbar #amMyButton:after{content:'＋';font-size:13px}\n html:root body #galleryView #amNotePad .an-toolbar #amMyButton[aria-expanded=true]:after{content:'−'}\n html:root body #galleryView #amNotePad#amNotePad .an-toolbar :is(#amMyButton,#amMeetingDate,#amGallery)[aria-expanded=true]{text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1px}\n html:root body #galleryView #amNotePad#amNotePad .an-month{left:0;top:100%;width:min(100%,322px);border-color:var(--notes-rule);padding:10px}\n html:root body #galleryView #amNotePad#amNotePad .an-month :is(button,span,small,strong){font:300 13px/18.5px var(--notes-type)!important;letter-spacing:0}\n html:root body #galleryView #amNotePad#amNotePad .an-month .an-month-nav button{font-size:19px!important}\n html:root body #galleryView #amNotePad#amNotePad .an-month .an-days button:not([aria-pressed=true]):hover{background:#f4f1f0}\n html:root body #galleryView #amNotePad#amNotePad .an-month .an-days [aria-current=date]{box-shadow:inset 0 0 0 1px #95888b}\n html:root body #galleryView #amNotePad#amNotePad .an-month .an-days [aria-pressed=false],html:root body #galleryView #amNotePad#amNotePad .an-month .an-month-nav :is(button,strong){color:var(--notes-ink)}\n html:root body #galleryView #amNotePad#amNotePad :is(.an-head>span,#amRecordScope,#amRecordScope b,.an-footer .an-more,.an-writing-help,.an-items small,.an-items summary,#amPrior small){\n  font:300 12px/18.5px var(--notes-type)!important;letter-spacing:0!important\n }\n html:root body #galleryView #amNotePad#amNotePad #amRecordScope{color:var(--notes-soft)}\n html:root body #galleryView #amNotePad#amNotePad #amDrawing button.am-category,\n html:root body #galleryView #amNotePad#amNotePad :is(.an-link,.an-close,.an-main,.an-status,.an-rules,.an-examples,.an-hint,.an-next,.an-items button),\n html:root body #editorView #fitTools :is(#amEditor,#fitOpen),html:root body dialog.amemo :is(button,small,label,.am-link){\n  font:300 13px/19px var(--notes-type)!important;letter-spacing:0!important\n }\n html:root body #galleryView #amNotePad#amNotePad :is(.an-head h2,.an-items h3,.an-items strong),\n html:root body dialog.amemo .am-head h2{font:400 15px/22px var(--aisel-font,sans-serif)!important;color:var(--notes-ink)}\n html:root body dialog.amemo :is(input,textarea,select){font:300 16px/1.55 var(--notes-type)!important}\n html:root body dialog.amemo .am-list button strong{font:300 14px/20px var(--notes-type)!important}\n html:root body #galleryView #amNotePad#amNotePad #amWorkspace #amNoteText::placeholder{font:300 14px/1.65 var(--notes-type);color:#766e70}\n #galleryView #amNotePad #amMyEntries{font:300 13px/20px var(--notes-type);padding:9px 12px 11px;background:#f8f7f6;margin:0 0 6px;color:var(--notes-ink);border-radius:5px}\n #galleryView #amNotePad #amMyEntries .an-my-line{display:flex;align-items:center;justify-content:space-between;gap:8px;color:var(--notes-soft);font:300 12px/20px var(--notes-type);overflow-wrap:anywhere}\n #galleryView #amNotePad #amMyEntries .an-my-line strong{font:inherit;color:var(--notes-ink);flex:none}\n #galleryView #amNotePad #amMyEntries .an-my-drawings{display:flex;align-items:center;gap:12px;margin:2px 0 5px;border-bottom:1px solid var(--notes-rule);padding-bottom:3px}\n html:root body #galleryView #amNotePad #amMyEntries :is(button,select){font:300 13px/19px var(--notes-type)!important;background-color:transparent!important;color:#473b40!important;border:0!important;margin:0!important;padding:0 2px!important;min-height:36px;white-space:nowrap}\n #galleryView #amNotePad #amMyEntries button:enabled{cursor:pointer;text-decoration:underline;text-underline-offset:4px}\n #galleryView #amNotePad #amMyEntries button:disabled{cursor:default;opacity:.78}\n #galleryView #amNotePad #amMyEntries .an-my-rows{max-height:200px;overflow:auto;overscroll-behavior:contain;color:var(--notes-soft);font-size:12px}\n #galleryView #amNotePad #amMyEntries details{margin:0;padding:0;border:0}\n #galleryView #amNotePad #amMyEntries summary{display:flex;gap:10px;align-items:center;min-height:36px;list-style:none;color:var(--notes-ink);font:300 13px/18.5px var(--notes-type);cursor:pointer;overflow-wrap:anywhere}\n #galleryView #amNotePad #amMyEntries summary:after{content:\"＋\";margin-left:auto}\n #galleryView #amNotePad #amMyEntries details[open] summary:after{content:\"−\"}\n #galleryView #amNotePad #amMyEntries time{color:var(--notes-soft);font-variant-numeric:tabular-nums}\n #galleryView #amNotePad #amMyEntries pre{white-space:pre-wrap;overflow-wrap:anywhere;font:300 14px/1.65 var(--notes-type);background:white;color:var(--notes-ink)}\n}\n@media screen and (max-width:365px){\n html:root body #galleryView #amNotePad#amNotePad .an-toolbar .an-meta{grid-template-columns:91px 66px minmax(0,1fr)!important;gap:3px!important}\n html:root body #galleryView #amNotePad#amNotePad .an-toolbar{gap:4px}\n html:root body #galleryView #amNotePad#amNotePad .an-toolbar .an-meta>:is(#amMeetingDate,#amCategory,#amGallery){padding:0 15px 0 1px!important}\n}";
  padStyle.textContent+="@media screen{\n html body #galleryView #amNotePad#amNotePad .an-head{gap:8px;flex-wrap:wrap}\n html body #galleryView #amNotePad#amNotePad .an-head>span{margin-left:auto}\n html body #galleryView #amNotePad#amNotePad #amTeamOpen,html body #galleryView #amNotePad#amNotePad #amLogRetry{\n   background:transparent!important;padding:0 2px!important;min-height:32px!important;border:none!important;box-shadow:none!important;color:#55464c!important;\n   font:300 12px/18.5px var(--notes-type)!important;text-decoration:underline;text-underline-offset:4px;text-decoration-color:#c5b8bd;cursor:pointer\n }\n html body #galleryView #amNotePad #amTeamOpen[hidden],html body #galleryView #amNotePad #amLogRetry[hidden],body #amTeamLog:not([open]),body #amTeamLog [hidden]{display:none!important}\n body dialog#amTeamLog{position:fixed;inset:0;margin:auto;box-sizing:border-box;max-height:min(86dvh,740px);width:min(530px,calc(100vw - 24px));padding:20px 22px 16px;border:0;border-radius:9px;background:white;color:#353431;font:300 14px/1.5 \"Pretendard Entry\",sans-serif;overflow:auto}\n body #amTeamLog::backdrop{background:#30272b55}\n body #amTeamLog header,body #amTeamLog .act-who,body #amTeamLog .act-filters{display:flex;align-items:center;justify-content:space-between;gap:8px}\n body #amTeamLog h2{font:400 16px/24px var(--aisel-font,sans-serif);margin:0}\n body #amTeamLog :is(button,input,select){font:300 13px/20px \"Pretendard Entry\",sans-serif!important;box-sizing:border-box;margin:0;background-color:white!important;color:#413b39!important;min-width:0;width:auto;height:38px;letter-spacing:0;box-shadow:none!important;border-radius:4px}\n body #amTeamLog button{border:0;padding:0 3px;cursor:pointer;white-space:nowrap}\n body #amTeamLog :is(select,input){padding:0 6px;border:1px solid #eae6e3}\n body #amTeamLog select{flex:1;padding-right:18px}\n body #amTeamLog input{width:130px}\n body #amTeamLog .act-filters{margin:10px 0 14px}\n body #amTeamLog ol{list-style:none;margin:6px 0 14px;padding:0}\n body #amTeamLog li{display:grid;grid-template-columns:44px minmax(0,1fr);gap:7px;border-top:1px solid #ebe8e6;padding:14px 0;overflow-wrap:anywhere}\n body #amTeamLog .act-who{justify-content:start;flex-wrap:wrap;font-size:12px;color:#6c6661;row-gap:1px}\n body #amTeamLog .act-who strong{font:400 13px/20px var(--aisel-font,sans-serif);color:#353431}\n body #amTeamLog .act-who small{margin-left:auto}\n body #amTeamLog .act-what{margin-top:4px}\n body #amTeamLog :is(time,small,.act-status){color:#6c6661;font:300 12px/18.5px \"Pretendard Entry\",sans-serif;font-variant-numeric:tabular-nums}\n body #amTeamLog>small, body #amTeamLog>button{display:block}\n @media(max-width:380px){body dialog#amTeamLog{padding:12px}body #amTeamLog input{width:113px}body #amTeamLog .act-filters{gap:4px}}\n}";
  padStyle.textContent+="@media screen{\n html[data-app-edition=owner] body #galleryView #gallerySheetLinkRow{align-items:center;min-width:0;gap:12px}\n html[data-app-edition=owner] body #galleryView #gallerySheetLinkRow #aiselWorkspaceSheet{flex:none}\n html body #galleryView #amTeamPeek[hidden],html body #galleryView[data-meeting=\"1\"] #amTeamPeek{display:none!important}\n html body #galleryView #gallerySheetLinkRow button#amTeamPeek:not([hidden]){\n   box-sizing:border-box;display:flex;min-width:0;max-width:100%;flex:1 1 0;width:0;align-items:center;justify-content:flex-start;gap:8px;\n   height:28px;min-height:28px;margin:0;padding:0 2px 0 1px;background:transparent!important;border:0;border-radius:0;\n   box-shadow:none!important;text-align:left;cursor:pointer;color:#51434a;font:300 12px/18.5px \"Pretendard Entry\",var(--aisel-font,sans-serif);letter-spacing:0;white-space:nowrap\n }\n html body #galleryView #amTeamPeek span{overflow:hidden;text-overflow:ellipsis;min-width:0;font:inherit;color:#6c6661}\n html body #galleryView #amTeamPeek span:empty{display:none}\n html body #galleryView #amTeamPeek::after{content:'';border:solid #8d8285;border-width:0 1px 1px 0;transform:rotate(-45deg);width:5px;height:5px;flex:none}\n html body #galleryView #amTeamPeek:is(:hover,:focus-visible){text-decoration:underline;text-underline-offset:4px}\n}";
  document.head.append(padStyle);
  const padHead=element('div',undefined,'an-head'),padTitle=element('h2','회의 메모장'),padBody=element('div',undefined,'an-body');
  padBody.id='amNoteBody';
  const padMeta=element('div',undefined,'an-meta'),staffName=element('span');
  const padField=element('textarea');padField.id='amNoteText';padField.placeholder='회의 내용을 입력해 주세요.';padField.setAttribute('aria-label','제품별 회의 메모');
  const addProduct=action('메모 추가',()=>{
    if(!padCurrent(padUid,padDate)||writing)return;
    showEntry(padField.hidden);
    if(!padField.hidden)padField.focus();
  },'an-link');
  addProduct.hidden=true;
  // One trigger and one calendar for the selected Korean business date.
  const popup=element('div',undefined,'an-month');
  popup.hidden=true;popup.id='amMeetingCalendar';popup.setAttribute('role','dialog');popup.setAttribute('aria-label','회의 날짜 선택');
  const dateText=element('span');
  let visibleMonth='';
  function closeMonth(focus=false){
    popup.hidden=true;calendarButton.setAttribute('aria-expanded','false');
    if(focus)calendarButton.focus({preventScroll:true});
  }
  function chooseDay(day){
    if(!padCurrent(padUid,padDate)||writing)return;
    closeMonth(true);
    void selectDate(day);
  }
  const calendarButton=action('',()=>{
    if(!padCurrent(padUid,padDate)||writing)return;
    if(!popup.hidden){closeMonth(true);return;}
    closeMyEntries();popup.hidden=false;calendarButton.setAttribute('aria-expanded','true');
    drawMonth(padDate.slice(0,7),padDate);
  },'an-calendar');
  calendarButton.id='amMeetingDate';
  calendarButton.setAttribute('aria-haspopup','dialog');calendarButton.setAttribute('aria-expanded','false');
  calendarButton.setAttribute('aria-controls',popup.id);calendarButton.append(dateText);
  const ymd=d=>d.toISOString().slice(0,10);
  const utc=day=>new Date(day+'T12:00:00Z');
  function changeMonth(offset){
    const d=utc(visibleMonth+'-01');
    d.setUTCMonth(d.getUTCMonth()+offset);
    if(d.getUTCFullYear()<1||d.getUTCFullYear()>9999)return;
    const next=ymd(d).slice(0,7);
    drawMonth(next,next+'-01');
  }
  function drawMonth(month,focusDay){
    visibleMonth=month;
    const first=utc(month+'-01'),last=utc(month+'-01'),todayDate=today();
    last.setUTCMonth(last.getUTCMonth()+1,0);
    const nav=element('div',undefined,'an-month-nav'),grid=element('div',undefined,'an-days'),foot=element('div',undefined,'an-month-foot');
    const back=action('‹',()=>changeMonth(-1)),next=action('›',()=>changeMonth(1));
    back.setAttribute('aria-label','이전 달');next.setAttribute('aria-label','다음 달');
    const heading=element('strong',first.getUTCFullYear()+'년 '+(first.getUTCMonth()+1)+'월');
    heading.setAttribute('aria-live','polite');nav.append(back,heading,next);
    for(const day of '일월화수목금토')grid.append(element('span',day));
    const saved=new Set(days);
    for(const [code,d] of Object.entries(allWorkOrders||{}))if(permittedCode(code)&&Array.isArray(d?.meetingDays))for(const day of d.meetingDays)saved.add(day);
    for(let i=1;i<=last.getUTCDate();i++){
      const key=month+'-'+String(i).padStart(2,'0'),button=action(String(i),()=>chooseDay(key));
      if(i===1)button.style.gridColumnStart=String(first.getUTCDay()+1);
      button.dataset.day=key;button.setAttribute('aria-pressed',String(key===padDate));
      button.setAttribute('aria-label',key+(saved.has(key)?' 메모 있음':''));
      if(key===todayDate)button.setAttribute('aria-current','date');
      if(saved.has(key))button.dataset.saved='1';
      grid.append(button);
    }
    foot.append(element('small','저장한 메모'),action('오늘',()=>chooseDay(today())));
    popup.replaceChildren(nav,grid,foot);
    if(focusDay)grid.querySelector('[data-day="'+focusDay+'"]')?.focus({preventScroll:true});
  }
  function updateCalendar(){
    dateText.textContent=padDate;
    calendarButton.setAttribute('aria-label','메모 날짜 '+padDate);
    if(!popup.hidden)drawMonth(visibleMonth,document.activeElement?.dataset.day);
  }
  popup.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMonth(true);return;}
    const offset=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7})[e.key],key=e.target.dataset.day;
    if(!offset||!key)return;
    e.preventDefault();e.stopPropagation();
    const d=utc(key);d.setUTCDate(d.getUTCDate()+offset);
    if(d.getUTCFullYear()>=1&&d.getUTCFullYear()<=9999)drawMonth(ymd(d).slice(0,7),ymd(d));
  });
  function closeOutside(e){
    if(!popup.hidden&&!calendarButton.contains(e.target)&&!popup.contains(e.target))closeMonth();
  }
  document.addEventListener('pointerdown',closeOutside,true);
  document.addEventListener('focusin',closeOutside,true);
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [key,v] of Object.entries({width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))icon.setAttribute(key,v);
  const path=document.createElementNS(icon.namespaceURI,'path');
  path.setAttribute('d','M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4M17 3v4M3 10h18M8 14h1M12 14h1M16 14h1M8 17h1M12 17h1');
  icon.append(path);calendarButton.append(icon);
  const gallery=byId('galleryView'),nav=element('nav',undefined,'noprint');
  nav.id='amDayNav';nav.hidden=true;nav.setAttribute('aria-label','작업지시서 보기');
  const listTab=action('작업지시서 목록',()=>selectTab(false)),meetingTab=action('회의 메모',()=>selectTab(true));
  meetingTab.id='amDayTab';meetingTab.setAttribute('aria-controls','amNotePad');
  nav.append(listTab,meetingTab);
  function selectTab(on){
    if(on&&(!allowed()||!liveUid()))return;
    if(!on){closeMyEntries();clearProduct();category.value='';closeMonth();if(padUid)storeDraft();}
    gallery.dataset.meeting=on?'1':'0';
    listTab.setAttribute('aria-pressed',String(!on));meetingTab.setAttribute('aria-pressed',String(on));
    pad.hidden=!on;
    if(on&&padDate&&!writing)renderPages();
  }
  const hint=element('span','다음 제품을 적기 전에 엔터를 두 번 눌러주세요.','an-hint');
  const guide=element('dl',undefined,'an-rules');
  for(const [kind,description] of [
    ['샘플','수량 없이 제품명과 컬러만 적어도 돼요.'],
    ['재샘','제품명 앞에 ‘재샘’을 붙여주세요.'],
    ['발주','컬러와 사이즈별 수량을 적어주세요.'],
    ['공장','셔링티 / 월드처럼 적으면 자동으로 채워져요. 미정이면 비워두세요.']
  ])guide.append(element('dt',kind),element('dd',description));
  hint.id='amWritingHint';guide.id='amWritingGuide';
  const help=element('div',undefined,'an-writing-help');help.id='amWritingHelp';help.hidden=true;
  help.append(hint,guide,element('div',padExample,'an-examples'));
  const more=action('작성 방법',()=>{
    help.hidden=!help.hidden;more.setAttribute('aria-expanded',String(!help.hidden));
  },'an-more');
  more.setAttribute('aria-expanded','false');more.setAttribute('aria-controls',help.id);
  const padFoot=element('div',undefined,'an-footer'),status=element('div','','an-status'),pages=element('div',undefined,'an-items');
  const savePad=action('메모 저장',savePage,'an-main');status.setAttribute('role','status');
  // The meeting sketchbook starts from a garment family. It has no workorder target.
  let openSketch;
  // The same unfilled outlines appear in the pad and the category switcher.
  const families=[
    ['팬츠',{
      body:'M59 13 Q80 16 101 13 C104 22 109 31 109 44 C109 71 115 115 116 146 Q98 148 83 146 L80 52 L77 146 Q62 148 44 146 C45 115 51 71 51 44 C51 31 56 22 59 13 Z',
      thread:'M80 15V52M65 45Q64 83 58 146M95 45Q96 83 102 146 M80 53L75 59M80 53L85 59',
      stitch:'M45 142Q61 144 77 142M83 142Q99 144 115 142'
    }],
    ['스커트',{
      body:'M58 18 Q80 21 102 18 C107 29 111 39 114 55 Q126 107 143 134 Q136 138 126 137 Q118 136 111 140 Q104 143 96 141 Q88 140 80 143 Q71 140 64 141 Q56 143 49 140 Q42 136 34 137 Q24 138 17 134 Q34 106 46 55 C49 39 53 29 58 18Z',
      thread:'M60 46Q53 98 33 136 M72 70Q65 114 57 141 M79 101L80 142 M94 69Q98 113 98 141 M103 52Q109 104 122 136',
      stitch:'M19 131Q27 135 36 133T53 137Q59 138 66 137T80 139Q87 136 96 137T112 136Q120 132 127 133T141 131'
    }],
    ['상의',{
      body:'M61 27Q80 31 99 27L119 35 Q123 37 125 46 L145 126 L131 130 L110 67 C106 86 104 94 107 109 L110 127 Q80 130 50 127 L53 109 C56 94 54 86 50 67 L29 130L15 126L35 46Q37 37 41 35Z',
      thread:'M61 27Q66 39 80 39Q94 39 99 27M58 29Q65 42 80 42Q95 42 102 29 M40 36Q50 49 50 67 M120 36Q110 49 110 67M17 118L31 122M129 122L143 118 M51 120Q80 123 109 120M53 104L66 101M107 97L95 101',
      stitch:'M52 122Q80 125 108 122 M17 120L30 124 M130 124L143 120'
    }]
  ];
  function familyArt(art,design){
    const ns=art.namespaceURI;
    const add=(to,tag,attrs)=>{
      const el=document.createElementNS(ns,tag);
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
      to.append(el);return el
    };
    art.setAttribute('viewBox','0 0 160 160');art.setAttribute('aria-hidden','true');
    const draw=(d,attrs)=>add(art,'path',{d,fill:'none',stroke:'#504649',...attrs});
    draw(design.body,{'stroke-width':1.65});
    draw(design.thread,{'stroke-width':1.08,opacity:.85});
    draw(design.stitch,{'stroke-width':.9,'stroke-dasharray':'1.4 1.9'});
  }
  function chooseFamily(){
    if(writing||!padCurrent(padUid,padDate)||pad.hidden||!isViewVisible_('galleryView')||!storeDraft())return;
    const {body,foot,seq}=shell('도식화 선택','categories');
    foot.hidden=true;
    const uid=padUid,day=padDate,ns='http://www.w3.org/2000/svg';
    for(const [name,design] of families){
      const tile=action('',()=>{
        if(seq!==token||!padCurrent(uid,day)||pad.hidden||!isViewVisible_('galleryView'))return;
        dismiss();void openSketch(name,uid,day);
      },'am-category');
      const art=document.createElementNS(ns,'svg');
      familyArt(art,design);tile.append(art,element('span',name));body.append(tile);
    }
  }
  const category=element('select');category.id='amCategory';category.setAttribute('aria-label','카테고리');
  for(const name of ['','팬츠','스커트','상의','기타'])category.add(new Option(name||'카테고리',name));
  const prior=element('section'),daily=element('div',undefined,'an-entry'),workspace=element('div');
  prior.id='amPrior';prior.hidden=true;prior.setAttribute('aria-label','선택한 제품의 메모');
  workspace.id='amWorkspace';
  const drawing=element('div');drawing.id='amDrawing';drawing.setAttribute('role','group');drawing.setAttribute('aria-label','도식화');
  for(const [name,design] of families){
    const tile=action('',()=>{
      if(writing||!padCurrent(padUid,padDate)||pad.hidden||!isViewVisible_('galleryView')||!storeDraft())return;
      closeMyEntries();void openSketch(name,padUid,padDate);
    },'am-category');
    tile.setAttribute('aria-haspopup','dialog');
    const art=document.createElementNS('http://www.w3.org/2000/svg','svg');
    familyArt(art,design);tile.append(art,element('span',name));drawing.append(tile);
  }
  // Use the existing local day journal. Only a completed transaction supplies a timestamp.
  const recordScope=element('div'),recordWhen=element('span');recordScope.id='amRecordScope';
  recordScope.append(element('b','에이슬 업무 전용'),recordWhen);
  function showRecordScope(last){
    closeMyEntries();
    recordWhen.textContent=last&&last.uid===padUid&&last.date===padDate&&Number.isFinite(last.time)&&last.time>0&&last.time<8640000000000000
      ?'최근 메모 '+pageTime(last.time)+' 저장 · 작업 내역 대표 공유':'저장한 작업 내역은 대표와 공유돼요';
  }
  // A private index over already-saved entries, never the draft or a new activity log.
  const myPanel=element('section'),barRow=element('div',undefined,'an-toolbar');
  myPanel.id='amMyEntries';myPanel.hidden=true;myPanel.setAttribute('aria-label','이 기기에 저장한 내 기록');
  const myButton=action('내 기록',()=>myPanel.hidden?void openMyEntries():closeMyEntries());
  myButton.id='amMyButton';myButton.setAttribute('aria-controls',myPanel.id);myButton.setAttribute('aria-expanded','false');
  let myRevision=0;
  function closeMyEntries(){
    ++myRevision;myButton.setAttribute('aria-expanded','false');myPanel.hidden=true;myPanel.replaceChildren();
  }
  function sketchDb(){
    const req=indexedDB.open('aisel-meeting-sketches',1);
    req.onupgradeneeded=()=>{
      const store=req.result.createObjectStore('notes',{keyPath:['uid','family','id']});
      store.createIndex('family',['uid','family']);
    };
    return req;
  }
  function mySketchCounts(uid){
    return new Promise((resolve,reject)=>{
      const req=sketchDb();
      req.onerror=req.onblocked=()=>reject(Error('storage'));
      req.onsuccess=()=>{
        const db=req.result;
        try{
          const tx=db.transaction('notes','readonly'),idx=tx.objectStore('notes').index('family');
          // Count keys for this account without opening drawings or attachments.
          const totals=families.map(([name])=>idx.count([uid,name]));
          tx.oncomplete=()=>resolve(totals.map(r=>r.result));
          tx.onabort=()=>reject(Error('storage'));
        }catch(e){reject(e)}
        finally{db.close()}
      };
    });
  }
  async function openMyEntries(){
    const uid=padUid,day=padDate;
    if(!padCurrent(uid,day)||writing||pad.hidden)return;
    closeMonth();
    const seq=++myRevision,visible=()=>seq===myRevision&&!myPanel.hidden&&!pad.hidden&&padCurrent(uid,day)&&isViewVisible_('galleryView');
    myButton.setAttribute('aria-expanded','true');myPanel.hidden=false;
    const title=element('div',undefined,'an-my-line'),links=element('div',undefined,'an-my-drawings');
    const dates=element('select'),rows=element('div',undefined,'an-my-rows');
    title.append(element('strong','이 기기에 저장한 내 기록'),element('span',padAccount()));
    dates.setAttribute('aria-label','내 기록에서 회의일 선택');dates.hidden=true;
    const line=element('div',undefined,'an-my-line');line.append(element('span','회의 메모'),dates);
    myPanel.replaceChildren(title,links,line,rows);
    links.textContent='도식 기록을 불러오는 중…';rows.textContent='메모를 불러오는 중…';
    mySketchCounts(uid).then(counts=>{
      if(!visible())return;
      links.replaceChildren();
      families.forEach(([name],i)=>{
        const b=action(name+' '+counts[i]+'건',()=>{
          if(!visible()||writing||!storeDraft())return;
          closeMyEntries();void openSketch(name,uid,day,true);
        });
        b.disabled=!counts[i];b.setAttribute('aria-label',name+' 도식 기록 '+counts[i]+'건');links.append(b);
      });
    }).catch(()=>{if(visible())links.textContent='도식 기록을 열 수 없어요.'});
    let request=0;
    async function listDay(){
      const date=dates.value,token=++request;
      rows.textContent='메모를 불러오는 중…';
      try{
        const saved=await padRead(uid,date);
        if(!visible()||request!==token)return;
        rows.replaceChildren();rows.scrollTop=0;
        for(const item of saved.sort((a,b)=>b.time-a.time)){
          if(item.uid!==uid||item.date!==date)continue;
          const detail=element('details'),summary=element('summary');
          const pieces=Array.isArray(item.parts)?item.parts:[],name=pieces[0]?.name||'회의 메모';
          const clock=Number.isFinite(item.time)&&item.time>0&&item.time<8640000000000000?pageTime(item.time):'';
          summary.append(element('time',clock),element('span',name+(pieces.length>1?' 외 '+(pieces.length-1)+'개':'')));
          detail.append(summary,element('pre',item.raw));rows.append(detail);
        }
        if(!rows.children.length)rows.textContent='저장한 메모가 없어요.';
      }catch{if(visible()&&request===token)rows.textContent='메모를 열 수 없어요.'}
    }
    try{
      const stored=await padRead(uid);
      if(!visible())return;
      if(!stored.length){rows.textContent='저장한 메모가 없어요.';return}
      for(const date of stored)dates.add(new Option(date,date));
      dates.value=stored.includes(day)?day:stored[0];dates.hidden=false;
      dates.addEventListener('change',listDay);void listDay();
    }catch{if(visible())rows.textContent='메모를 열 수 없어요.'}
  }
  pad.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&!myPanel.hidden){
      ev.preventDefault();closeMyEntries();myButton.focus({preventScroll:true})
    }
  });
  barRow.append(padMeta,myButton);
  // Only committed design actions are summarized. No textarea listeners, draft bodies or file contents.
  const teamPath='aiselDesignActivityV1',types={sketch:'도식 저장',memo:'회의 메모',link:'제품 메모',fitting:'피팅노트',sheet:'작업지시서',export:'파일 내보내기',undo:'저장 취소',pdf:'인쇄 창 열기'};
  const activityUser=()=>{
    const s=window.AiselAccess?.session;
    return s?.active&&s.uid&&s.uid===workorderFirebaseApp_.auth().currentUser?.uid&&allowed()&&['owner','designer'].includes(s.role)?s:null;
  };
  const canSeeTeam=()=>document.documentElement.dataset.appEdition==='owner'&&window.AiselAccess?.isOwner===true&&activityUser()?.role==='owner';
  const queuePrefix=uid=>'aisel-design-log:v1:'+encodeURIComponent(uid)+':';
  const activeSends=new Set(),unwritten=new Map();
  let retryTimer,delayMs=15000,teamUid='',queueOwner='';
  const retryHint=action('작업 기록 전송 대기 · 다시 시도',()=>resumeHistory());
  retryHint.id='amLogRetry';retryHint.hidden=true;
  function queueKeys(uid){
    const prefix=queuePrefix(uid),keys=new Set([...unwritten.keys()].filter(k=>k.startsWith(prefix)));
    try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith(prefix))keys.add(key)}}catch{}
    return [...keys];
  }
  function scheduleResume(uid){
    if(!uid||activityUser()?.uid!==uid)return;
    retryHint.hidden=queueKeys(uid).length===0;
    if(retryHint.hidden){delayMs=15000;clearTimeout(retryTimer);retryTimer=null;return}
    if(!retryTimer&&navigator.onLine!==false){
      retryTimer=setTimeout(()=>{retryTimer=null;resumeHistory()},delayMs);
      delayMs=Math.min(delayMs*2,300000);
    }
  }
  async function sendHistory(key,row){
    if(!row||!Object.hasOwn(types,row.kind)||activityUser()?.uid!==row.uid||!key.startsWith(queuePrefix(row.uid))||activeSends.has(key))return;
    if(navigator.onLine===false){scheduleResume(row.uid);return}
    const id=key.slice(queuePrefix(row.uid).length);
    if(!/^[a-z]+_[a-f0-9-]{36}$/.test(id))return;
    activeSends.add(key);
    try{
      const ref=workorderDatabase_.ref(teamPath).child(id);
      // Rebuild the small allowlist even on retries. Never serialize storage objects or attachments wholesale.
      const {uid,name,made,kind,label,code}=row;
      const value={uid,name,made,kind,label,code,at:firebase.database.ServerValue.TIMESTAMP};
      try{await ref.set(value)}
      catch(err){
        if(!/permission.denied/i.test(String(err?.code||err?.message))||activityUser()?.uid!==uid)throw err;
        const prior=(await ref.once('value')).val();
        if(!prior||!['uid','kind','label','code'].every(k=>prior[k]===value[k])||!Number.isFinite(prior.at))throw err;
      }
      unwritten.delete(key);
      try{localStorage.removeItem(key)}catch{}
    }catch{}finally{activeSends.delete(key);scheduleResume(row.uid)}
  }
  function resumeHistory(){
    const s=activityUser();if(!s)return;
    clearTimeout(retryTimer);retryTimer=null;
    const keys=queueKeys(s.uid);
    if(navigator.onLine!==false)for(const key of keys.slice(0,20)){
      try{const row=unwritten.get(key)||JSON.parse(localStorage.getItem(key));if(row?.uid===s.uid)void sendHistory(key,row)}catch{}
    }
    scheduleResume(s.uid);
  }
  function logDesign(uid,kind,label,code='',id=''){
    try{
      const s=activityUser();if(!s||s.uid!==uid||!Object.hasOwn(types,kind))return;
      const tag=String(label||types[kind]).replace(/\s+/g,' ').trim().slice(0,76)||types[kind];
      const row={uid,name:s.displayName||'',made:Date.now(),kind,label:tag,code:/^[A-Za-z0-9_-]{1,100}$/.test(code)?code:''};
      const key=queuePrefix(uid)+kind+'_'+(/^[a-f0-9-]{36}$/i.test(id)?id.toLowerCase():crypto.randomUUID());
      try{localStorage.setItem(key,JSON.stringify(row))}catch{unwritten.set(key,row)}
      void sendHistory(key,row);
    }catch{/* Publishing a summary never changes the outcome of a document save. */}
  }
  function logDrawing(c,msg,kind){
    try{
      const l=(msg.body?JSON.parse(msg.body)?.look:msg.shape)||{};
      const type=Number(l.type),fit=['','와이드','세미 플레어','스트레이트','A라인','H라인','테이퍼드','커브드','조거','슬림','플레어'][type];
      const family=c.family||(type===0?'상의':[4,5].includes(type)?'스커트':fit?'팬츠':'피팅노트');
      const title=[family];
      if(family==='팬츠')title.push(['','아네트','라인','일반 바지'][+l.block],fit,['풀 렝스','발목','카프리','버뮤다','하프팬츠'][+l.len]);
      if(family==='스커트')title.push(({4:'셀린',5:'시아'})[+l.block],fit);
      if(family==='상의'&&type===0)title.push(['티셔츠','블라우스','셔츠','가디건','니트','베스트','슬리브리스','원피스','재킷','셋업','스카프'][+l.style||0]);
      if(kind==='export'&&Number.isInteger(msg.count))title.push(msg.count+'건');
      const ref=kind==='export'?msg.linked:null;
      if(ref&&!ref.code)title.unshift(ref.label);
      logDesign(c.uid,kind,title.filter(Boolean).join(' · '),ref?.code||(c.family?'':c.code),msg.id);
    }catch{}
  }
  window.addEventListener('online',resumeHistory);
  window.addEventListener('pageshow',resumeHistory);
  window.addEventListener('aisel-design-committed',e=>{
    const d=e.detail;if(!d||!['sheet','pdf'].includes(d.kind)||!d.code||!permittedCode(d.code))return;
    logDesign(d.uid,d.kind,d.name||d.code,d.code);
  });
  const team=element('dialog',undefined,'noprint'),topTeam=element('header'),filters=element('div',undefined,'act-filters');
  team.id='amTeamLog';team.setAttribute('aria-label','팀 작업 기록');
  function openTeam(){
    if(!canSeeTeam()||team.open||!galleryActive())return;
    closeMyEntries();closeMonth();teamUid=liveUid();teamDay.value=today();teamDay.max=today();teamName.value='';teamFollowsToday=true;
    preview.hidden=true;team.showModal();void loadTeam(false);
  }
  const teamButton=action('팀 작업 기록',openTeam);
  teamButton.id='amTeamOpen';teamButton.hidden=true;teamButton.setAttribute('aria-haspopup','dialog');
  const teamDay=element('input'),teamName=element('select'),updateTeam=action('새로고침',()=>loadTeam(false));
  teamDay.type='date';teamDay.setAttribute('aria-label','기록 날짜');teamName.setAttribute('aria-label','기록 담당자');
  teamName.add(new Option('담당자 전체',''));
  const teamInfo=element('div',undefined,'act-status'),teamRows=element('ol'),teamMore=action('이전 기록 더 보기',()=>loadTeam(true));
  teamInfo.setAttribute('role','status');teamMore.hidden=true;
  const closeLog=action('닫기',()=>team.close());
  topTeam.append(element('h2','팀 작업 기록'),closeLog);
  filters.append(teamDay,teamName,updateTeam);
  team.append(topTeam,filters,teamInfo,teamRows,teamMore,element('small','한국 시간 · 서버 도착일 기준입니다. 품번 전 도식과 개인 메모의 원본은 작성자 기기에 남아요.'));
  document.body.append(team);
  let teamSeq=0,teamData=[],teamNext=null,teamWatch=null,midnightTimer,readTimer,teamFollowsToday=true;
  const previewText=element('span'),preview=action('팀 기록',openTeam);
  preview.id='amTeamPeek';preview.hidden=true;
  preview.setAttribute('aria-haspopup','dialog');preview.setAttribute('aria-label','오늘의 팀 작업 기록');
  preview.append(previewText);
  if(document.documentElement.dataset.appEdition==='owner')byId('gallerySheetLinkRow').prepend(preview);
  function showPeek(v){
    const desc=v?.kind==='sketch'?v.label.replace(/^팬츠 · /,'').replaceAll(' · ',' '):v?(v.label.startsWith(types[v.kind])?v.label:types[v.kind]+' · '+v.label):'';
    const summary=v?pageTime(v.at)+'  '+v.name+' · '+desc:'';
    if(previewText.textContent!==summary)previewText.textContent=summary;
    preview.title=summary||'오늘의 팀 작업 기록';
    preview.setAttribute('aria-label',summary?'오늘의 팀 작업 기록 · '+summary:'오늘의 팀 작업 기록');
  }
  function unwatch(){
    const old=teamWatch;teamWatch=null;clearTimeout(readTimer);
    if(old)old.query.off('value',old.receive);
  }
  function resetTeam(){
    unwatch();teamSeq++;teamUid='';teamData=[];teamNext=null;
    teamName.replaceChildren(new Option('담당자 전체',''));teamRows.replaceChildren();teamInfo.textContent='';teamMore.hidden=true;
  }
  function activeOwner(){return team.open&&teamUid&&teamUid===liveUid()&&canSeeTeam()}
  function galleryActive(){return canSeeTeam()&&!document.hidden&&!gallery.hidden&&isViewVisible_('galleryView')}
  function teamRange(day){
    const start=Date.parse(day+'T00:00:00+09:00');
    return {start,end:start+86400000-1};
  }
  function readBatch(snap,start,end){
    const batch=[];
    snap.forEach(s=>{
      const v=s.val();if(!v||!Number.isFinite(v.at)||v.at<start||v.at>end||!Object.hasOwn(types,v.kind)||typeof v.uid!=='string'||typeof v.label!=='string')return;
      batch.unshift({...v,key:s.key});
    });
    return batch;
  }
  function watchTeam(query,key,receive,failed){
    unwatch();
    const item={key,query,receive:snap=>{if(teamWatch===item&&galleryActive()){clearTimeout(readTimer);receive(snap)}}};
    const cancel=()=>{if(teamWatch===item){unwatch();failed()}};
    teamWatch=item;
    readTimer=setTimeout(()=>{if(teamWatch===item)failed()},14000);
    try{query.on('value',item.receive,cancel)}catch{cancel()}
  }
  // Subscribe only to today's latest summary on the visible owner's list. Opening the log replaces this subscription.
  function syncTeam(){
    clearTimeout(midnightTimer);
    const now=today(),canShow=galleryActive(),showList=canShow&&!team.open&&pad.hidden;
    preview.hidden=!showList;
    if(!canShow){
      unwatch();showPeek();teamSeq++;
      if((team.open||teamUid)&&(!canSeeTeam()||!isViewVisible_('galleryView')||gallery.hidden)){if(team.open)team.close();resetTeam()}
      return;
    }
    const {start,end}=teamRange(now);
    midnightTimer=setTimeout(syncTeam,Math.max(500,end-Date.now()+10));
    if(team.open){
      teamDay.max=now;
      if(teamFollowsToday&&teamDay.value!==now){teamDay.value=now;void loadTeam(false);return}
      if(activeOwner()&&!teamWatch&&(teamDay.value===now||updateTeam.disabled))void loadTeam(false,true);
      return;
    }
    if(!showList){unwatch();showPeek();return}
    const key='list:'+liveUid()+':'+now;
    if(teamWatch?.key===key)return;
    unwatch();showPeek();
    if(navigator.onLine===false)return;
    try{
      const q=workorderDatabase_.ref(teamPath).orderByChild('at').startAt(start).endAt(end).limitToLast(1);
      watchTeam(q,key,snap=>{if(!team.open&&pad.hidden&&key==='list:'+liveUid()+':'+today())showPeek(readBatch(snap,start,end)[0])},()=>showPeek());
    }catch{showPeek()}
  }
  team.addEventListener('close',()=>{if(!team.open){resetTeam();syncTeam()}});
  teamDay.addEventListener('change',()=>{teamFollowsToday=teamDay.value===today();teamName.value='';void loadTeam(false)});
  teamName.addEventListener('change',drawTeam);
  document.addEventListener('visibilitychange',syncTeam);
  window.addEventListener('pagehide',()=>{clearTimeout(midnightTimer);unwatch();teamSeq++;showPeek()});
  window.addEventListener('pageshow',syncTeam);
  window.addEventListener('online',()=>{if(activeOwner()&&galleryActive()&&!teamWatch)void loadTeam(false,true);else syncTeam()});
  window.addEventListener('offline',()=>{
    unwatch();teamSeq++;showPeek();
    if(activeOwner()){teamName.disabled=updateTeam.disabled=false;teamInfo.textContent='연결되면 다시 확인할게요.'}
  });
  new MutationObserver(syncTeam).observe(gallery,{attributes:true,attributeFilter:['style','hidden','data-meeting']});
  function drawTeam(){
    if(!activeOwner())return;
    const visible=teamData.filter(v=>!teamName.value||teamName.value===v.uid);
    teamRows.replaceChildren();
    for(const v of visible){
      const li=element('li'),txt=element('div'),line=element('div',undefined,'act-who');
      line.append(element('strong',v.name||'담당자'),element('span',types[v.kind]),element('small',v.code||'품번 전'));
      const detail=element('div',undefined,'act-what'),current=v.code&&Object.hasOwn(allWorkOrders,v.code)&&allWorkOrders[v.code]?.pumMyeong;
      detail.append(element('span',v.label));
      if(current&&current!==v.label)detail.append(element('span',' · '+current));
      txt.append(line,detail);
      if(Number.isFinite(v.made)&&v.at-v.made>120000)txt.append(element('small','기기 저장 '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric'}).format(v.made)+' '+pageTime(v.made)+' · 나중에 연결됨'));
      li.append(element('time',pageTime(v.at)),txt);teamRows.append(li);
    }
    teamInfo.textContent=visible.length?'작업 '+visible.length+'건'+(teamNext?' · 이전 기록이 더 있어요':''):teamNext?'불러온 기록 중 이 담당자의 작업이 없어요.':'이 날짜에 저장된 작업이 없어요.';
    teamMore.hidden=!teamNext;
  }
  function displayBatch(batch,more,who){
    // Writes are append-only. Keep pages already opened when the live window advances by one record.
    const first=teamRows.firstElementChild,scroll=team.scrollTop,oldHeight=teamRows.offsetHeight;
    const edge=batch[100],head=batch.slice(0,100);
    if(more){
      const keys=new Set(teamData.map(v=>v.key));
      teamData.push(...head.filter(v=>!keys.has(v.key)));teamNext=edge||null;
    }else{
      const overlap=edge?teamData.findIndex(v=>v.key===edge.key):-1;
      if(overlap>=0)teamData=head.concat(teamData.slice(overlap));
      else{teamData=head;teamNext=edge||null}
    }
    const names=new Map();for(const row of teamData)if(!names.has(row.uid))names.set(row.uid,row.name||'담당자');
    teamName.replaceChildren(new Option('담당자 전체',''));
    for(const [uid,name] of names)teamName.add(new Option(name,uid));
    if(names.has(who))teamName.value=who;
    drawTeam();
    if(scroll>0&&!more&&first)team.scrollTop=Math.max(0,scroll+teamRows.offsetHeight-oldHeight);
    teamName.disabled=updateTeam.disabled=false;
  }
  async function loadTeam(more,resume=false){
    if(!activeOwner()||!galleryActive()||(more&&!teamNext))return;
    if(!more){unwatch();teamSeq++}
    const seq=teamSeq,day=teamDay.value,{start,end}=teamRange(day),who=teamName.value;
    const live=()=>seq===teamSeq&&activeOwner()&&galleryActive()&&teamDay.value===day;
    if(!more&&(!resume||day!==today())){teamNext=null;teamData=[];teamRows.replaceChildren();teamName.replaceChildren(new Option('담당자 전체',''))}
    teamMore.hidden=true;teamName.disabled=updateTeam.disabled=true;teamInfo.textContent='기록을 확인하고 있어요.';
    const fail=()=>{
      if(!live())return;
      teamInfo.textContent='기록을 불러오지 못했어요. 연결과 대표 계정을 확인하고 새로고침해 주세요.';
      teamMore.hidden=!teamNext;teamName.disabled=updateTeam.disabled=false;
    };
    try{
      if(!Number.isFinite(start)||day>today()){teamInfo.textContent='날짜를 선택해 주세요.';teamName.disabled=updateTeam.disabled=false;return}
      if(navigator.onLine===false)throw Error('offline');
      const ref=workorderDatabase_.ref(teamPath).orderByChild('at').startAt(start);
      const q=(more?ref.endAt(teamNext.at,teamNext.key):ref.endAt(end)).limitToLast(101);
      if(!more&&day===today()){
        let initial=true;
        watchTeam(q,'log:'+teamUid+':'+day,snap=>{
          if(!live())return;
          displayBatch(readBatch(snap,start,end),false,initial?who:teamName.value);initial=false;
        },fail);
        return;
      }
      let timer;
      const snap=await Promise.race([q.once('value'),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),14000)})]).finally(()=>clearTimeout(timer));
      if(live())displayBatch(readBatch(snap,start,end),more,who);
    }catch{fail()}
  }
  function updateHistoryAccess(){
    const uid=activityUser()?.uid||'';
    if(teamUid&&(!canSeeTeam()||teamUid!==uid)){if(team.open)team.close();resetTeam()}
    teamButton.hidden=!canSeeTeam();
    syncTeam();
    if(queueOwner!==uid){
      queueOwner=uid;clearTimeout(retryTimer);retryTimer=null;delayMs=15000;retryHint.hidden=true;
      if(uid)resumeHistory();
    }
  }
  padHead.append(padTitle,staffName,teamButton);padMeta.append(calendarButton,category,amGallery,popup);
  workspace.append(drawing,padField);padFoot.append(more,savePad);
  daily.append(addProduct,workspace,padFoot,help,status,pages);
  padBody.append(barRow,myPanel,prior,daily);pad.append(padHead,recordScope,retryHint,padBody);
  help.append(element('p','그림을 누르면 도식 아래에 수정할 내용을 적을 수 있어요. 색상에서 원하는 색을 고르거나 투명으로 되돌릴 수 있어요.'));
  help.append(element('p','내 기록에서 이 기기에 저장한 회의 메모와 도식을 볼 수 있어요. 저장·저장 취소·내보내기 시 담당자와 시각, 작업 종류와 핏 또는 제품명이 대표 앱과 대표용 디자인 점검 시트에 남아요. 기기의 메모 원문과 사진, 작성 중인 초안은 이 목록에 보내지 않아요. 품번에 저장한 메모와 피팅노트는 해당 제품을 볼 수 있는 팀원과 공유해요.'));
  category.addEventListener('change',()=>{clearProduct();closeMonth();if(category.value)picker();});
  let productStamp=0,selectedCode='';
  byId('gallerySheetLinkRow').after(nav,pad);

  let padUid='',padDate='',version=0,writing=false,draftTimer=0,days=[],records=[];
  function noteStatus(message,err=false){status.textContent=message;status.dataset.err=err?'1':'0';}
  function padAccount(){return clean(window.AiselAccess?.session?.displayName)||clean(window.AiselAccess.defaultDesigner?.())||'미정';}
  function padCurrent(uid,date){return uid&&uid===padUid&&uid===liveUid()&&allowed()&&padDate===date;}
  function padLocal(key,value){
    try{
      const k='aisel-meeting-pad:'+padUid+':'+key;
      if(value===undefined)return localStorage.getItem(k)||'';
      if(value==='')localStorage.removeItem(k);else localStorage.setItem(k,value);
      return true;
    }catch{return value===undefined?'':false;}
  }

  function draftKey(){return 'draft:'+padDate;}
  let lastPadValue='',separatePad=false;
  const tabKey=()=> 'aisel-meeting-tab:'+JSON.stringify([padUid,padDate]);
  function readPadDraft(){
    lastPadValue=padLocal(draftKey());separatePad=false;
    try{
      const own=sessionStorage.getItem(tabKey());
      if(own!==null){separatePad=true;return own;}
    }catch{}
    return lastPadValue;
  }
  function storeDraft(){
    clearTimeout(draftTimer);
    if(!padUid||!padDate)return true;
    const raw=padField.value;
    // A stale or untouched tab must never erase another tab's work on blur.
    if(!separatePad&&raw===lastPadValue)return true;
    const current=padLocal(draftKey());
    if(separatePad||current!==lastPadValue&&current!==raw){
      separatePad=true;
      try{
        if(raw)sessionStorage.setItem(tabKey(),raw);else sessionStorage.removeItem(tabKey());
        if(raw)noteStatus('다른 창의 초안을 유지했습니다. 이 창의 메모도 닫기 전에 저장해 주세요.',true);
        else {lastPadValue='';separatePad=false;}
        return true;
      }catch{}
    }else if(padLocal(draftKey(),raw)){
      lastPadValue=raw;return true;
    }
    noteStatus('기기 임시 보관 실패 · 창을 닫지 말고 메모 저장을 눌러주세요.',true);
    return false;
  }
  async function selectDate(day){
    if(!padUid||!day||writing)return;
    if(padDate&&!storeDraft())return;
    const uid=padUid,seq=++version;
    clearProduct();
    padDate=day;closeMonth();padLocal('recent',day);updateCalendar();
    padField.value=readPadDraft();records=[];showRecordScope();pages.replaceChildren();showEntry(true);
    noteStatus(padField.value?'저장 전 작성하던 내용을 불러왔습니다.':'');
    try{
      const [saved,list]=await Promise.all([padRead(uid,day),padRead(uid)]);
      if(!padCurrent(uid,day)||seq!==version)return;
      days=list;records=saved.sort((a,b)=>b.time-a.time);
      updateCalendar();renderPages();showEntry(!records.length||!!padField.value);
    }catch{if(seq===version)noteStatus('저장 공간을 열 수 없습니다. 원문을 복사해 주세요.',true);}
  }
  function padRefresh(ok){
    const uid=ok?liveUid():'';
    nav.hidden=!uid;
    if(padUid===uid){if(uid&&!pad.hidden&&padDate&&!writing)renderPages();return;}
    selectTab(false);
    if(padUid)storeDraft();
    ++version;padUid=uid;padDate='';days=[];records=[];showRecordScope();writing=false;
    padField.value='';padField.readOnly=false;pages.replaceChildren();closeMonth();popup.replaceChildren();dateText.textContent='';staffName.textContent='';noteStatus('');
    savePad.disabled=calendarButton.disabled=addProduct.disabled=false;savePad.textContent='메모 저장';showEntry(true);
    if(!uid)return;
    const writer=padAccount();staffName.textContent=writer==='담당자'?'담당자':'담당자  '+writer;
    const last=padLocal('recent'),now=today();
    const resume=/^\d{4}-\d{2}-\d{2}$/.test(last)&&padLocal('draft:'+last);
    selectDate(resume?last:now);
  }
  padField.addEventListener('input',()=>{
    noteStatus('');clearTimeout(draftTimer);storeDraft();
  });
  padField.addEventListener('blur',storeDraft);
  window.addEventListener('pagehide',storeDraft);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)storeDraft();});
  window.addEventListener('beforeunload',event=>{
    if(padUid&&padField.value&&(!storeDraft()||separatePad)){event.preventDefault();event.returnValue='';}
  });
  function pageTime(t){return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(t);}
  function showEntry(show){
    padField.hidden=padFoot.hidden=!show;
    help.hidden=true;more.setAttribute('aria-expanded','false');
    addProduct.hidden=!records.length||!!padField.value;
    addProduct.textContent=show?'입력칸 접기':'메모 추가';
  }
  const sameVersion=(old,p)=>old&&!old.link&&(old.rev||0)===(p.rev||0);
  function editPart(page,part,review){
    if(!padCurrent(page.uid,page.date)||part.link)return;
    const {body,foot,error,seq}=shell(review?part.name+' · 수량 확인':'내용 수정','edit');
    body.append(element('small','처음 쓴 메모\n'+part.raw,'am-link'));
    let values;
    if(review){
      const read=quantityFields(body,part,true);
      values=()=>{
        const result=read();
        return {kind:'발주 예정',resample:false,color:'',checked:true,quantities:result.lines,
          amounts:result.lines.map(r=>r.color+' 1번 '+r.qty[0]+'장 2번 '+r.qty[1]+'장')};
      };
    }else{
      const name=input('text',part.name),factory=input('text',part.factory,'미정'),color=input('text',part.color,'예) 보라색');
      const stage=element('select'),note=element('textarea'),inside=element('textarea');
      const types=['샘플','재샘','발주 예정','스와치 확인','내부 메모','확인 필요'];
      for(const label of types)stage.add(new Option(label,label));
      const oldStage=part.resample?'재샘':part.amounts.length&&['발주 예정','수량 확인'].includes(part.kind)?'발주 예정':part.kind||'샘플';
      stage.value=oldStage;
      name.maxLength=180;factory.maxLength=100;note.rows=3;inside.rows=2;
      note.value=part.note||'';inside.value=part.privateNote||'';
      const autoFactory=suggestMemoFactory(factory,[note,inside]);
      const colorField=field('샘플 컬러',color);
      const explain=element('small','수량을 바꾸려면 저장한 뒤 수량 확인을 눌러주세요.');
      function refreshFields(){colorField.hidden=!['샘플','재샘'].includes(stage.value);explain.hidden=stage.value!=='발주 예정';}
      stage.addEventListener('change',refreshFields);refreshFields();
      body.append(field('제품명',name),field('진행 구분',stage),explain,field('공장 (선택)',factory),colorField,field('수정사항',note),field('내부 메모',inside));
      if(part.candidate)body.append(element('small','연결할 때 공장인지 확인할 내용 · '+part.candidate));
      values=()=>{
        if(!clean(name.value))throw Error('제품명을 입력해 주세요.');
        autoFactory?.();
        const kind=stage.value,order=kind==='발주 예정',keep=order&&oldStage===kind&&clean(name.value)===part.name&&factoryText(factory.value)===part.factory;
        if(!order&&oldStage==='발주 예정'&&part.quantities.length&&!window.confirm('발주 예정 수량을 비울까요? 원문은 유지됩니다.'))return null;
        return {kind,name:clean(name.value),factory:factoryText(factory.value),factoryIssue:false,candidate:factoryText(factory.value)?'':part.candidate,
          resample:kind==='재샘',note:clean(note.value),privateNote:clean(inside.value),color:colorField.hidden?'':clean(color.value),
          amounts:keep?part.amounts:order?['발주']:[],quantities:keep?part.quantities:[],checked:!!(keep&&part.checked)};
      };
    }
    protectMemo([review?'review':'edit',page.id,part.id],String(part.rev||0),body,error);
    const save=action(review?'수량 확인 완료':'수정 저장',async()=>{
      if(busy||seq!==token||!padCurrent(page.uid,page.date))return;
      error.textContent='';
      try{
        const patch=values();if(!patch)return;
        busy=true;save.disabled=true;
        const saved=await padWrite(page.uid,page.id,prev=>{
          const old=prev?.parts.find(p=>p.id===part.id);
          if(!sameVersion(old,part))throw Error('다른 창에서 수정했어요. 날짜를 다시 선택해 주세요.');
          Object.assign(old,patch,{rev:(part.rev||0)+1});return prev;
        });
        if(seq!==token||!padCurrent(page.uid,page.date))return;
        records=records.map(r=>r.id===saved.id?saved:r);scratch?.clear();dismiss();renderPages();
        noteStatus(review?'수량을 확인했어요. 이제 작업지시서를 선택해 주세요.':'수정했어요. 처음 쓴 메모는 그대로 남아 있어요.');
      }catch(e){if(seq===token)error.textContent=e.message;}
      finally{if(seq===token){busy=false;save.disabled=false;}}
    },'am-primary');
    foot.append(save);
  }
  function renderPages(){
    showRecordScope(records[0]);pages.replaceChildren();
    const docs=Object.entries(allWorkOrders||{}).filter(([code,d])=>d&&permittedCode(code));
    const linked=new Set(),parts=records.flatMap(r=>r.parts),names=new Map(),byJournal=new Map(),candidates=new Map();
    for(const [code,d] of docs){
      if(d.meetingId)byJournal.set(d.meetingId,code);
      const k=norm(d.pumMyeong);if(k)candidates.set(k,candidates.has(k)?null:code);
    }
    const linkCode=part=>part.link?.code||byJournal.get(part.link?.journal)||'';
    for(const p of parts){
      names.set(norm(p.name),(names.get(norm(p.name))||0)+1);
      if(p.link)linked.add(linkCode(p));
    }
    const shared=docs.filter(([code,d])=>!linked.has(code)&&Array.isArray(d.meetingDays)&&d.meetingDays.includes(padDate));
    const pending=parts.filter(p=>!p.link&&!p.resample&&!p.checked&&['발주 예정','수량 확인'].includes(p.kind)).length;
    if(parts.length||shared.length)pages.append(element('h3','회의 제품 '+(parts.length+shared.length)+'개'+(pending?'  ·  수량 확인 필요 '+pending+'개':'')));
    if(parts.some(p=>!p.link)){
      const next=[];
      if(pending)next.push('발주할 제품은 먼저 ‘수량 확인’을 눌러주세요.');
      next.push('제품마다 ‘작업지시서 선택’을 눌러 메모를 옮겨주세요.');
      pages.append(element('p',next.join('\n'),'an-next'));
    }
    function card(wrap,page,part){
      const row=element('div',undefined,'an-line'),desc=element('div',undefined,'an-copy'),controls=element('div',undefined,'an-controls');
      const code=linkCode(part),record=code&&permittedCode(code)&&allWorkOrders[code];
      const guess=!part.link&&candidates.get(norm(part.name)),candidate=guess&&allWorkOrders[guess];
      const thumb=element('div','사진 없음','an-thumb'),data=(record||candidate)?.thumb;
      if(typeof data==='string'&&/^data:image\/(?:png|jpe?g|webp|avif);base64,/i.test(data)){
        const img=element('img');img.alt=record?'작업지시서 사진':'연결 후보 사진';img.loading='lazy';img.src=data;thumb.replaceChildren(img);
      }
      const kind=part.kind||(part.resample?'재샘':part.quantities.length?'발주 예정':part.amounts.length?'수량 확인':'샘플');
      const chip=element('span',kind,'an-chip');chip.dataset.kind=kind;
      desc.append(chip,element('strong',record?.pumMyeong||part.name||'제품명 확인'));
      if(record?.pumMyeong&&record.pumMyeong!==part.name)desc.append(element('small','회의명 · '+part.name));
      const factory=record?.factory||part.factory||'공장 미정';
      desc.append(element('small',[factory,part.color,part.candidate?'공장 또는 메모 확인 · '+part.candidate:''].filter(Boolean).join('  ·  ')));
      if(part.factoryIssue&&!part.link)desc.append(element('small','공장이 분명하지 않아요. 내용 수정에서 확인해 주세요.','an-warn'));
      if(candidate)desc.append(element('small','같은 이름의 작업지시서 · '+guess+'  ·  '+(candidate.factory||'공장 미정')));
      if(!part.link&&names.get(norm(part.name))>1)desc.append(element('small','같은 이름이 있습니다. 중복 여부를 확인하세요.','an-warn'));
      if(part.link&&page)desc.append(element('small','회의 당시 기록'));
      if(part.note)desc.append(element('small',part.note));
      if(part.privateNote)desc.append(element('small',part.privateNote));
      const qty=part.quantities||[],total=qty.reduce((v,q)=>v+q.qty[0]+q.qty[1],0);
      if(total&&!part.resample)desc.append(element('small',qty.map(q=>q.color+'  1번 '+q.qty[0]+'장 · 2번 '+q.qty[1]+'장').join('\n')+'\n합계 '+total+'장'));
      else if(part.amounts?.length)desc.append(element('small',part.amounts.join(' · '),'an-warn'));
      if(part.link){
        desc.append(element('span',(code?'작업지시서에 저장됨 · '+code:'공유 전 · 품번 미정'),'an-done'));
        if(record)controls.append(action('작업지시서 열기',async()=>{if(permittedCode(code))await openWorkOrderByCode_(code);},'an-link'));
        else if(!code&&page)controls.append(action('초안 열기',async()=>{
          if(!padCurrent(page.uid,page.date))return;
          const id=part.link.draft||part.link.journal;
          try{
            const saved=await AiselUnnumberedStorage.get(id);
            if(!padCurrent(page.uid,page.date))return;
            if(!saved||saved.uid!==page.uid||saved.code)throw Error();
            await restoreUnnumbered_(id,page.uid);
          }catch{noteStatus('초안을 열 수 없어요. 품번이 생겼다면 목록에서 해당 제품을 찾아주세요.',true);}
        },'an-link'));
      }else{
        const need=!part.resample&&['발주 예정','수량 확인'].includes(kind);
        controls.append(action('내용 수정',()=>editPart(page,part,false)));
        if(need)controls.append(action(part.checked?'수량 확인 완료':'수량 확인',()=>editPart(page,part,true),part.checked?'an-checked':'an-review'));
        const b=action('작업지시서 선택',()=>{
          if(!padCurrent(page.uid,page.date))return;
          if(need&&!part.checked){editPart(page,part,true);return;}
          if(kind==='확인 필요'){editPart(page,part,false);return;}
          picker({...part,uid:page.uid,date:page.date,pageId:page.id,author:page.author});
        },'an-link');
        b.setAttribute('aria-label',part.name+' 작업지시서 선택');
        if(need&&!part.checked||kind==='확인 필요')b.disabled=true;
        controls.append(b);
      }
      row.append(thumb,desc,controls);wrap.append(row);
    }
    for(const page of records){
      const wrap=element('section'),details=element('details'),left=page.parts.filter(p=>!p.link).length;
      details.append(element('summary',pageTime(page.time)+'  ·  '+page.author+'  ·  '+(left?'작업지시서 선택 전 '+left+'개':'모두 연결됨')+'  ·  처음 쓴 메모 보기'),element('pre',page.raw));
      const copy=action('메모 복사',async()=>{
        try{await navigator.clipboard.writeText(page.raw);copy.textContent='복사됨';}
        catch{copy.textContent='위 메모를 선택해서 복사해 주세요.';}
      });
      details.append(copy,element('small','처음 쓴 메모는 여기서만 볼 수 있어요. 다른 기기에서는 작업지시서에 저장한 내용을 확인해 주세요.'));wrap.append(details);
      for(const part of page.parts)card(wrap,page,part);
      pages.append(wrap);
    }
    for(const [code,d] of shared)card(pages,null,{name:d.pumMyeong,kind:'작업지시서',link:{code}});
  }
  async function savePage(){
    const uid=padUid,date=padDate,raw=padField.value;
    if(!padCurrent(uid,date)||writing)return;
    if(!clean(raw)){noteStatus('회의 내용을 적어주세요.',true);padField.focus();return;}
    if(records.some(page=>page.raw===raw)){noteStatus('이미 저장한 메모예요. 아래에서 제품을 확인해 주세요.',true);return;}
    if(raw.length>40000){noteStatus('메모가 깁니다. 4만 자 이내로 나눠 저장하세요.',true);return;}
    const header=raw.match(/^\s*(?:에이슬\s*)?(?:미팅|디자인\s*회의)\s*(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*$/m);
    if(header&&(Number(header[1])!==Number(date.slice(5,7))||Number(header[2])!==Number(date.slice(8)))&&
      !window.confirm('메모에 적힌 날짜와 달력이 다릅니다. '+date+'에 저장할까요?'))return;
    storeDraft();
    let parts;
    try{parts=padParse(raw);}
    catch{noteStatus('제품을 나누지 못했습니다. 원문을 유지했어요. 내용을 확인하고 다시 저장해 주세요.',true);return;}
    if(!parts.length||parts.length>120){noteStatus('제품을 1~120개씩 나눠서 저장해 주세요.',true);padField.focus();return;}
    const page={uid,date,id:crypto.randomUUID(),time:Date.now(),author:padAccount(),raw,parts};
    writing=true;savePad.disabled=calendarButton.disabled=addProduct.disabled=true;padField.readOnly=true;savePad.textContent='저장 중…';
    const seq=++version;
    try{
      const saved=await padWrite(uid,page.id,old=>{if(old)throw Error('저장 내역을 다시 확인해 주세요.');return page;},date,raw);
      logDesign(uid,'memo','회의 메모 · 제품 '+parts.length+'개','',page.id);
      if(seq!==version||!padCurrent(uid,date))return;
      padField.value='';storeDraft();
      records=[saved,...records];days=[...new Set([date,...days])];updateCalendar();renderPages();showEntry(false);pages.scrollTop=0;
      noteStatus('제품 '+parts.length+'개로 나눴어요. 빠진 제품이 있는지 확인해 주세요.');
    }catch(e){if(seq===version)noteStatus(e.message||'원문 저장 실패 · 내용을 복사해 주세요.',true);}
    finally{
      if(seq===version){writing=false;savePad.disabled=calendarButton.disabled=addProduct.disabled=padField.readOnly=false;savePad.textContent='메모 저장';}
    }
  }
  async function finishPadLink(src,journal,code,name){
    const saved=await padMark(src,{journal:journal.id,code:code||'',draft:code?'':formDraft_?.id||journal.id,name});
    if(!padCurrent(src.uid,src.date))return;
    records=records.map(page=>page.id===saved.id?saved:page);renderPages();
    const pending=records.reduce((n,page)=>n+page.parts.filter(p=>!p.link).length,0);
    noteStatus((code?'작업지시서에 저장했어요.':'초안을 저장했어요. 품번을 정하면 팀에서도 볼 수 있어요.')+(pending?'  ·  남은 제품 '+pending+'개':''));
  }

  function familyFor(code,row){
    const part=code.split('-')[2]||CATS[row.cat]?.code||'';
    if(/^(PT|CP|DN)$/.test(part))return '팬츠';
    if(/^(SK|WSK)$/.test(part))return '스커트';
    if(/^(BL|SH|HT|LT|KT|KN|CD|JK|CT|VT|OPS|SL)$/.test(part))return '상의';
    return '기타';
  }
  function clearProduct(){
    ++productStamp;selectedCode='';prior.hidden=true;prior.replaceChildren();daily.hidden=false;
    productLabel.textContent='제품 선택';amGallery.setAttribute('aria-label','제품 선택');
  }
  async function showProduct(code,row){
    const day=padDate,uid=padUid;
    if(writing||!padCurrent(uid,day)||!permittedCode(code)||!storeDraft())return;
    const stamp=++productStamp;
    const current=()=>stamp===productStamp&&padCurrent(uid,day)&&!pad.hidden&&permittedCode(code)&&isViewVisible_('galleryView');
    selectedCode=code;productLabel.textContent=row.pumMyeong||code;
    amGallery.setAttribute('aria-label','제품 선택 · '+productLabel.textContent);
    const head=element('div',undefined,'an-line'),info=element('div');
    info.append(element('strong',row.pumMyeong||code),element('small',[code,row.factory].filter(Boolean).join(' · ')));
    const logBox=element('div','메모를 불러오는 중…');logBox.setAttribute('aria-live','polite');
    const write=action('메모 작성',()=>{if(current())void enterProduct(code,null,uid,day);},'an-main');
    head.append(info,write,action('닫기',()=>{clearProduct();amGallery.focus();},'an-close'));
    prior.replaceChildren(head,logBox);daily.hidden=true;prior.hidden=false;
    try{
      // Only fetch the selected, permitted product. Never infer a link from its name.
      const ref=woRoot.child(code);
      const journal=(await ref.child('meetingJournal').once('value')).val();
      if(!current())return;
      if(historyOf(journal).length){
        logBox.replaceChildren();historyBlock(logBox,journal,day);
        logBox.firstElementChild.open=true;
      }else{
        const legacy=(await ref.child('meetingNotes').once('value')).val();
        if(!current())return;
        logBox.replaceChildren(element('p',typeof legacy==='string'&&legacy.trim()?legacy:'이 제품에 저장한 메모가 없어요.'));
      }
    }catch{
      if(current())logBox.replaceChildren(element('p','메모를 불러오지 못했어요.'),action('다시 시도',()=>{if(current())void showProduct(code,row);}));
    }
  }
  function placeProducts(){
    if(memo.dataset.mode!=='products'||!memo.open)return;
    const r=amGallery.getBoundingClientRect(),v=window.visualViewport;
    const w=v?.width||innerWidth,h=v?.height||innerHeight,y=v?.offsetTop||0;
    const left=Math.max(10,Math.min(r.right-Math.min(390,w-20),w-400));
    const top=r.bottom-y+245<=h?r.bottom+5:y+10;
    memo.style.setProperty('--at-x',left+'px');memo.style.setProperty('--at-y',top+'px');
    memo.style.setProperty('--at-h',Math.max(130,Math.min(522,h+y-top-10))+'px');
  }
  window.addEventListener('resize',placeProducts);
  window.visualViewport?.addEventListener('resize',placeProducts);
  memo.addEventListener('click',e=>{
    if(e.target!==memo||memo.dataset.mode!=='products')return;
    const r=memo.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();
  });
  async function enterProduct(code,source,uid,day){
    if(uid!==liveUid()||!permittedCode(code)||!isViewVisible_('galleryView'))return;
    const id=token;
    await openWorkOrderByCode_(code);
    if(id!==token||uid!==liveUid()||!permittedCode(code)||currentCode!==code)return;
    if(adapter.ready()&&editorContentBaseline_)editor(source,null,day);
    else{
      const ready=e=>{
        if(e.detail?.code!==code)return;
        window.removeEventListener('aisel-workorder-loaded',ready);
        queueMicrotask(()=>{if(id===token&&uid===liveUid()&&currentCode===code&&permittedCode(code)&&canEdit())editor(source,null,day);});
      };
      window.addEventListener('aisel-workorder-loaded',ready);
      setTimeout(()=>window.removeEventListener('aisel-workorder-loaded',ready),15000);
    }
  }
  function picker(source=null){
    if(!allowed()||!isViewVisible_('galleryView'))return;
    if(!source&&(writing||pad.hidden||!padCurrent(padUid,padDate)||!storeDraft()))return;
    const day=padDate;
    const onDay=row=>Array.isArray(row.meetingDays)&&row.meetingDays.includes(day);
    const {body,seq,foot}=shell(source?'작업지시서 선택':'제품 선택',source?'pick':'products');
    if(!source){closeMyEntries();amGallery.setAttribute('aria-expanded','true');placeProducts();}
    if(source)body.append(element('div',[source.resample?'재샘':'',source.name,source.factory,source.date].filter(Boolean).join('  ·  ')+'\n기존 제품은 아래 목록에서 고르세요. 처음 만드는 제품은 ‘＋ 신규 제품’을 눌러주세요.','am-link'));
    const search=input('search',source?.name||'','제품명 · 이전 이름 · 공장 · 품번');
    search.setAttribute('aria-label','회의 제품 검색');
    const list=element('div',undefined,'am-list'),title=element('h3','예정 · 최근 작업지시서');
    body.append(search,title,list);
    const fresh=action('＋ 신규 제품',()=>{
      if(seq!==token||!allowed()||liveUid()!==sessionId||!isViewVisible_('galleryView'))return;
      dismiss();byId('galleryNewWorkorder').click();
      if(isViewVisible_('editorView')&&formDraft_&&codePending_)editor(source,null,day);
    },'am-primary');
    foot.append(fresh);
    let max=12,drafts=[];const visibleNames=new Map();
    const uid=liveUid();
    if(uid)AiselUnnumberedStorage.list(uid).then(items=>{
      if(seq===token&&allowed()&&liveUid()===uid){drafts=items.filter(r=>!r.code);draw();}
    }).catch(()=>{});
    function draw(){
      if(seq!==token||!allowed()||liveUid()!==sessionId)return;
      list.replaceChildren();
      const q=norm(search.value);
      const choices=Object.entries(allWorkOrders).filter(([code,s])=>permittedCode(code)&&s&&
        (source||!category.value||category.value===familyFor(code,s))&&
        (!q||[s.pumMyeong,s.nameAliases,s.factory,code,s.designer].some(v=>norm(v).includes(q))))
        .sort((a,b)=>(source?0:Number(onDay(b[1]))-Number(onDay(a[1])))||Number(!!b[1].designMeetingPlanned)-Number(!!a[1].designMeetingPlanned)||(Number(b[1].updatedAt)||0)-(Number(a[1].updatedAt)||0));
      const local=!source&&category.value?[]:drafts.filter(row=>!q||[row.name,row.aliases,row.factory].some(v=>norm(v).includes(q)));
      for(const row of local.slice(0,max)){
        const b=action('',async()=>{
          if(seq!==token||uid!==liveUid()||!allowed()||!isViewVisible_('galleryView'))return;
          dismiss();
          await restoreUnnumbered_(row.id,uid);
          if(uid===liveUid()&&formDraft_?.id===row.id&&!currentCode&&canEdit())editor(source,null,day);
        });
        b.append(element('strong',row.name),element('small',[row.factory||'공장 미정','품번 미정 · 초안'].join('  ·  ')));
        list.append(b);
      }
      title.textContent=q?'검색 결과 '+(choices.length+local.length)+'건':source?'예정 · 최근 작업지시서':'선택한 날짜 · 예정 · 최근순';
      if(!choices.length&&!local.length)list.append(element('p','검색 결과가 없어요. 이름이 바뀌었다면 이전 이름이나 품번으로 검색해 보세요.'));
      for(const [code,s] of choices.slice(0,max)){
        const b=action('',async()=>{
          if(seq!==token||!permittedCode(code)||sessionId!==liveUid()||!isViewVisible_('galleryView'))return;
          const uid=sessionId;dismiss();
          if(source)await enterProduct(code,source,uid,source.date);
          else await showProduct(code,s);
        });
        b.append(element('strong',(!source&&onDay(s)?'이날 메모  ·  ':s.designMeetingPlanned?'예정  ·  ':'')+(s.pumMyeong||code)),
          element('small',[s.factory||'공장 미정',s.currentAssigneeName||s.designer,code].filter(Boolean).join('  ·  ')));
        // The owner's meeting picker needs only the name for each displayed row.
        if(source&&window.AiselAccess.isOwner&&!s.currentAssigneeName){
          if(!visibleNames.has(code))visibleNames.set(code,workorderDatabase_.ref('aiselAccess/v1/assignments').child(code).child('assigneeName').once('value').then(snap=>snap.val()).catch(()=>null));
          const label=b.lastElementChild;
          visibleNames.get(code).then(name=>{
            if(name&&seq===token&&uid===liveUid()&&label.isConnected&&window.AiselAccess.isOwner&&permittedCode(code))
              label.textContent=[s.factory||'공장 미정',name,code].join('  ·  ');
          });
        }
        list.append(b);
      }
      if(choices.length>max||local.length>max)list.append(action('더 보기',()=>{max+=20;draw();}));
    }
    search.addEventListener('input',()=>{max=12;draw();});draw();
  }

  function quantityFields(body,source,review=false){
    const order=input('checkbox'),box=element('div',undefined,'am-qty');
    const preset=element('select'),list=element('div',undefined,'am-group'),total=element('strong','합계 0장');
    for(const [key,opt] of Object.entries(ORDER_SIZE_PRESETS_)){
      if(opt.sizes&&(!review||key==="numbered"))preset.add(new Option(opt.label,key));
    }
    const sizes=()=>ORDER_SIZE_PRESETS_[preset.value].sizes;
    const rows=[];
    const sum=()=>{total.textContent='합계 '+rows.reduce((t,row)=>t+row.cells.reduce((n,f)=>n+(Number(f.value)||0),0),0).toLocaleString('ko-KR')+'장';};
    function render(row){
      row.grid.replaceChildren();
      row.cells=sizes().map(size=>{
        const n=input('number',row.values[size],'0');
        n.inputMode='numeric';n.min=0;n.max=99999;n.step=1;
        n.addEventListener('input',()=>{row.values[size]=n.value;sum();});
        row.grid.append(field(size,n));return n;
      });
    }
    function add(color=''){
      const group=element('div',undefined,'am-group'),line=element('div',undefined,'am-color');
      const f=input('text',color,'컬러');f.setAttribute('aria-label','컬러');f.maxLength=60;
      const row={color:f,grid:element('div',undefined,'am-sizes'),values:{}};
      f.addEventListener('input',()=>{row.values={};render(row);sum();});
      const remove=action('삭제',()=>{
        if(rows.length<2){f.value='';row.values={};render(row);}
        else{rows.splice(rows.indexOf(row),1);group.remove();}
        changed=true;sum();
      });
      remove.style.flex='none';line.append(f,remove);group.append(line,row.grid);list.append(group);rows.push(row);render(row);
    }
    preset.addEventListener('change',()=>{rows.forEach(row=>{row.values={};render(row);});sum();});
    const current=review?[]:orderColors_();
    (current.length?current:['']).forEach(add);
    box.append(field('사이즈',preset),list,action('＋ 컬러',()=>{add();rows.at(-1).color.focus();}),total,
      element('small','여기서는 수량만 확인해요. 실제 발주는 작업지시서에서 ‘발주 확정’을 눌러야 해요.'));
    order.addEventListener('change',()=>{box.hidden=!order.checked;});box.hidden=true;
    if(review){body.append(box);order.checked=true;box.hidden=false;}else body.append(field('발주 수량 입력',order,'am-tick'),box);
    box.memoSnapshot=()=>({enabled:order.checked,preset:preset.value,rows:rows.map(row=>({color:row.color.value,values:row.cells.map(n=>n.value)}))});
    box.memoRestore=data=>{
      if(!data||![...preset.options].some(o=>o.value===data.preset)||!Array.isArray(data.rows))return;
      preset.value=data.preset;order.checked=!!data.enabled;box.hidden=!order.checked;
      list.replaceChildren();rows.length=0;
      for(const saved of data.rows){
        add(saved.color);const row=rows.at(-1);
        row.values=Object.fromEntries(sizes().map((label,i)=>[label,saved.values[i]||'']));render(row);
      }
      sum();
    };
    if(source?.amounts.length){
      const proposed=source.quantities.map(q=>({...q,color:window.colorName_?window.colorName_(q.color):q.color}));
      if(!source.resample&&proposed.length&&new Set(proposed.map(q=>norm(q.color))).size===proposed.length&&(!current.length||matching({lines:proposed},current))){
        if(!current.length){list.replaceChildren();rows.length=0;for(const line of proposed)add(line.color);}
        for(const row of rows){
          const q=proposed.find(line=>line.color===row.color.value);
          if(!q)continue;
          row.values={'1번':String(q.qty[0]),'2번':String(q.qty[1])};render(row);
        }
        order.checked=true;box.hidden=false;sum();
        box.prepend(element('small','메모와 비교해 컬러와 사이즈별 수량이 맞는지 확인해 주세요.'));
      }else if(review)body.append(element('small','컬러와 두 사이즈 수량을 모두 입력하세요. 발주하지 않는 사이즈는 0으로 적으세요.'));
      else body.append(element('small',source.resample?'재샘은 발주 수량을 자동으로 넣지 않습니다.':'수량 표기나 컬러를 확인해 주세요. 발주할 때만 위 수량 칸에 직접 입력하세요.'));
    }
    return ()=>{
      if(!order.checked)return {total:0,transfer:false};
      const seen=new Set(),lines=[];let count=0;
      for(const row of rows){
        const color=window.colorName_?window.colorName_(row.color.value):clean(row.color.value);
        if(!color)throw Error('발주할 컬러를 입력해 주세요.');
        if(/[,，/]/.test(color))throw Error('컬러는 한 줄에 하나씩 입력해 주세요.');
        if(seen.has(norm(color)))throw Error('같은 컬러는 한 줄에 적어주세요.');
        seen.add(norm(color));
        const qty=row.cells.map(n=>{
          if(!n.value)throw Error('각 사이즈 수량을 입력하세요. 발주하지 않는 사이즈는 0으로 적으세요.');
          if(n.validity.badInput||!n.validity.valid)throw Error('수량은 0~99,999 사이의 정수로 입력해 주세요.');
          return orderQuantityValue_(n.value||'0');
        });
        count+=qty.reduce((a,b)=>a+b,0);lines.push({color,qty});
      }
      if(!count)throw Error('수량을 입력하거나 발주 수량 입력을 해제해 주세요.');
      const result={lines,sizes:sizes().slice(),preset:preset.value,total:count,transfer:true};
      if(review)return result;
      if(initialOrderLocked_()||window.AiselProductionFlow?.reorderFor(currentCode))throw Error('이미 발주가 진행된 제품입니다. 발주 수량 입력을 해제해 주세요.');
      if(orderColors_().length&&!matching(result,orderColors_()))throw Error('작업지시서와 컬러를 맞춰주세요. 발주하지 않는 컬러는 수량을 0으로 두세요.');
      return result;
    };
  }
  function historyBlock(body,log,day=''){
    const items=historyOf(log);if(!items.length)return;
    if(day)items.sort((a,b)=>Number(b.date===day)-Number(a.date===day));
    const details=element('details');
    details.append(element('summary','이전 메모 '+items.length+'건'+(log.firstName?' · 처음 이름 '+log.firstName:'')));
    for(const item of items){
      const article=element('article');
      article.append(element('strong',item.name),element('small',[item.date,item.author,item.factory].filter(Boolean).join('  ·  ')));
      if(item.meetingKind||item.resample)article.append(element('strong',item.meetingKind||'재샘'));
      if(item.note)article.append(element('p',item.note));
      if(item.privateNote)article.append(element('small',item.privateNote));
      if(item.padSource?.raw){
        const raw=element('details');raw.append(element('summary','제품 메모 원문'),element('p',item.padSource.raw));article.append(raw);
      }
      if(item.total){
        for(const line of item.lines)article.append(element('p',line.color+'   '+item.sizes.map((s,i)=>s+' '+line.qty[i]+'장').join('  ·  ')));
        article.append(element('strong','합계 '+item.total+'장 예정'));
      }
      details.append(article);
    }
    body.append(details);
  }
  function canEdit(){
    if(!allowed()||!isViewVisible_('editorView')||!adapter.ready())return false;
    if(!currentCode)return !!(formDraft_&&formDraft_.uid===liveUid()&&codePending_);
    return !!(woRef&&editorContentBaseline_&&(window.AiselAccess.isOwner||permittedCode(currentCode)));
  }
  function editor(source=null,fitting=null,day=today()){
    if(!canEdit()){window.alert('작업지시서를 불러온 뒤 다시 눌러주세요.');return;}
    if(source&&source.uid!==liveUid())return;
    const {body,foot,error,seq}=shell(source?'작업지시서에 메모 저장':'회의 메모','edit');
    const code=currentCode||'',draftId=formDraft_?.id||'',log=meetingJournal_;
    const original=clean(pumInput.value),factoryField=byId('factory'),notes=byId('meetingNotes');
    const originalFactory=clean(factoryField.value),originalNotes=notes.value;
    const author=source?.author||clean(byId('designer').value)||clean(window.AiselAccess.defaultDesigner?.())||clean(window.AiselAccess.session.displayName);
    const meta=element('div',undefined,'am-duo am-meta'),date=input('date',day);
    meta.append(field('회의일',date),field('담당자',element('span',author||'미정','am-link')));
    const name=input('text',source?.name||original,'회의에서 부른 이름'),factory=input('text',factoryText(originalFactory)||factoryText(source?.factory),'나중에 입력');
    if(source){
      date.value=source.date;date.readOnly=true;
      body.append(element('div',(code?'선택한 제품  ·  '+(original||code)+'  ·  '+(originalFactory||'공장 미정'):'품번 미정 · 초안')+'\n'+source.raw,'am-link'));
    }
    name.maxLength=180;factory.maxLength=100;
    const pair=element('div',undefined,'am-duo');pair.append(field('제품명',name),field('공장 (선택)',factory));
    const link=element('small');
    function explain(){
      link.textContent=code?code+'  ·  담당자와 회의일이 품번별로 남아요.'+(original&&clean(name.value)!==original?'  ·  기존 제품명 ‘'+original+'’ 유지 · 두 이름으로 검색 가능':''):'아직은 나만 볼 수 있어요. 품번에서 카테고리를 선택하면 팀에서도 볼 수 있어요.';
    }
    name.addEventListener('input',explain);explain();
    const note=element('textarea');note.rows=3;note.placeholder='예) 배 쪽에 남는 분량 줄이기';note.maxLength=4000;
    if(fitting){
      date.value=fitting.date;
      note.value=fitting.fit.slice(0,4000);
      const context=element('details'),summary=element('summary','피팅노트 원문 보기');
      context.append(summary,element('p',fitting.raw));body.append(context)
    }
    body.append(meta,pair,link,field('수정사항',note),element('small','수정사항은 날짜와 함께 작업지시서에 추가되며 공장용 인쇄물에 표시될 수 있습니다.'));
    const autoFactory=(source||fitting)?null:suggestMemoFactory(factory,[note]);
    let unresolved='';
    if(source){
      note.value=[source.note,source.color?'샘플 컬러 · '+source.color:''].filter(Boolean).join('\n');
      if(source.factory&&factoryText(originalFactory)&&norm(source.factory)!==norm(originalFactory))pair.after(element('small','메모에 적힌 공장 · '+source.factory+'   기존 공장 유지 · '+originalFactory));
      if(source.candidate&&norm(source.candidate)!==norm(originalFactory)){
        unresolved=source.candidate;
        const review=element('div',undefined,'am-group');
        const options=element('div',undefined,'am-duo');
        options.append(action('공장명으로 입력',()=>{factory.value=source.candidate;unresolved='';review.remove();changed=true;}),
          action('수정사항에 넣기',()=>{note.value=[source.candidate,note.value].filter(Boolean).join('\n');unresolved='';review.remove();changed=true;}));
        review.append(element('small','‘'+source.candidate+'’을 어디에 넣을까요?'),options);pair.after(review);
      }
      if(source.privateNote)body.append(element('small','내부 메모  ·  '+source.privateNote));
      if(source.resample)body.append(element('small','재샘으로 기록합니다. 진행 상태는 유지됩니다.'));
    }
    const quantities=source&&!source.checked||initialOrderLocked_()||window.AiselProductionFlow?.reorderFor(currentCode)?()=>({total:0,transfer:false}):quantityFields(body,source);
    protectMemo(['product',code||draftId,source?.pageId||'',source?.id||'',fitting?.date||''],
      JSON.stringify([log?.revision||'',original,originalFactory,source?.rev||0,orderColors_()]),body,error,id=>!!log?.entries?.[id]);
    historyBlock(body,log);
    const context=()=>seq===token&&sessionId===liveUid()&&(currentCode||'')===code&&(formDraft_?.id||'')===draftId&&canEdit();
    const saveLabel=source?(code?'작업지시서에 저장':'초안에 저장'):(code?'메모 저장':'초안 저장');
    async function commitMemo(){
      if(busy||seq!==token)return;
      error.textContent='';
      try{
        if(!context()||statusChanging_||nameSaveFlight_||initialCreationWrite_&&initialCreationRef_===woRef&&newOrderMode_)throw Error('작업지시서가 변경 중입니다. 저장이 끝난 후 다시 눌러주세요.');
        if(log?.revision!==meetingJournal_?.revision||original!==clean(pumInput.value)||originalFactory!==clean(factoryField.value)||originalNotes!==notes.value)throw Error('다른 곳에서 수정됐습니다. 작성한 내용을 복사하고 최신 작업지시서를 다시 열어주세요.');
        if(!date.value||!date.validity.valid)throw Error('회의일을 확인해 주세요.');
        if(!clean(name.value)){name.focus();throw Error('제품명을 입력해 주세요.');}
        if(unresolved)throw Error('‘'+unresolved+'’이 공장명인지 수정사항인지 확인해 주세요.');
        autoFactory?.();
        const qty=quantities(),id=crypto.randomUUID();
        if(source?.checked&&!qty.transfer&&!window.confirm('확인한 수량이 이 작업지시서에 들어가지 않습니다. 기존 발주와 컬러를 확인한 뒤 메모만 연결할까요?'))return;
        const item={id,at:Date.now(),date:date.value,name:clean(name.value),author,writerUid:sessionId,factory:factoryText(factory.value)||originalFactory,note:clean(note.value),...qty};
        if(source){
          item.padSource={page:source.pageId,part:source.id,raw:source.raw};
          item.resample=source.resample;item.privateNote=source.privateNote;
          item.meetingKind=source.resample?'재샘':qty.total?'발주 예정':source.amounts?.length?'수량 확인':source.kind||'샘플';
          if(source.raw.length>16000)throw Error('선택한 내용이 너무 깁니다. 원문에서 제품별로 나눠주세요.');
        }
        const previous=historyOf(log)[0];
        if(!code&&!log&&Object.entries(allWorkOrders).some(([key,record])=>permittedCode(key)&&norm(record?.pumMyeong)===norm(item.name))&&
          !window.confirm('같은 이름의 작업지시서가 있습니다. 별도 제품으로 새 초안을 저장할까요?'))return;
        if(!source&&previous&&['date','name','factory','author','note','total','preset'].every(k=>previous[k]===item[k])&&JSON.stringify(previous.lines||[])===JSON.stringify(item.lines||[]))throw Error('같은 메모가 이미 저장돼 있습니다.');
        if(originalFactory&&originalFactory!==item.factory&&!window.confirm('작업지시서 공장을 '+originalFactory+'에서 '+item.factory+'(으)로 변경할까요?'))return;
        const existing=code&&orderQuantityDrafts_.get(code);
        if(item.transfer&&existing&&Object.keys(existing.quantities).length&&!window.confirm('발주 전 입력한 수량을 회의 수량으로 바꿀까요?'))return;
        scratch?.write(id);
        busy=true;saveButton.disabled=true;saveButton.textContent='저장 중…';
        body.inert=true;
        const oldPhone=byId('factoryPhone').value,oldAuto=pumInput.dataset.auto,colors=orderColors_(),swatches=window.getProductColorSwatches_?.();
        try{
          if(qty.transfer&&!colors.length){
            window.setSelectedColors_(item.lines.map(row=>row.color),swatches);
            if(!matching(item,orderColors_()))throw Error('컬러를 한 줄에 하나씩 입력해 주세요.');
          }
          if(!code||!original){pumInput.value=item.name;pumInput.dataset.auto='0';}
          if(originalFactory!==item.factory){
            factoryField.value=item.factory;
            byId('factoryPhone').value=Object.hasOwn(contacts(),item.factory)?contacts()[item.factory]:'';
          }
          const instruction='['+item.date+'] '+item.note;
          if(item.note&&!(originalNotes===instruction||originalNotes.endsWith('\n'+instruction)))notes.value=[originalNotes.trimEnd(),instruction].filter(Boolean).join('\n');
          meetingJournal_={id:log?.id||draftId||crypto.randomUUID(),firstName:log?.firstName||item.name,revision:id,entries:{...log?.entries,[id]:item}};
          renderMobileHeader_();renderMeetingHistory_();refreshSampleBaseline_();
          clearTimeout(saveT);
          const ok=await adapter.save();
          if(!context()){if(seq===token)throw Error('작업지시서 연결이 바뀌었습니다. 저장 결과를 다시 확인해 주세요.');return;}
          const saved=code?lastSavedState_:formDraft_.saved;
          if(ok!==true||saved?.meetingJournal?.revision!==id)throw Error(formDraft_?.error||(code&&editorSaveState_().blockReason)||'메모 저장을 확인하지 못했습니다. 연결과 최신 작업지시서를 확인해 주세요.');
        }catch(e){
          if(context()&&(meetingJournal_?.revision===id||meetingJournal_===log)){
            const saved=code?lastSavedState_:formDraft_.saved;
            if(saved?.meetingJournal?.revision!==id){
              meetingJournal_=log;pumInput.value=original;pumInput.dataset.auto=oldAuto||'0';factoryField.value=originalFactory;
              byId('factoryPhone').value=oldPhone;notes.value=originalNotes;
              if(qty.transfer&&!colors.length)window.setSelectedColors_(colors,swatches);
              renderMobileHeader_();renderMeetingHistory_();refreshSampleBaseline_();summary();
            }
          }
          throw e;
        }
        if(!context())return;
        logDesign(sessionId,'link',item.name,code,id);
        if(code&&!item.transfer){if(existing?.memoRevision&&!existing.userEdited)orderQuantityDrafts_.delete(code);if(!byId('orderSizePanel').hidden)renderOrderQuantityEditor_();updateOrderQuantityTotal_();}
        if(item.transfer&&code&&!initialOrderLocked_()&&!window.AiselProductionFlow?.reorderFor(code)&&matching(item,orderColors_())){
          putQuantities(orderQuantityDraft_(),item);
          if(!byId('orderSizePanel').hidden)renderOrderQuantityEditor_();
          updateOrderQuantityTotal_();
        }
        if(source){
          try{await finishPadLink(source,meetingJournal_,code,code&&original||item.name);}
          catch(e){if(context())window.alert('제품에 메모가 저장됐습니다. 목록의 연결 상태를 확인해 주세요. '+e.message);}
          if(!context())return;
        }
        scratch?.clear();dismiss();summary();
        if(source&&code&&currentCode===code&&sessionId===liveUid()){
          await showGallery();
          if(isViewVisible_('galleryView'))pad.scrollIntoView({block:'start'});
        }
      }catch(e){error.textContent=e.message||'메모를 저장하지 못했습니다.';}
      finally{if(seq===token){body.inert=false;busy=false;saveButton.disabled=false;saveButton.textContent=saveLabel;}}
    }
    let inFlight=false;
    const saveButton=action(saveLabel,async()=>{
      if(inFlight||busy||!context())return;
      if(!source)return commitMemo();
      const run=async()=>{
        const saved=(await padRead(source.uid,source.date)).find(r=>r.id===source.pageId);
        const row=saved?.parts.find(p=>p.id===source.id);
        if(!sameVersion(row,source))throw Error('이미 연결했거나 변경된 메모입니다. 목록에서 날짜를 다시 선택해 주세요.');
        if(!context())return;
        if(historyOf(meetingJournal_).some(e=>e.padSource?.part===source.id)){
          await finishPadLink(source,meetingJournal_,code,original);
          if(context()){dismiss();summary();}return;
        }
        await commitMemo();
      };
      try{
        inFlight=true;saveButton.disabled=true;
        if(navigator.locks?.request)await navigator.locks.request('aisel-meeting-link-'+source.id,run);
        else await run();
      }catch(e){if(seq===token)error.textContent=e.message||'제품 연결을 확인해 주세요.';}
      finally{inFlight=false;if(seq===token)saveButton.disabled=false;}
    },'am-primary');
    foot.append(saveButton);
  }
  window.addEventListener('aisel-workorder-loaded',()=>queueMicrotask(summary));
  window.addEventListener('aisel-workorder-detached',()=>{
    if(memo.open)dismiss();
    amEditor.textContent='회의 메모';
  });

  function refresh(){
    updateHistoryAccess();
    const ok=allowed();toggle.hidden=!ok;
    if(selectedCode&&!permittedCode(selectedCode))clearProduct();
    padRefresh(ok&&typeof meetingJournal_!=='undefined');
    amGallery.hidden=amEditor.hidden=!ok||typeof meetingJournal_==='undefined';
    if(memo.open&&(!ok||sessionId!==liveUid()))dismiss();
    if(ok)summary();else amEditor.textContent='회의 메모';
    for(const b of entries)b.hidden=!ok;
    if(!ok){if(panel.open)panel.close();rows.replaceChildren();}
    else if(panel.open)list();
  }
  if(document.documentElement.dataset.appEdition==='staff'){
    window.AiselMeetingPad=Object.freeze({
      flush:()=>!padUid||padUid!==liveUid()||storeDraft(),
      select(on){
        if(on){
          if(!allowed()||!liveUid()||typeof meetingJournal_==='undefined')return false;
          if(padUid!==liveUid())padRefresh(true);
          if(!padUid||padUid!==liveUid())return false;
        }
        selectTab(on);
        return pad.hidden===!on;
      }
    });
    window.dispatchEvent(new Event('aisel-pad-ready'));
  }
  window.AiselAccess.subscribe(refresh);
  window.addEventListener('aisel-access-workorders-changed',refresh);
  toggle.addEventListener('click',async()=>{
    if(!allowed()||!adapter.ready()||toggle.disabled)return;
    const code=adapter.state().code,was=toggle.getAttribute('aria-pressed')==='true';
    toggle.setAttribute('aria-pressed',String(!was));toggle.disabled=true;
    try{
      if(await adapter.save()!==true)throw Error('회의 예정 표시를 저장하지 못했습니다.');
    }catch(e){
      if(adapter.state().code===code){toggle.setAttribute('aria-pressed',String(was));window.alert(e.message);}
    }finally{toggle.disabled=false;}
  });

  // Fitting notes stay on their own branch of the authorized product.
  // No writes to meetingNotes, production specifications, PDF fields or the index.
  (function fittingNotes(){
    const launch=button('도식화 · 피팅노트',()=>openFit(false)),bar=document.createElement('div');
    const css=document.createElement('style');
    css.textContent=[
      'body #fitTools{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0;align-items:stretch;width:100%;min-width:0;margin:0;padding:0}',
      'body #fitTools[hidden],body #fitTools:has(#amEditor[hidden]),body #fitOpen[hidden]{display:none!important}',
      'body #fitTools:has(#fitOpen[hidden]){display:block}',
      'body #fitTools #fitOpen{display:flex;align-items:center;justify-content:center;gap:7px;padding:7px 15px;min-height:40px;text-align:center;background:#f4f2ef;border:1px solid var(--workorder-editor-line,#dedede);border-left:none;border-bottom:0;color:#342921;font:500 14px/1.35 var(--aisel-font,system-ui,sans-serif);white-space:nowrap;cursor:pointer;border-radius:0}',
      'body #fitOpen:after{content:"›";font-weight:400}body #fitOpen:disabled{opacity:.6;cursor:wait}',
      'body #fitPanel{box-sizing:border-box;position:fixed;inset:0;max-width:100vw;max-height:100dvh;width:min(100vw,860px);height:min(96dvh,1040px);padding:0;margin:auto;border:0;border-radius:16px;overflow:hidden;background:#fff;color:#302821;overscroll-behavior:contain}',
      'body #fitPanel:not([open]){display:none!important}body #fitPanel[open]{display:block!important}body #fitPanel::backdrop{background:#211c1966}',
      'body #fitPanel iframe{display:block;width:100%;height:100%;border:none;margin:0;padding:0;background:white}',
      'body:has(#fitPanel[open]){overflow:hidden!important}',
      '@media(max-width:760px){body #fitPanel{width:100vw;height:100vh;height:100dvh;border-radius:0}body #fitTools #fitOpen{min-height:44px}}',
      '@media print{body #fitTools,body #fitPanel[open]{display:none!important}}'
    ].join('\n');
    document.head.append(css);
    launch.id='fitOpen';launch.hidden=true;launch.setAttribute('aria-haspopup','dialog');bar.id='fitTools';bar.className='noprint';
    amEditor.before(bar);bar.append(amEditor,launch);
    const panel=document.createElement('dialog');panel.id='fitPanel';panel.className='noprint';panel.setAttribute('aria-label','피팅노트');document.body.append(panel);
    let current=null,template=null;
    // Reuse the app's own light face in the isolated document without allowing it network access.
    let lightFace;
    function sendLightFace(c){
      if(!lightFace)lightFace=fetch(new URL('fonts/Pretendard-Light.subset.woff2',document.baseURI),{
        mode:'same-origin',cache:'force-cache',signal:AbortSignal.timeout(8000)
      }).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
      lightFace.then(data=>{
        if(!data){lightFace=null;return}
        if(matches(c))c.port.postMessage({type:'studio-font',data})
      }).catch(()=>{});
    }
    let historyCode=new URLSearchParams(window.AiselInitialLocation?.search||'').get('fitHistory');
    if(historyCode){
      if(window.AiselInitialLocation?.hash!=='#workorder='+encodeURIComponent(historyCode))historyCode=null;
      const cleanUrl=new URL(location.href);
      cleanUrl.searchParams.delete('fitHistory');
      history.replaceState(history.state,'',cleanUrl.href)
    }
    const jobs=new Map();
    const draftKey=c=>(c.family?'aisel.sketch.v1:':'aisel.fit.pending.v1:')+encodeURIComponent(c.uid)+':'+encodeURIComponent(c.code);
    // An unsent draft is local to this tab, account and workorder. Only Save may submit it.
    const typingKey=c=>draftKey(c)+':typing';
    function readTyping(c,notes){
      try{
        const item=JSON.parse(sessionStorage.getItem(typingKey(c))||'null');
        if(!item)return null;
        if(item.at>Date.now()-86400000&&typeof item.body==='string'&&!(item.id&&notes[item.id]))return item;
        sessionStorage.removeItem(typingKey(c));
      }catch{}
      return null;
    }
    function writeTyping(c,msg){
      if(!matches(c)||(!c.family&&!canEdit())||msg.code!==c.code)return false;
      try{
        if(msg.body===null){sessionStorage.removeItem(typingKey(c));return true}
        if(typeof msg.body!=='string'||msg.body.length>1048576)return false;
        sessionStorage.setItem(typingKey(c),JSON.stringify({body:msg.body,id:msg.forId,at:Date.now()}));return true
      }catch{return false}
    }
    window.addEventListener('online',()=>{if(current&&matches(current))current.port?.postMessage({type:'online'})});
    function recovery(c,notes){
      const key=draftKey(c);
      let pending=jobs.get(key)?.entry;
      try{pending=pending||JSON.parse(sessionStorage.getItem(key)||'null')}catch{}
      if(!pending)return null;
      if(!/^[a-f0-9-]{36}$/i.test(pending.id)||typeof pending.body!=='string'||notes[pending.id]||!(Date.now()-pending.at<86400000)){
        try{sessionStorage.removeItem(key)}catch{}return null
      }
      return pending
    }
    function stash(c,entry){
      try{sessionStorage.setItem(draftKey(c),JSON.stringify(entry));return true}catch{return false}
    }
    function forget(c,id){
      const key=draftKey(c);
      try{if(JSON.parse(sessionStorage.getItem(key)||'null')?.id===id)sessionStorage.removeItem(key)}catch{}
    }
    function bounded(p,ms){
      let timer;
      return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('pending')),ms)})]).finally(()=>clearTimeout(timer))
    }
    async function submit(c,msg){
      check(c);
      const key=draftKey(c);
      let job=jobs.get(key);
      if(job){
        if(msg.code!==c.code||msg.type!=='save'||msg.id!==job.entry.id||msg.body!==job.entry.body)throw Error('busy');
      }else{
        if(msg.type!=='save'){
          if(navigator.onLine===false)throw Error('offline');
          return bounded(mutate(c,msg),12000);
        }
        if(msg.code!==c.code||!/^[a-f0-9-]{36}$/i.test(msg.id)||typeof msg.body!=='string')throw Error('access');
        if(new Blob([msg.body]).size>maxBytes)throw Error('size');
        const entry={id:msg.id,body:msg.body,at:Date.now(),offline:navigator.onLine===false};
        if(c.busy)throw Error('busy');
        const backed=stash(c,entry);
        if(entry.offline)throw Error(backed?'offline':'storage');

        job={entry,task:mutate(c,msg)};
        jobs.set(key,job);
        job.task.then(value=>{
          logDrawing(c,msg,'fitting');
          forget(c,entry.id);
          try{if(JSON.parse(sessionStorage.getItem(typingKey(c))||'null')?.id===entry.id)sessionStorage.removeItem(typingKey(c))}catch{}
          if(job.late&&matches(c))c.port.postMessage({type:'confirmed',id:entry.id,value});
        },()=>{}).finally(()=>{if(jobs.get(key)===job)jobs.delete(key)});
      }
      try{return await bounded(job.task,2600)}
      catch(err){
        if(err.message==='pending'&&matches(c)&&jobs.get(key)===job){job.late=true;if(!stash(c,job.entry))throw Error('storage')}
        throw err
      }
    }
    function accessible(){
      return !!(allowed()&&liveUid()&&typeof currentCode==='string'&&currentCode&&woRef&&permittedCode(currentCode)&&!newOrderMode_&&isViewVisible_('editorView'));
    }
    function matches(c){
      if(!c||c!==current||c.uid!==liveUid())return false;
      if(c.family)return !!(padCurrent(c.uid,c.day)&&!pad.hidden&&isViewVisible_('galleryView'));
      return !!(accessible()&&c.ref===woRef&&c.code===currentCode);
    }
    function check(c){if(c.family||!matches(c)||!canEdit())throw Error('access')}
    function dispose(){
      const ctx=current;current=null;if(ctx){clearTimeout(ctx.watch);ctx.port?.close()}
      if(panel.open)panel.close();panel.replaceChildren();panel.setAttribute('aria-label','피팅노트');
      if(ctx?.family){drawing.inert=false}
      launch.disabled=false;launch.textContent='도식화 · 피팅노트'
    }
    function refreshFit(){
      if(current&&!matches(current))dispose();
      launch.hidden=!accessible()||(!current&&!canEdit());
      if(!current&&!launch.hidden&&historyCode&&historyCode===currentCode){
        historyCode=null;void openFit(true)
      }
    }
    function closeFit(){
      if(!current||!current.port)return dispose();
      current.port.postMessage({type:'close'})
    }
    panel.oncancel=e=>{e.preventDefault();closeFit()};
    window.addEventListener('aisel-workorder-detached',()=>{dispose();launch.hidden=true});
    window.addEventListener('aisel-workorder-loaded',()=>queueMicrotask(refreshFit));
    window.addEventListener('aisel-access-workorders-changed',refreshFit);
    window.addEventListener('aisel-assigned-index-change',refreshFit);
    window.addEventListener('aisel-order-index-ready',refreshFit);
    window.addEventListener('hashchange',()=>queueMicrotask(refreshFit));
    window.addEventListener('beforeunload',e=>{if(current?.dirty||current?.busy){e.preventDefault();e.returnValue=''}});
    window.AiselAccess.subscribe(refreshFit);
    new MutationObserver(refreshFit).observe(byId('editorView'),{attributes:true,attributeFilter:['style','hidden','class']});
    new MutationObserver(refreshFit).observe(amEditor,{attributes:true,attributeFilter:['hidden']});
    if(window.AiselMeetingMemo)window.AiselMeetingMemo.refresh=()=>{summary();refreshFit()};
    queueMicrotask(refreshFit);
    const field='fittingNotesV1',maxBytes=4*1024*1024;
    function noteRows(raw,uid){
      const notes={};
      for(const [id,v] of Object.entries(raw||{})){
        if(!/^[a-f0-9-]{36}$/i.test(id)||v?.v!==1||typeof v.body!=='string'||!Number.isFinite(v.at))continue;
        notes[id]={body:v.body,at:v.at,mine:v.uid===uid}
      }
      return notes
    }
    async function mutate(c,msg){
      check(c);
      if(c.busy||msg.code!==c.code||!/^[a-f0-9-]{36}$/i.test(msg.id))throw Error('access');
      const path=c.ref.child(field).child(msg.id),adding=msg.type==='save';
      if(adding){
        if(typeof msg.body!=='string'||new Blob([msg.body]).size>maxBytes)throw Error('size');
        const payload=JSON.parse(msg.body);
        if(typeof payload.raw!=='string'||!payload.raw.trim()||!payload.look||!Array.isArray(payload.docs))throw Error('data');
        if(payload.source&&!permittedCode(payload.source))throw Error('access')
      }else if(msg.type!=='undo')throw Error('access');
      c.busy=true;
      try{
        const record={v:1,uid:c.uid,at:firebase.database.ServerValue.TIMESTAMP,body:msg.body};
        const result=await path.transaction(previous=>{
          if(!matches(c)||!canEdit())return;
          if(adding)return previous===null?record:undefined;
          if(previous?.uid!==c.uid||previous?.v!==1||!Number.isFinite(previous.at)||Date.now()-previous.at>300000)return;
          return null
        },undefined,false);
        if(!result.committed&&!(adding&&result.snapshot?.val()?.uid===c.uid&&result.snapshot.val().body===msg.body))throw Error('changed');
        if(!matches(c))throw Error('access');
        const value=result.snapshot.val();
        if(!adding){if(value!==null)throw Error('changed');return true}
        if(!Number.isFinite(value?.at)||value.uid!==c.uid||value.body!==msg.body)throw Error('verify');
        return {at:value.at}
      }finally{c.busy=false}
    }
    function fitHeader(){
      const record=window.AiselEditorAdapter?.state?.().record;
      const owner=window.AiselAccess.isOwner;
      const staff=document.documentElement.dataset.appEdition==='staff';
      const body=document.querySelector('#woPantsPattern:not([hidden]) button[aria-pressed=true]')?.value||record?.pantsBodyPattern||'';
      return {pantsBodyPattern:body,editName:String(pumInput.value||'').trim(),requestOnly:!!(!owner&&record&&window.AiselNames?.final(record)),
        meeting:owner?'디자인 회의':staff?'회의 메모':window.AiselAccess.allowed?.('designmeeting')?'디자인 회의':''}
    }
    async function navigateFit(c,target){
      const meeting=fitHeader().meeting;
      if(target==='meeting'&&!meeting)return;
      c.busy=true;
      try{
        check(c);
        if(target==='meeting'&&meeting==='디자인 회의'&&document.documentElement.dataset.appEdition==='staff'){
          if(!window.AiselAccess.isOwner||!await window.AiselUnifiedAdapter.leave({isCurrent:()=>matches(c)})||!matches(c)||!window.AiselAccess.isOwner||c.dirty)return;
          dispose();location.assign(new URL('owner-workorders.html#design-meeting',document.baseURI).href);return
        }
        if(!matches(c)||c.dirty)return;
        dispose();
        if(target==='home')await window.AiselUnified.home();
        else await window.AiselUnified.show(meeting==='회의 메모'?'meetingNotes':'designmeeting')
      }catch{if(matches(c))window.alert('저장 상태를 확인한 뒤 다시 이동해 주세요.')}
      finally{c.busy=false}
    }
    async function renameFit(c,msg){
      check(c);
      const title=String(msg.name||'').trim(),edit=window.AiselEditorAdapter;
      if(msg.code!==c.code||c.busy||!title||title.length>180||!edit?.editFitName||fitHeader().editName!==msg.original)throw Error('changed');
      c.busy=true;
      try{
        const old=edit.state()?.record?.pumMyeong||'';
        await edit.editFitName('edit',title,expected=>matches(c)&&canEdit()&&(expected.pumMyeong||'')===old&&fitHeader().editName===msg.original);
        check(c);
        const record=edit.state().record,requested=record?.nameReview?.requestedName===title;
        if(!requested&&record?.pumMyeong!==title)throw Error('changed');
        return {name:record.pumMyeong||'',requested,requestOnly:fitHeader().requestOnly}
      }finally{c.busy=false}
    }
    // Category drawings are local to this browser and signed-in account. Never attach
    // a sketch to a guessed product or write it to that product's history.
    function sketchRecord(c,msg){
      return new Promise((resolve,reject)=>{
        const req=sketchDb();
        const fail=()=>reject(Error('storage'));
        req.onerror=req.onblocked=fail;
        req.onsuccess=()=>{
          const db=req.result;
          if(!matches(c)){db.close();reject(Error('access'));return}
          const tx=db.transaction('notes',msg?'readwrite':'readonly'),store=tx.objectStore('notes');
          const key=[c.uid,c.family];
          let result;
          tx.oncomplete=()=>{db.close();resolve(result)};
          tx.onabort=()=>{db.close();fail()};
          if(!msg){
            const get=store.index('family').getAll(key);
            get.onsuccess=()=>{result=noteRows(Object.fromEntries(get.result.map(row=>[row.id,row])),c.uid)};
            return;
          }
          const id=msg.id,read=store.get([...key,id]);
          read.onsuccess=()=>{
            if(!matches(c)){tx.abort();return}
            const old=read.result;
            if(msg.type==='undo'){
              if(!old||Date.now()-old.at>300000){tx.abort();return}
              store.delete([...key,id]);result=true;return;
            }
            if(old&&old.body!==msg.body){tx.abort();return}
            const row=old||{uid:c.uid,family:c.family,id,at:Date.now(),v:1,body:msg.body};
            if(!old)store.add(row);
            result={at:row.at};
          };
        };
      });
    }
    // A free sketch stays on this device. Only a finished file needs a work reference.
    function fileChoices(c){
      if(!c.family||!matches(c))return [];
      const products=Object.entries(allWorkOrders||{}).filter(([code,d])=>d&&permittedCode(code))
        .map(([code,d])=>({key:'p:'+code,label:clean(d.pumMyeong||d.name||code)+' · '+code,code,priority:(d.meetingDays||[]).includes?.(c.day)?0:1}))
        .sort((a,b)=>a.priority-b.priority||a.label.localeCompare(b.label,'ko'));
      const meetings=records.filter(r=>r.uid===c.uid&&r.date===c.day&&r.id&&r.parts?.length&&Number.isFinite(r.time))
        .map(r=>({key:'m:'+r.id,label:'회의 '+r.date+' '+pageTime(r.time)+' · 제품 '+r.parts.length+'개',code:''}));
      return [...meetings,...products];
    }
    async function confirmFileContext(c,msg){
      try{
        if(!matches(c)||msg.code!==c.code)throw Error();
        let linked;
        if(c.family){
          linked=fileChoices(c).find(v=>v.key===msg.key);
          if(!linked)throw Error();
          if(!linked.code){
            const saved=await padRead(c.uid,c.day);
            if(!saved.some(r=>r.uid===c.uid&&r.date===c.day&&'m:'+r.id===linked.key&&r.parts?.length))throw Error();
          }
        }else{
          check(c);
          linked={key:'p:'+c.code,label:c.code,code:c.code};
        }
        if(!matches(c)||linked.code&&!permittedCode(linked.code))throw Error();
        c.exportLink=linked;
        c.port.postMessage({n:msg.n,value:{key:linked.key,label:linked.label,code:linked.code}});
      }catch{if(matches(c))c.port.postMessage({n:msg.n,error:'context'})}
    }
    function exported(c,msg){
      const chosen=c.exportLink;
      c.exportLink=null;
      if(!chosen||chosen.key!==msg.key||msg.code!==c.code||!matches(c)||chosen.code&&!permittedCode(chosen.code))return;
      logDrawing(c,{...msg,linked:chosen},'export');
    }
    openSketch=async(family,uid,day,showHistory=false)=>{
      if(current||!families.some(([name])=>name===family)||!padCurrent(uid,day))return;
      const c=current={uid,day,family,code:'도식-'+family,busy:false,dirty:false};
      drawing.inert=true;
      try{
        const [doc,notes]=await Promise.all([loadTemplate(),sketchRecord(c)]);
        if(!matches(c)){if(current===c)dispose();return}
        if(!doc.includes('aisel-category-1'))throw Error('version');
        const frame=document.createElement('iframe');
        frame.title=family+' 도식화';frame.setAttribute('sandbox','allow-scripts allow-downloads');
        const channel=new MessageChannel();c.port=channel.port1;
        c.port.onmessage=async({data:msg})=>{
          if(!matches(c)){if(current===c)dispose();return}
          if(msg.type==='ready'){clearTimeout(c.watch);sendLightFace(c);return}
          if(msg.type==='failed'){failed(c);return}
          if(msg.type==='dirty'){c.dirty=!!msg.dirty;return}
          if(msg.type==='close'||msg.type==='categories'){
            if(c.busy)return;
            if(msg.dirty&&!window.confirm('저장하지 않은 첨부나 수정 내용이 사라질 수 있어요. 계속할까요?'))return;
            dispose();if(msg.type==='categories')chooseFamily();return;
          }
          if(msg.code!==c.code)return;
          if(msg.type==='export-context')return confirmFileContext(c,msg);
          if(msg.type==='export')return exported(c,msg);
          if(msg.type==='typing'){
            if(!writeTyping(c,msg))c.port.postMessage({type:'storage-failed'});
            return;
          }
          if(!['save','undo'].includes(msg.type))return;
          if(c.busy||!/^[a-f0-9-]{36}$/i.test(msg.id)){c.port.postMessage({n:msg.n,error:'busy'});return}
          c.busy=true;
          try{
            if(msg.type==='save'){
              if(typeof msg.body!=='string'||new Blob([msg.body]).size>maxBytes)throw Error('size');
              const v=JSON.parse(msg.body);
              if(v.source||!v.look||!Array.isArray(v.docs)||typeof v.raw!=='string')throw Error('data');
            }
            const value=await sketchRecord(c,msg);
            logDrawing(c,msg,msg.type==='undo'?'undo':'sketch');
            if(matches(c))c.port.postMessage({n:msg.n,value});
          }catch(e){if(matches(c))c.port.postMessage({n:msg.n,error:e.message==='size'?'size':'storage'})}
          finally{c.busy=false}
        };
        frame.onload=()=>{
          if(!matches(c))return;
          frame.onload=null;
          frame.contentWindow.postMessage({type:'aisel-fit-1',accountLabel:padAccount(),family,showHistory,code:c.code,name:family,fileChoices:fileChoices(c).map(({key,label})=>({key,label})),items:[],notes,typing:readTyping(c,notes)},'*',[channel.port2]);
        };
        c.watch=setTimeout(()=>failed(c),16000);
        panel.setAttribute('aria-label',frame.title);frame.srcdoc=doc;panel.replaceChildren(frame);panel.showModal();
      }catch{failed(c)}
      finally{if(current===c){drawing.inert=false}}
    };
    async function loadTemplate(){
      if(template)return template;
      const url=new URL('aisel-fitting-notes.html?v=link-261229a',document.baseURI);
      const response=await fetch(url,{credentials:'same-origin',signal:AbortSignal.timeout(15000)});
      if(!response.ok)throw Error('screen');
      const html=await response.text();
      if(!html.includes('aisel-fit-1'))throw Error('version');
      return template=html;
    }
    function failed(c){
      if(c!==current)return;
      dispose();window.alert(c.family?'도식화를 열 수 없어요. 연결과 기기 저장 공간을 확인해 주세요.':'피팅노트를 열지 못했어요. 제품을 다시 열어 주세요.')
    }
    async function openFit(showHistory=false){
      if(current)return;
      if(!accessible()||!canEdit()){window.alert('작업지시서를 불러온 뒤 다시 눌러 주세요.');return}
      const c=current={code:currentCode,uid:liveUid(),ref:woRef,busy:false,dirty:false};
      launch.disabled=true;launch.textContent='여는 중…';
      try{
        const [doc,rows]=await Promise.all([
          loadTemplate(),
          bounded(c.ref.child(field).once('value'),15000)
        ]);
        check(c);
        const items=Object.entries(allWorkOrders).filter(([k,v])=>v&&permittedCode(k)).map(([k,v])=>[k,String(v.pumMyeong||v.name||k)]);
        const name=String(pumInput.value||allWorkOrders[c.code]?.pumMyeong||c.code);
        const frame=document.createElement('iframe');frame.title='에이슬 피팅노트';frame.setAttribute('sandbox','allow-scripts allow-downloads');
        const channel=new MessageChannel();c.port=channel.port1;
        c.port.onmessage=async({data:msg})=>{
          if(!matches(c)){if(current===c)dispose();return}
          if(msg.type==='export-context')return confirmFileContext(c,msg);
          if(msg.type==='export')return exported(c,msg);
          if(msg.type==='navigate'){
            if(msg.code!==c.code||c.dirty||c.busy||!['home','meeting'].includes(msg.target))return;
            await navigateFit(c,msg.target);return
          }
          if(msg.type==='rename'){
            try{const value=await bounded(renameFit(c,msg),12000);if(matches(c))c.port.postMessage({n:msg.n,value})}
            catch{if(matches(c))c.port.postMessage({n:msg.n,error:'rename'})}
            return
          }
          if(msg.type==='ready'){clearTimeout(c.watch);sendLightFace(c);launch.textContent='도식화 · 피팅노트';return}
          if(msg.type==='failed')return failed(c);
          if(msg.type==='typing'){
            if(!writeTyping(c,msg))c.port.postMessage({type:'storage-failed'});
            return
          }
          if(msg.type==='dirty'){c.dirty=!!msg.dirty;return}
          if(msg.type==='close'){
            const pending=jobs.get(draftKey(c))?.entry;
            if(pending||c.busy){
              const stored=pending&&pending.id===msg.retryId&&stash(c,pending);
              if(window.confirm(stored?'저장 확인 중이에요. 이 탭에 보관한 메모는 다시 열어 확인할 수 있어요. 닫을까요?':'저장 결과가 아직 확인되지 않았어요. 추가로 수정한 내용은 사라질 수 있어요. 닫을까요?'))dispose();
            }else if(!msg.dirty||window.confirm('피팅노트를 닫을까요? 저장하지 않은 첨부와 일부 변경은 사라질 수 있어요.'))dispose();
            return
          }
          if(msg.type==='review'){
            if(c.busy||c.dirty||!canEdit()||!/^[a-f0-9-]{36}$/i.test(msg.id))return;
            try{
              const saved=(await c.ref.child(field).child(msg.id).once('value')).val();check(c);
              if(!saved||saved.v!==1)throw Error('removed');
              const note=JSON.parse(saved.body);
              const date=new Date(saved.at+32400000).toISOString().slice(0,10);
              dispose();editor(null,{date,fit:String(note.fit||''),raw:String(note.raw||'')})
            }catch{if(current===c)window.alert('피팅 기록을 다시 열어 주세요.')}
            return
          }
          if(!['save','undo'].includes(msg.type))return;
          try{
            const value=await submit(c,msg);
            if(msg.type==='undo')logDrawing(c,msg,'undo');
            if(matches(c))c.port.postMessage({n:msg.n,value})
          }catch(err){if(matches(c))c.port.postMessage({n:msg.n,error:['access','size','pending','offline','storage','busy'].includes(err.message)?err.message:'failed'})}
        };
        frame.onload=()=>{
          if(!matches(c))return;
          frame.onload=null;
          const notes=noteRows(rows.val(),c.uid);
          frame.contentWindow.postMessage({type:'aisel-fit-1',accountLabel:padAccount(),items,code:c.code,name,...fitHeader(),notes,recovery:recovery(c,notes),typing:readTyping(c,notes),showHistory:showHistory===true},'*',[channel.port2])
        };
        c.watch=setTimeout(()=>failed(c),16000);
        frame.srcdoc=doc;panel.replaceChildren(frame);panel.showModal()
      }catch{failed(c)}
    }
  })();
  refresh();
})();
