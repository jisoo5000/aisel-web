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
  const amGallery=action('회의 메모',()=>picker());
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
  function picker(){
    if(!allowed()||!isViewVisible_('galleryView'))return;
    const {body,seq,foot}=shell('회의 메모','pick');
    const search=input('search','','제품명 · 이전 이름 · 공장 · 품번');
    search.setAttribute('aria-label','회의 제품 검색');
    const list=element('div',undefined,'am-list'),title=element('h3','예정 · 최근 작업지시서');
    body.append(search,title,list);
    const fresh=action('＋ 신규 제품',()=>{
      if(seq!==token||!allowed()||liveUid()!==sessionId||!isViewVisible_('galleryView'))return;
      dismiss();byId('galleryNewWorkorder').click();
      if(isViewVisible_('editorView')&&formDraft_&&codePending_)editor();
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
          if(uid===liveUid()&&formDraft_?.id===row.id&&!currentCode&&canEdit())editor();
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
          if(adapter.ready()&&editorContentBaseline_)editor();
          else{
            const ready=e=>{
              if(e.detail?.code!==code)return;
              window.removeEventListener('aisel-workorder-loaded',ready);
              queueMicrotask(()=>{if(id===token&&uid===liveUid()&&currentCode===code&&permittedCode(code)&&canEdit())editor();});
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

  function quantityFields(body){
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
      if(item.note)article.append(element('p',item.note));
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
  function editor(){
    if(!canEdit()){window.alert('작업지시서를 불러온 뒤 다시 눌러주세요.');return;}
    const {body,foot,error,seq}=shell('회의 메모','edit');
    const code=currentCode||'',draftId=formDraft_?.id||'',log=meetingJournal_;
    const original=clean(pumInput.value),factoryField=byId('factory'),notes=byId('meetingNotes');
    const originalFactory=clean(factoryField.value),originalNotes=notes.value;
    const author=clean(byId('designer').value)||clean(window.AiselAccess.defaultDesigner?.())||clean(window.AiselAccess.session.displayName);
    const meta=element('div',undefined,'am-duo am-meta'),date=input('date',today());
    meta.append(field('회의일',date),field('담당자',element('span',author||'미정','am-link')));
    const name=input('text',original,'회의에서 부른 이름'),factory=input('text',originalFactory,'미정 가능');
    name.maxLength=180;factory.maxLength=100;
    const pair=element('div',undefined,'am-duo');pair.append(field('제품명',name),field('공장',factory));
    const link=element('small');
    function explain(){
      link.textContent=code?code+(original&&clean(name.value)!==original?'  ·  기존 제품명 ‘'+original+'’ 유지 · 두 이름으로 검색 가능':''):'이 기기에 초안으로 저장됩니다. 품번에서 카테고리를 선택하면 팀에 공유됩니다.';
    }
    name.addEventListener('input',explain);explain();
    const note=element('textarea');note.rows=3;note.placeholder='예) 배 쪽에 남는 분량 줄이기';note.maxLength=4000;
    body.append(meta,pair,link,field('수정사항',note),element('small','수정사항은 날짜와 함께 작업지시서에 추가되며 공장용 인쇄물에 표시될 수 있습니다.'));
    const quantities=initialOrderLocked_()||window.AiselProductionFlow?.reorderFor(currentCode)?()=>({total:0,transfer:false}):quantityFields(body);
    historyBlock(body,log);
    const context=()=>seq===token&&sessionId===liveUid()&&(currentCode||'')===code&&(formDraft_?.id||'')===draftId&&canEdit();
    const saveButton=action(code?'메모 저장':'초안 저장',async()=>{
      if(busy||seq!==token)return;
      error.textContent='';
      try{
        if(!context()||statusChanging_||nameSaveFlight_||initialCreationWrite_&&initialCreationRef_===woRef&&newOrderMode_)throw Error('작업지시서가 변경 중입니다. 저장이 끝난 후 다시 눌러주세요.');
        if(log?.revision!==meetingJournal_?.revision||original!==clean(pumInput.value)||originalFactory!==clean(factoryField.value)||originalNotes!==notes.value)throw Error('다른 곳에서 수정됐습니다. 작성한 내용을 복사하고 최신 작업지시서를 다시 열어주세요.');
        if(!date.value||!date.validity.valid)throw Error('회의일을 확인해 주세요.');
        if(!clean(name.value)){name.focus();throw Error('제품명을 입력해 주세요.');}
        if(!clean(factory.value)){factory.focus();throw Error('공장을 입력해 주세요. 정해지지 않았다면 미정으로 적어주세요.');}
        const qty=quantities(),id=crypto.randomUUID();
        const item={id,at:Date.now(),date:date.value,name:clean(name.value),author,writerUid:sessionId,factory:clean(factory.value),note:clean(note.value),...qty};
        const previous=historyOf(log)[0];
        if(!code&&!log&&Object.entries(allWorkOrders).some(([key,record])=>permittedCode(key)&&norm(record?.pumMyeong)===norm(item.name))&&
          !window.confirm('같은 이름의 작업지시서가 있습니다. 별도 제품으로 새 초안을 저장할까요?'))return;
        if(previous&&['date','name','factory','author','note','total','preset'].every(k=>previous[k]===item[k])&&JSON.stringify(previous.lines||[])===JSON.stringify(item.lines||[]))throw Error('같은 메모가 이미 저장돼 있습니다.');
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
        dismiss();summary();
      }catch(e){error.textContent=e.message||'메모를 저장하지 못했습니다.';}
      finally{if(seq===token){busy=false;saveButton.disabled=false;saveButton.textContent=code?'메모 저장':'초안 저장';}}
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
