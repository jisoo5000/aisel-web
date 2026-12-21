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
  const galleryTools=document.createElement('div');byId('galleryActions').after(galleryTools);
  entry('galleryAgenda','디자인회의 예정',galleryTools);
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
    draft.defaultQty=0;
    draft.quantities=Object.create(null);
    for(const row of entry.lines)for(const [i,size] of entry.sizes.entries()){
      draft.quantities[orderQuantityKey_(row.color,size)]=row.qty[i];
    }
    draft.memoRevision=entry.id;
  };
  window.AiselMeetingMemo={refresh:summary,seed(draft,log,colors){
    const entry=historyOf(log).find(item=>item.transfer);
    if(entry?.transfer && matching(entry,colors))putQuantities(draft,entry);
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
    'body #amEditor{display:block;width:100%;margin:6px 0;background:#f4f6f9;min-height:34px;color:#394d64;font-size:14px;padding:6px 10px;text-align:left}body #amEditor::after{content:"›";float:right}body #amGallery{width:100%;background:#edf1f6;border-color:#cbd3df}',
    'body #galleryView .am-pair:has(#amGallery:not([hidden])){display:grid;grid-template-columns:1fr 1fr;gap:5px;align-items:stretch;margin:0 0 8px}body #galleryView .am-pair:has(#amGallery:not([hidden])) button{margin:0!important;min-height:36px!important;height:auto!important;font-size:14px!important;width:100%!important}',
    '@media(max-width:500px){.amemo .am-body,.amemo .am-head,.amemo .am-foot{padding:12px}.amemo .am-duo{grid-template-columns:1.3fr 1fr}.amemo .am-meta{grid-template-columns:1fr}.amemo .am-field input[type=date]{max-width:100%}}',
    '@media print{body #amEditor,body #amGallery,body .amemo{display:none!important}}'
  ].join('\n');
  document.head.append(css);
  const memo=element('dialog',undefined,'amemo noprint');
  memo.setAttribute('aria-labelledby','amemoTitle');document.body.append(memo);
  let busy=false, changed=false, token=0, sessionId='';
  const liveUid=()=>window.AiselAccess?.session?.uid||'';
  const amGallery=action('제품별 메모',()=>picker());
  amGallery.id='amGallery';amGallery.hidden=true;
  galleryTools.classList.add('am-pair');galleryTools.append(amGallery);
  const amEditor=action('회의 메모',()=>editor());
  amEditor.className='noprint';amEditor.id='amEditor';amEditor.hidden=true;
  document.querySelector('#editorView .editor-mobile-head').after(amEditor);
  function summary(){
    if(typeof meetingJournal_==='undefined'||!allowed())return;
    const last=historyOf(meetingJournal_)[0];
    const label=last?'회의 메모  ·  '+(!currentCode&&formDraft_?'이 기기 초안  ·  ':'')+last.date.slice(5).replace('-','/')+'  '+last.name+(last.total?'  ·  '+last.total+'장 예정':''):'회의 메모';
    if(amEditor.textContent!==label)amEditor.textContent=label;
  }
  function dismiss(){
    ++token;busy=false;changed=false;
    if(memo.open)memo.close();memo.replaceChildren();
  }
  function closeMemo(){
    if(busy)return;
    if(changed&&!window.confirm('작성 중인 메모를 저장하지 않고 닫을까요?'))return;
    dismiss();
  }
  memo.addEventListener('cancel',e=>{e.preventDefault();closeMemo();});
  memo.addEventListener('input',()=>{if(memo.dataset.mode==='edit')changed=true;});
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
  const padExample='셔링티 / 배 쪽 줄이기 / 발주 블랙 1·2번 각 20장\n---\n재샘 랩티 / 소매 부리 넓히기\n---\n홀터나시티 / 메모 수요일 스와치 확인';
  const padExampleLong='털반팔 / 공장명\n발주 아이보리 1번 15장 2번 15장\n발주 블랙 1번 15장 2번 15장\n\n재샘 랩티\n소매 부리부터 팔꿈치까지 넓히기\n밑단 랩 부분 5cm 늘려 사선으로 수정\n\n홀터나시티\n메모 핑크베이지와 여리핑크 스와치 수요일 가져오기';
  const factoryText=v=>/^(?:공장\s*)?(?:미정|미확정|미지정|나중에|공장명|없음|-)$/.test(clean(v))?'':clean(v);
  function padParse(value){
    const parts=[],factories=new Set();
    // Only names already visible to this user count as known factories.
    for(const name of Object.keys(factoryContactsMap_||{}))if(clean(name))factories.add(norm(name));
    for(const [key,record] of Object.entries(allWorkOrders||{}))if(record?.factory&&permittedCode(key))factories.add(norm(record.factory));
    const lines=String(value).replace(/\r\n?/g,'\n').split('\n');
    const blocks=[];
    let group='',section='',buffer=[];
    function flush(){
      if(buffer.length)blocks.push({group,section,lines:buffer});
      buffer=[];
    }
    for(const rawLine of lines){
      const line=clean(rawLine);
      if(!line||/^(?:-{3,}|—{2,}|─{3,})$/.test(line)){flush();continue;}
      if(/^(?:에이슬\s*)?(?:미팅|디자인\s*회의)\s*\d{1,2}\s*[/.-]\s*\d{1,2}\s*$/.test(line)){flush();continue;}
      const heading=line.match(/^[<〈《]\s*([^>〉》]+?)\s*[>〉》]$/);
      if(heading){
        flush();
        const label=clean(heading[1]).replace(/^공장\s*[:：]\s*/,'');
        section=/샘플|실루엣|스와치|회의|확인\s*사항/.test(label)?label:'';
        group=section?'':factoryText(label);
        if(group)factories.add(norm(group));
        continue;
      }
      buffer.push(line);
    }
    flush();
    for(const block of blocks){
      const [first,...tail]=block.lines;
      const raw=block.lines.join('\n');
      if(/실루엣|샘플/.test(block.section)&&!tail.length){
        const swatch=first.match(/^(.+?)\s+[-–—]\s*(.+)$/);
        if(swatch){
          for(const name of swatch[1].split(/[,，]/).map(clean).filter(Boolean)){
            parts.push({id:crypto.randomUUID(),name,factory:'',raw:name+' - '+swatch[2],resample:false,
              note:(/실루엣/.test(block.section)?'실루엣 샘플':'샘플')+' · '+swatch[2],privateNote:'',amounts:[],quantities:[],kind:'샘플'});
          }
          continue;
        }
      }
      const header=first.replace(/^(?:[-•]\s+|\d+[.)]\s+)/,'').replace(/^제품명\s*[:：]\s*/,'');
      const prefix=header.match(/^(?:\[(?:재샘플|재샘|제쎔|재쌤)\]|(?:재샘플|재샘|제쎔|재쌤)(?=\s|[:：/]))\s*[:：]?\s*/);
      const split=header.slice(prefix?.[0].length||0).replace(/1(?:번)?\s*\/\s*2번(?=\s*(?:각|[xX×*]))/g,'1·2번').split(/\s*[\/／|｜]\s*/);
      const name=clean(split.shift())||header;
      let factory=block.group;
      const second=clean(split[0]);
      // In a compact entry the second field is a change. The old two-field
      // heading can still carry a known factory or a clearly labelled factory.
      if(second&&(factories.has(norm(second))||/^(?:미정|공장명|공장\s*미정)$/.test(second))){
        factory=factoryText(split.shift());
      }
      // An unfamiliar two-field heading on a line by itself may be a factory.
      // Hold it for review instead of sending it to the factory as sewing instructions.
      let candidate='';
      if(split.length===1&&tail.length&&/^[가-힣A-Za-z0-9]{2,15}$/.test(second)&&
         !/(?:수정|확인|메모|발주|변경|없음|보류|추가|교체|기$|임$|함$|정$|장$|cm$)/i.test(second)){
        candidate=split.shift();
      }
      const notes=[],amounts=[],privateNotes=[];
      for(const line of [...split,...tail].map(clean).filter(Boolean)){
        const f=line.match(/^공장(?:명)?(?:\s*[:：]\s*|\s+)(.+)$/);
        if(f){factory=factoryText(f[1]);continue;}
        if(/^메모(?:\s|[:：]|$)/.test(line)){privateNotes.push(line);continue;}
        if(/^발주(?:\s*수량)?(?:\s|[:：]|$)/.test(line)||/\d+\s*장(?:씩)?\s*$/.test(line)||/1\s*[.,·]\s*2\s*[xX×*]\s*\d+/.test(line)){
          amounts.push(line);continue;
        }
        const note=line.replace(/^수정(?:사항)?\s*[:：]\s*/,'');
        if(!/^(?:-|없음|수정\s*없음)$/.test(note))notes.push(note);
      }
      const quantities=[];
      for(const line of amounts){
        // Compact entries with both numbered sizes can be previewed without
        // the order verb. Never expand initials or infer sizes from a total.
        const explicit=/^발주(?:\s*수량)?[\s:：]+/.test(line);
        if(prefix||(!explicit&&!/[\/／|｜]/.test(first)))continue;
        const order=line.replace(/^발주(?:\s*수량)?[\s:：]+/,'');
        const match=order.match(/^([가-힣A-Za-z]+)\s+1번\s*(\d{1,5})\s*장[\s,·/]+2번\s*(\d{1,5})\s*장$/);
        const same=order.match(/^([가-힣A-Za-z]+)\s+1(?:번)?\s*[·.,/]\s*2번?\s*(?:각\s*|[xX×*]\s*)(\d{1,5})\s*장(?:씩)?$/);
        const m=match||same;
        if(m&&+m[2]+ +(m[3]||m[2])>0&&!quantities.some(q=>norm(q.color)===norm(m[1])))quantities.push({color:m[1],qty:[+m[2],+(m[3]||m[2])]});
      }
      const ready=quantities.length===amounts.length?quantities:[];
      const kind=prefix?'재샘':ready.length?'발주 예정':amounts.length?'수량 확인':'샘플';
      parts.push({id:crypto.randomUUID(),name,factory,candidate,raw,resample:!!prefix,kind,note:notes.join('\n'),
        privateNote:privateNotes.join('\n'),amounts,quantities:ready});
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
  async function padWrite(uid,id,change){
    const db=await padDatabase();
    if(!allowed()||uid!==liveUid())throw Error('로그인 계정을 확인해 주세요.');
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('pages','readwrite'),store=tx.objectStore('pages'),read=store.get(id);
      let error,result;
      read.onsuccess=()=>{
        try{
          const prev=read.result;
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
    '#galleryView #amNotePad{display:block;box-sizing:border-box;background:white;color:#252d38;text-align:left;border:1px solid #d5dde5;border-radius:10px;padding:12px 14px;width:100%;max-width:100%;margin:6px 0 12px;grid-column:1/-1;font:inherit;font-size:14px;line-height:1.5;overflow-wrap:anywhere;word-break:keep-all}',
    '#amNotePad *{box-sizing:border-box;min-width:0}#galleryView #amNotePad[hidden],#amNotePad [hidden]{display:none!important}',
    '#amNotePad .an-head,#amNotePad .an-meta,#amNotePad .an-footer,#amNotePad .an-line{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:space-between}',
    '#amNotePad .an-meta{justify-content:flex-start;gap:6px 12px}#amNotePad h2{font-size:16px;letter-spacing:-.03em;color:#252d38;margin:0;padding:0;display:block}',
    '#amNotePad button{font:inherit;font-size:14px;color:#344352;background:#fff;border:1px solid #cfd7df;border-radius:6px;width:auto;max-width:100%;height:auto;min-height:35px;padding:6px 10px;cursor:pointer;line-height:1.4;margin:0}',
    '#amNotePad button:disabled{opacity:.58;cursor:wait}',
    '#amNotePad .an-main{color:#fff;background:#374c63;border-color:#374c63;font-weight:600;flex:none;padding-inline:16px}#amNotePad .an-link{background:#f0f4f8;font-weight:600;white-space:nowrap;flex:none}',
    '#amNotePad .an-body{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:10px}#amNotePad .an-footer>span{flex:1 1 130px}#amNotePad small,#amNotePad .an-hint,#amNotePad .an-footer>span{font-size:13px;line-height:1.5;color:#576779;display:block}',
    '#amNotePad textarea{display:block;width:100%;max-width:100%;min-height:190px;height:clamp(208px,28vh,305px);resize:vertical;font:inherit;font-size:16px;line-height:1.65;letter-spacing:-.015em;background:#fbfcfd;color:#192832;padding:12px;text-align:left;border-radius:7px;border:1px solid #c9d3de;white-space:pre-wrap;overflow-wrap:anywhere;margin:0}',
    '#amNotePad textarea::placeholder{color:#718091;opacity:1}#amNotePad :is(button,textarea,select):focus-visible{outline:2px solid #7089a4;outline-offset:1px}#amNotePad .an-status{color:#39654f;font-size:13px}#amNotePad .an-status:empty,#amNotePad .an-items:empty{display:none}#amNotePad .an-status[data-err="1"]{color:#a9382d}',
    '#amNotePad details>summary{cursor:pointer;font-weight:600;color:#3e5165;font-size:14px;padding-block:5px}#amNotePad .an-line{padding:9px 0;border-top:1px solid #e2e7ed}#amNotePad .an-line>div{flex:1 1 125px}#amNotePad .an-line strong{font-size:15px}#amNotePad .an-items{max-height:46vh;overflow:auto;overscroll-behavior:contain}',
    '#amNotePad pre{padding:10px;background:#f5f7fa;color:#37485b;white-space:pre-wrap;font:inherit;font-size:14px;overflow-wrap:anywhere;margin:4px 0 6px;border-radius:6px}#amNotePad .an-chip{border-radius:4px;display:inline-block;color:#744e2e;background:#f9eddf;padding:1px 6px;font-size:12px;font-weight:600;margin-right:6px}',
    '#amNotePad .an-done{color:#346347;font-size:13px;font-weight:600}#amNotePad .an-close{background:transparent;border:0;font-size:13px;padding:4px 0 4px 8px}',
    '@media(max-width:560px){#galleryView #amNotePad{padding:8px 10px}#amNotePad textarea{padding:10px;min-height:206px}#amNotePad .an-head{gap:4px}#amNotePad .an-meta{gap:6px 8px}#amNotePad .an-meta>span{font-size:13px}}',
    '#amNotePad .an-head>span{margin-left:auto;color:#526479;font-size:13px}#amNotePad .an-meta{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;position:relative}#amNotePad #amAddProduct{height:38px;min-width:94px;border-color:#bfcddb;color:#2e455c}#amNotePad .an-meta .an-calendar{width:100%;height:38px;padding:0 28px;position:relative;font-size:15px;font-weight:500;text-align:center;font-variant-numeric:tabular-nums;white-space:nowrap}#amNotePad .an-calendar svg{position:absolute;right:10px;top:50%;transform:translateY(-50%);color:#50647a}#amNotePad .an-calendar[aria-expanded=true]{border-color:#71879e}',
    '#amNotePad .an-month{position:absolute;z-index:105;left:0;top:calc(100% + 5px);width:min(100%,340px);background:#fff;border:1px solid #d4dce5;box-shadow:0 10px 30px #21334b21;padding:9px;border-radius:11px;max-height:min(74dvh,380px);overflow:auto;overscroll-behavior:contain}',
    '#amNotePad .an-month-nav,#amNotePad .an-month-foot{display:flex;align-items:center;justify-content:space-between;gap:6px}#amNotePad .an-month-nav strong{font-size:15px;font-weight:650;color:#25394f}#amNotePad .an-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center;align-items:center;gap:2px;margin:4px 0 8px}#amNotePad .an-days>span{font-size:12px;line-height:28px;color:#667588}',
    '#amNotePad .an-month button{min-height:34px;padding:0 6px;line-height:1;border:0;color:#334052;background:#fff;text-align:center;position:relative}#amNotePad .an-month-nav button{font-size:23px;width:36px}#amNotePad .an-days button{height:36px;font-size:14px;padding:0;font-variant-numeric:tabular-nums;width:100%}#amNotePad .an-month button:hover{background:#edf2f7}#amNotePad .an-days [aria-current=date]{box-shadow:inset 0 0 0 1px #8095a8}#amNotePad .an-days [aria-pressed=true]{color:white;background:#374c63}',
    '#amNotePad .an-days button[data-saved]::after,#amNotePad .an-month-foot small::before{content:"";display:inline-block;width:4px;height:4px;background:currentColor;border-radius:50%}#amNotePad .an-days button[data-saved]::after{position:absolute;bottom:3px;left:calc(50% - 2px)}#amNotePad .an-month-foot{border-top:1px solid #e4e8ed;padding-top:6px}#amNotePad .an-month-foot small{padding-left:6px}#amNotePad .an-month-foot small::before{margin:0 6px 3px 0}#amNotePad .an-month-foot button{font-weight:600;padding:0 10px;background:#f0f4f8;color:#344d67}',
    '@media(max-width:350px){#amNotePad .an-meta{gap:5px}#amNotePad .an-meta .an-calendar{padding:0 22px 0 4px;font-size:13px}#amNotePad .an-calendar svg{right:6px;width:15px}#amNotePad #amAddProduct{min-width:78px;padding-inline:6px}}',
    '#amNotePad #amNoteText{min-height:220px}#amNotePad details strong{display:block;margin:10px 0 3px;font-weight:600;font-size:14px}#amNotePad .an-chip[data-kind="샘플"]{background:#eef1f4;color:#455468}#amNotePad .an-chip[data-kind="발주 예정"]{background:#e5f1ed;color:#2d5c48}#amNotePad .an-items small{white-space:pre-line}#amNotePad .an-head>button{flex:none}',
    '@media print{#galleryView #amNotePad{display:none!important}}'
  ].join('\n');
  document.head.append(padStyle);
  const padHead=element('div',undefined,'an-head'),padTitle=element('h2','회의 메모장'),padBody=element('div',undefined,'an-body');
  const padToggle=action('접기',()=>fold(!padBody.hidden),'an-close');
  padBody.id='amNoteBody';padToggle.setAttribute('aria-controls',padBody.id);
  const padMeta=element('div',undefined,'an-meta'),staffName=element('span');
  const padField=element('textarea');padField.id='amNoteText';padField.placeholder=padExample;padField.setAttribute('aria-label','제품별 회의 메모');
  const addProduct=action('＋ 새제품',()=>{
    if(!padCurrent(padUid,padDate)||writing)return;
    const end=padField.value.trimEnd();
    if(end&&!/(?:^|\n)\s*(?:-{3,}|—{2,}|─{3,})$/.test(end))padField.value=end+'\n---\n';
    else if(end)padField.value=end+'\n';
    padField.focus();
    padField.setSelectionRange(padField.value.length,padField.value.length);
    padField.scrollTop=padField.scrollHeight;
    noteStatus('');storeDraft();
  },'an-link');
  addProduct.id='amAddProduct';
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
    if(day!==padDate)void selectDate(day);
  }
  const calendarButton=action('',()=>{
    if(!padCurrent(padUid,padDate)||writing)return;
    if(!popup.hidden){closeMonth(true);return;}
    popup.hidden=false;calendarButton.setAttribute('aria-expanded','true');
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
  const hint=element('span','제품명 / 수정사항·메모 / 발주 수량은 있을 때만','an-hint');
  const padFoot=element('div',undefined,'an-footer'),status=element('div','','an-status'),pages=element('div',undefined,'an-items');
  const example=element('details'),exampleTitle=element('summary','작성 예시');
  example.append(exampleTitle,element('small','공장은 나중에 적어도 됩니다. 제품 사이는 ＋ 새제품 또는 빈 줄로 나누세요.'),
    element('pre',padExample),element('small','재샘은 제품명 앞에 적으세요. ‘메모’로 시작한 내용은 공장용 수정사항에서 제외됩니다.'),
    element('strong','여러 줄로 적을 때'),element('pre',padExampleLong),
    element('small','공장이 정해지면 제품명 옆에 적거나 별도 줄에 ‘공장 월드’처럼 적으세요. 같은 공장 제품은 맨 위에 <월드> 한 번이면 됩니다. <공장 미정>으로 묶음을 끝낼 수 있어요.'),
    element('small','‘아.검 1.2×15장씩’처럼 줄여 쓴 수량은 원문을 보고 확인해 주세요. 재샘은 수량을 자동으로 넣지 않습니다.'));
  const savePad=action('메모 저장',savePage,'an-main');status.setAttribute('role','status');
  padHead.append(padTitle,staffName,padToggle);padMeta.append(calendarButton,addProduct,popup);
  padFoot.append(element('span','원문은 이 기기에 저장됩니다. 저장 후 제품별로 연결하세요.'),savePad);
  padBody.append(padMeta,hint,padField,padFoot,status,pages,example);pad.append(padHead,padBody);
  byId('gallerySheetLinkRow').after(pad);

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
  function fold(value,remember=true){
    if(value)closeMonth();
    padBody.hidden=value;padToggle.textContent=value?'펼치기':'접기';padToggle.setAttribute('aria-expanded',String(!value));
    if(remember&&padUid)padLocal('fold',value?'1':'0');
  }
  function draftKey(){return 'draft:'+padDate;}
  function storeDraft(){
    clearTimeout(draftTimer);
    if(!padUid||!padDate)return true;
    const ok=padLocal(draftKey(),padField.value);
    if(!ok&&padField.value)noteStatus('이 기기의 임시 보관 공간이 부족합니다. 메모 저장을 눌러주세요.',true);
    return ok||!padField.value;
  }
  async function selectDate(day){
    if(!padUid||!day||writing)return;
    if(padDate&&!storeDraft())return;
    const uid=padUid,seq=++version;
    padDate=day;closeMonth();padLocal('recent',day);updateCalendar();
    padField.value=padLocal(draftKey());records=[];pages.replaceChildren();
    noteStatus(padField.value?'저장 전 작성하던 내용을 불러왔습니다.':'');
    try{
      const [saved,list]=await Promise.all([padRead(uid,day),padRead(uid)]);
      if(!padCurrent(uid,day)||seq!==version)return;
      days=list;records=saved.sort((a,b)=>b.time-a.time);
      updateCalendar();renderPages();
    }catch{if(seq===version)noteStatus('저장 공간을 열 수 없습니다. 원문을 복사해 주세요.',true);}
  }
  function padRefresh(ok){
    const uid=ok?liveUid():'';
    pad.hidden=!uid;
    if(padUid===uid)return;
    if(padUid)storeDraft();
    ++version;padUid=uid;padDate='';days=[];records=[];writing=false;
    padField.value='';padField.readOnly=false;pages.replaceChildren();closeMonth();popup.replaceChildren();dateText.textContent='';staffName.textContent='';noteStatus('');
    savePad.disabled=calendarButton.disabled=addProduct.disabled=false;savePad.textContent='메모 저장';example.open=false;
    if(!uid)return;
    staffName.textContent='담당자  '+padAccount();fold(padLocal('fold')==='1',false);
    const last=padLocal('recent'),now=today();
    const resume=/^\d{4}-\d{2}-\d{2}$/.test(last)&&padLocal('draft:'+last);
    selectDate(resume?last:now);
  }
  padField.addEventListener('input',()=>{
    noteStatus('');clearTimeout(draftTimer);draftTimer=setTimeout(storeDraft,350);
  });
  padField.addEventListener('blur',storeDraft);
  window.addEventListener('pagehide',storeDraft);
  function pageTime(t){return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(t);}
  function renderPages(){
    pages.replaceChildren();
    for(const page of records){
      const wrap=element('section'),details=element('details'),pending=page.parts.filter(p=>!p.link).length;
      const caption=pageTime(page.time)+'  ·  '+page.author+'  ·  '+page.parts.length+'개  ·  '+(pending?'연결 전 '+pending+'개':'모두 연결됨');
      details.append(element('summary',caption+'  ·  원문 보기'),element('pre',page.raw));
      const copy=action('원문 복사',async()=>{
        try{await navigator.clipboard.writeText(page.raw);copy.textContent='복사됨';}
        catch{copy.textContent='위 원문을 선택해서 복사해 주세요.';}
      });
      details.append(copy);wrap.append(details);
      for(const part of page.parts){
        const row=element('div',undefined,'an-line'),desc=element('div');
        const kind=part.kind||(part.resample?'재샘':part.quantities.length?'발주 예정':part.amounts.length?'수량 확인':'샘플');
        const chip=element('span',kind,'an-chip');chip.dataset.kind=kind;desc.append(chip);
        desc.append(element('strong',part.name||'제품명 확인'));
        const total=part.quantities.reduce((v,q)=>v+q.qty[0]+q.qty[1],0);
        const qty=part.amounts.length?(total&&!part.resample?total+'장 · 확인 전':part.amounts.join(' · ')):'';
        const meta=[part.factory,part.candidate?'공장 또는 메모 확인 · '+part.candidate:'',qty].filter(Boolean).join('  ·  ');
        if(meta)desc.append(element('small',meta));
        const summaryText=[part.note,part.privateNote].filter(Boolean).join(' · ').replace(/\s+/g,' ');
        if(summaryText)desc.append(element('small',summaryText.length>65?summaryText.slice(0,65)+'…':summaryText));
        row.append(desc);
        if(part.link){
          const l=part.link,now=l.code&&permittedCode(l.code)&&allWorkOrders[l.code]?.pumMyeong;
          row.append(element('span',(l.code?'연결됨':'초안 연결')+' · '+(now||l.name)+(l.code?' · '+l.code:''),'an-done'));
        }else{
          const b=action('제품 연결',()=>{
            if(padCurrent(page.uid,page.date))picker({...part,uid:page.uid,date:page.date,pageId:page.id,author:page.author});
          },'an-link');
          b.setAttribute('aria-label',part.name+' 제품 연결');row.append(b);
        }
        wrap.append(row);
      }
      pages.append(wrap);
    }
  }
  async function savePage(){
    const uid=padUid,date=padDate,raw=padField.value;
    if(!padCurrent(uid,date)||writing)return;
    if(!clean(raw)){noteStatus('회의 내용을 적어주세요.',true);padField.focus();return;}
    if(records.some(page=>page.raw===raw)){noteStatus('동일한 원문이 이미 저장돼 있습니다. 아래에서 제품을 연결하세요.',true);return;}
    const parts=padParse(raw);
    if(!parts.length){noteStatus('구분선 아래에 제품명을 입력해 주세요.',true);padField.focus();return;}
    const page={uid,date,id:crypto.randomUUID(),time:Date.now(),author:padAccount(),raw,parts};
    writing=true;savePad.disabled=calendarButton.disabled=addProduct.disabled=true;padField.readOnly=true;savePad.textContent='저장 중…';
    const seq=++version;
    try{
      const saved=await padWrite(uid,page.id,old=>{if(old)throw Error('저장 내역을 다시 확인해 주세요.');return page;});
      if(seq!==version||!padCurrent(uid,date))return;
      padField.value='';storeDraft();
      records=[saved,...records];days=[...new Set([date,...days])];updateCalendar();renderPages();pages.scrollTop=0;
      noteStatus('원문 저장 완료  ·  '+parts.length+'개로 나눴습니다. 아래에서 제품을 연결하세요.');
    }catch(e){if(seq===version)noteStatus(e.message||'원문 저장 실패 · 내용을 복사해 주세요.',true);}
    finally{
      if(seq===version){writing=false;savePad.disabled=calendarButton.disabled=addProduct.disabled=padField.readOnly=false;savePad.textContent='메모 저장';}
    }
  }
  async function finishPadLink(src,journal,code,name){
    const saved=await padMark(src,{journal:journal.id,code:code||'',name});
    if(!padCurrent(src.uid,src.date))return;
    records=records.map(page=>page.id===saved.id?saved:page);renderPages();
    const pending=records.reduce((n,page)=>n+page.parts.filter(p=>!p.link).length,0);
    noteStatus((code?'작업지시서에 연결했습니다.':'이 기기 초안에 연결했습니다. 품번을 정하면 공유됩니다.')+(pending?'  ·  남은 제품 '+pending+'개':''));
  }

  function picker(source=null){
    if(!allowed()||!isViewVisible_('galleryView'))return;
    const {body,seq,foot}=shell('회의 메모','pick');
    if(source)body.append(element('div',[source.resample?'재샘':'',source.name,source.factory,source.date].filter(Boolean).join('  ·  ')+'\n작업지시서를 직접 선택해 주세요. 이름이 바뀌었다면 검색어를 바꿔보세요.','am-link'));
    const search=input('search',source?.name||'','제품명 · 이전 이름 · 공장 · 품번');
    search.setAttribute('aria-label','회의 제품 검색');
    const list=element('div',undefined,'am-list'),title=element('h3','예정 · 최근 작업지시서');
    body.append(search,title,list);
    const fresh=action('＋ 신규 제품',()=>{
      if(seq!==token||!allowed()||liveUid()!==sessionId||!isViewVisible_('galleryView'))return;
      dismiss();byId('galleryNewWorkorder').click();
      if(isViewVisible_('editorView')&&formDraft_&&codePending_)editor(source);
    },'am-primary');
    foot.append(fresh);
    let max=12,drafts=[];
    const uid=liveUid();
    if(uid)AiselUnnumberedStorage.list(uid).then(items=>{
      if(seq===token&&allowed()&&liveUid()===uid){drafts=items.filter(r=>!r.code);draw();}
    }).catch(()=>{});
    function draw(){
      if(seq!==token||!allowed()||liveUid()!==sessionId)return;
      list.replaceChildren();
      const q=norm(search.value);
      const choices=Object.entries(allWorkOrders).filter(([code,s])=>permittedCode(code)&&s&&
        (!q||[s.pumMyeong,s.nameAliases,s.factory,code,s.designer].some(v=>norm(v).includes(q))))
        .sort((a,b)=>Number(!!b[1].designMeetingPlanned)-Number(!!a[1].designMeetingPlanned)||(Number(b[1].updatedAt)||0)-(Number(a[1].updatedAt)||0));
      const local=drafts.filter(row=>!q||[row.name,row.aliases,row.factory].some(v=>norm(v).includes(q)));
      for(const row of local.slice(0,max)){
        const b=action('',async()=>{
          if(seq!==token||uid!==liveUid()||!allowed()||!isViewVisible_('galleryView'))return;
          dismiss();
          await restoreUnnumbered_(row.id,uid);
          if(uid===liveUid()&&formDraft_?.id===row.id&&!currentCode&&canEdit())editor(source);
        });
        b.append(element('strong',row.name),element('small',[row.factory||'공장 미정','이 기기 초안'].join('  ·  ')));
        list.append(b);
      }
      title.textContent=q?'검색 결과 '+(choices.length+local.length)+'건':'예정 · 최근 작업지시서';
      if(!choices.length&&!local.length)list.append(element('p','목록에 없으면 신규 제품으로 시작하세요.'));
      for(const [code,s] of choices.slice(0,max)){
        const b=action('',async()=>{
          if(seq!==token||!permittedCode(code)||sessionId!==liveUid()||!isViewVisible_('galleryView'))return;
          const uid=sessionId;dismiss();
          const id=token;
          await openWorkOrderByCode_(code);
          if(id!==token||uid!==liveUid()||!permittedCode(code)||currentCode!==code)return;
          if(adapter.ready()&&editorContentBaseline_)editor(source);
          else{
            const ready=e=>{
              if(e.detail?.code!==code)return;
              window.removeEventListener('aisel-workorder-loaded',ready);
              queueMicrotask(()=>{if(id===token&&uid===liveUid()&&currentCode===code&&permittedCode(code)&&canEdit())editor(source);});
            };
            window.addEventListener('aisel-workorder-loaded',ready);
            setTimeout(()=>window.removeEventListener('aisel-workorder-loaded',ready),15000);
          }
        });
        b.append(element('strong',(s.designMeetingPlanned?'예정  ·  ':'')+(s.pumMyeong||code)),
          element('small',[s.factory||'공장 미정',s.currentAssigneeName||s.designer,code].filter(Boolean).join('  ·  ')));
        list.append(b);
      }
      if(choices.length>max||local.length>max)list.append(action('더 보기',()=>{max+=20;draw();}));
    }
    search.addEventListener('input',()=>{max=12;draw();});draw();
  }

  function quantityFields(body,source){
    const order=input('checkbox'),box=element('div',undefined,'am-qty');
    const preset=element('select'),list=element('div',undefined,'am-group'),total=element('strong','합계 0장');
    for(const [key,opt] of Object.entries(ORDER_SIZE_PRESETS_)){
      if(opt.sizes)preset.add(new Option(opt.label,key));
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
      const remove=action('삭제',()=>{
        if(rows.length<2){f.value='';row.values={};render(row);}
        else{rows.splice(rows.indexOf(row),1);group.remove();}
        changed=true;sum();
      });
      remove.style.flex='none';line.append(f,remove);group.append(line,row.grid);list.append(group);rows.push(row);render(row);
    }
    preset.addEventListener('change',()=>{rows.forEach(render);sum();});
    const current=orderColors_();
    (current.length?current:['']).forEach(add);
    box.append(field('사이즈',preset),list,action('＋ 컬러',()=>{add();rows.at(-1).color.focus();}),total,
      element('small','발주 전 수량을 미리 채웁니다. 발주 확정은 작업지시서에서 따로 해주세요.'));
    order.addEventListener('change',()=>{box.hidden=!order.checked;});box.hidden=true;
    body.append(field('발주 수량 입력',order,'am-tick'),box);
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
        box.prepend(element('small','원문에서 읽은 발주 예정 수량입니다. 컬러와 수량을 확인해 주세요.'));
      }else body.append(element('small',source.resample?'재샘은 발주 수량을 자동으로 넣지 않습니다.':'수량 표기나 컬러를 확인해 주세요. 발주할 때만 위 수량 칸에 직접 입력하세요.'));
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
          if(n.validity.badInput||!n.validity.valid)throw Error('수량은 0~99,999 사이의 정수로 입력해 주세요.');
          return orderQuantityValue_(n.value||'0');
        });
        count+=qty.reduce((a,b)=>a+b,0);lines.push({color,qty});
      }
      if(!count)throw Error('수량을 입력하거나 발주 수량 입력을 해제해 주세요.');
      const result={lines,sizes:sizes().slice(),preset:preset.value,total:count,transfer:true};
      if(initialOrderLocked_()||window.AiselProductionFlow?.reorderFor(currentCode))throw Error('이미 발주가 진행된 제품입니다. 발주 수량 입력을 해제해 주세요.');
      if(orderColors_().length&&!matching(result,orderColors_()))throw Error('작업지시서와 컬러를 맞춰주세요. 발주하지 않는 컬러는 수량을 0으로 두세요.');
      return result;
    };
  }
  function historyBlock(body,log){
    const items=historyOf(log);if(!items.length)return;
    const details=element('details');
    details.append(element('summary','이전 메모 '+items.length+'건 · 처음 이름 '+log.firstName));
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
  function editor(source=null){
    if(!canEdit()){window.alert('작업지시서를 불러온 뒤 다시 눌러주세요.');return;}
    if(source&&source.uid!==liveUid())return;
    const {body,foot,error,seq}=shell(source?'제품 연결 확인':'회의 메모','edit');
    const code=currentCode||'',draftId=formDraft_?.id||'',log=meetingJournal_;
    const original=clean(pumInput.value),factoryField=byId('factory'),notes=byId('meetingNotes');
    const originalFactory=clean(factoryField.value),originalNotes=notes.value;
    const author=source?.author||clean(byId('designer').value)||clean(window.AiselAccess.defaultDesigner?.())||clean(window.AiselAccess.session.displayName);
    const meta=element('div',undefined,'am-duo am-meta'),date=input('date',today());
    meta.append(field('회의일',date),field('담당자',element('span',author||'미정','am-link')));
    const name=input('text',source?.name||original,'회의에서 부른 이름'),factory=input('text',factoryText(source?.factory)||factoryText(originalFactory),'나중에 입력');
    if(source){
      date.value=source.date;date.readOnly=true;
      body.append(element('div',(code?'연결할 제품  ·  '+(original||code)+'  ·  '+(originalFactory||'공장 미정'):'이 기기 초안')+'\n'+source.raw,'am-link'));
    }
    name.maxLength=180;factory.maxLength=100;
    const pair=element('div',undefined,'am-duo');pair.append(field('제품명',name),field('공장 (선택)',factory));
    const link=element('small');
    function explain(){
      link.textContent=code?code+(original&&clean(name.value)!==original?'  ·  기존 제품명 ‘'+original+'’ 유지 · 두 이름으로 검색 가능':''):'이 기기에 초안으로 저장됩니다. 품번에서 카테고리를 선택하면 팀에 공유됩니다.';
    }
    name.addEventListener('input',explain);explain();
    const note=element('textarea');note.rows=3;note.placeholder='예) 배 쪽에 남는 분량 줄이기';note.maxLength=4000;
    body.append(meta,pair,link,field('수정사항',note),element('small','수정사항은 날짜와 함께 작업지시서에 추가되며 공장용 인쇄물에 표시될 수 있습니다.'));
    let unresolved='';
    if(source){
      note.value=source.note;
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
    const quantities=initialOrderLocked_()||window.AiselProductionFlow?.reorderFor(currentCode)?()=>({total:0,transfer:false}):quantityFields(body,source);
    historyBlock(body,log);
    const context=()=>seq===token&&sessionId===liveUid()&&(currentCode||'')===code&&(formDraft_?.id||'')===draftId&&canEdit();
    const saveLabel=source?(code?'연결 저장':'초안에 연결'):(code?'메모 저장':'초안 저장');
    async function commitMemo(){
      if(busy||seq!==token)return;
      error.textContent='';
      try{
        if(!context()||statusChanging_||nameSaveFlight_||initialCreationWrite_&&initialCreationRef_===woRef&&newOrderMode_)throw Error('작업지시서가 변경 중입니다. 저장이 끝난 후 다시 눌러주세요.');
        if(log?.revision!==meetingJournal_?.revision||original!==clean(pumInput.value)||originalFactory!==clean(factoryField.value)||originalNotes!==notes.value)throw Error('다른 곳에서 수정됐습니다. 작성한 내용을 복사하고 최신 작업지시서를 다시 열어주세요.');
        if(!date.value||!date.validity.valid)throw Error('회의일을 확인해 주세요.');
        if(!clean(name.value)){name.focus();throw Error('제품명을 입력해 주세요.');}
        if(unresolved)throw Error('‘'+unresolved+'’이 공장명인지 수정사항인지 확인해 주세요.');
        const qty=quantities(),id=crypto.randomUUID();
        const item={id,at:Date.now(),date:date.value,name:clean(name.value),author,writerUid:sessionId,factory:factoryText(factory.value)||originalFactory,note:clean(note.value),...qty};
        if(source){
          item.padSource={page:source.pageId,part:source.id,raw:source.raw};
          item.resample=source.resample;item.privateNote=source.privateNote;
          item.meetingKind=source.resample?'재샘':qty.total?'발주 예정':source.amounts?.length?'수량 확인':'샘플';
          if(source.raw.length>16000)throw Error('선택한 내용이 너무 깁니다. 원문에서 제품별로 나눠주세요.');
        }
        const previous=historyOf(log)[0];
        if(!code&&!log&&Object.entries(allWorkOrders).some(([key,record])=>permittedCode(key)&&norm(record?.pumMyeong)===norm(item.name))&&
          !window.confirm('같은 이름의 작업지시서가 있습니다. 별도 제품으로 새 초안을 저장할까요?'))return;
        if(!source&&previous&&['date','name','factory','author','note','total','preset'].every(k=>previous[k]===item[k])&&JSON.stringify(previous.lines||[])===JSON.stringify(item.lines||[]))throw Error('같은 메모가 이미 저장돼 있습니다.');
        if(originalFactory&&originalFactory!==item.factory&&!window.confirm('작업지시서 공장을 '+originalFactory+'에서 '+item.factory+'(으)로 변경할까요?'))return;
        const existing=code&&orderQuantityDrafts_.get(code);
        if(item.transfer&&existing&&Object.keys(existing.quantities).length&&!window.confirm('발주 전 입력한 수량을 회의 수량으로 바꿀까요?'))return;
        busy=true;saveButton.disabled=true;saveButton.textContent='저장 중…';
        const oldPhone=byId('factoryPhone').value,oldAuto=pumInput.dataset.auto,colors=orderColors_(),swatches=window.getProductColorSwatches_?.();
        try{
          if(qty.transfer&&!colors.length){
            window.setSelectedColors_(item.lines.map(row=>row.color),swatches);
            if(!matching(item,orderColors_()))throw Error('컬러를 한 줄에 하나씩 입력해 주세요.');
          }
          if(!code||!original){pumInput.value=item.name;pumInput.dataset.auto='0';}
          if(originalFactory!==item.factory){
            factoryField.value=item.factory;
            byId('factoryPhone').value=Object.hasOwn(factoryContactsMap_,item.factory)?factoryContactsMap_[item.factory]:'';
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
        dismiss();summary();
        if(source&&code&&currentCode===code&&sessionId===liveUid()){
          await showGallery();
          if(isViewVisible_('galleryView'))pad.scrollIntoView({block:'start'});
        }
      }catch(e){error.textContent=e.message||'메모를 저장하지 못했습니다.';}
      finally{if(seq===token){busy=false;saveButton.disabled=false;saveButton.textContent=saveLabel;}}
    }
    let inFlight=false;
    const saveButton=action(saveLabel,async()=>{
      if(inFlight||busy||!context())return;
      if(!source)return commitMemo();
      const run=async()=>{
        const saved=(await padRead(source.uid,source.date)).find(r=>r.id===source.pageId);
        const row=saved?.parts.find(p=>p.id===source.id);
        if(!row||row.link)throw Error('이미 연결했거나 변경된 메모입니다. 목록에서 날짜를 다시 선택해 주세요.');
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
    const ok=allowed();toggle.hidden=!ok;
    padRefresh(ok&&typeof meetingJournal_!=='undefined');
    amGallery.hidden=amEditor.hidden=!ok||typeof meetingJournal_==='undefined';
    if(memo.open&&(!ok||sessionId!==liveUid()))dismiss();
    if(ok)summary();else amEditor.textContent='회의 메모';
    for(const b of entries)b.hidden=!ok;
    if(!ok){if(panel.open)panel.close();rows.replaceChildren();}
    else if(panel.open)list();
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
  refresh();
})();
