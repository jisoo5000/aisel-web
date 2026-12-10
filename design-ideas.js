/* Staff workorder entry. Idea records and revisions are supplied by the authenticated service. */
(function (root) {
  'use strict';
  if (document.documentElement.dataset.appEdition !== 'staff') return;
  const pane=document.createElement('section');
  pane.id='designIdeasView';pane.hidden=true;pane.className='gallery noprint';
  pane.setAttribute('aria-label','디자인 회의');
  document.getElementById('galleryView').after(pane);
  const el=(tag,value,cls)=>{const node=document.createElement(tag);if(value!=null)node.textContent=value;if(cls)node.className=cls;return node;};
  const button=(label,handler,cls='btn ghost')=>{const b=el('button',label,cls);b.type='button';b.onclick=handler;return b;};
  const message=el('div',null,'idea-status');message.setAttribute('role','status');
  const content=el('div');pane.append(message,content);
  let generation=0,user='',editor=null,stamp=null,pending=null,dirty=false,revision=0,photo='',fileBusy=false;
  let entries=[],roster=[],search='',filter='';
  const activeUser=()=>root.AiselAccess?.session?.uid||'';
  const current=t=>root.AiselAccess?.isOwner===true&&!pane.hidden&&generation===t&&user===activeUser();
  function clear(){
    ++generation;user='';editor=null;stamp=null;pending=null;dirty=false;revision=0;photo='';fileBusy=false;
    entries=[];roster=[];search='';filter='';content.replaceChildren();message.textContent='';pane.hidden=true;
  }
  root.addEventListener('aisel-session-change',clear);
  root.addEventListener('aisel-access-change',()=>{if(user&&(user!==activeUser()||!root.AiselAccess?.isOwner))clear();});
  root.addEventListener('beforeunload',event=>{if(dirty||pending||fileBusy){event.preventDefault();event.returnValue='';}});
  function report(err){message.textContent=String(err?.message||'연결을 확인하고 다시 시도해 주세요.');}
  function list(){
    editor=null;stamp=null;dirty=false;photo='';fileBusy=false;revision=0;message.textContent='';
    const bar=el('div',null,'gallery-head');
    const query=el('input');query.type='search';query.placeholder='검색';query.setAttribute('aria-label','검색');query.value=search;
    const who=el('select');who.setAttribute('aria-label','담당 디자이너 필터');
    who.add(new Option('담당자 전체',''));who.add(new Option('미배정','__none__'));
    for(const name of new Set(entries.map(r=>r.designer).filter(Boolean)))who.add(new Option(name,name));
    if([...who.options].some(o=>o.value===filter))who.value=filter;else filter='';
    const cards=el('div',null,'gallery-grid');cards.setAttribute('aria-label','만들고 싶은 디자인 목록');
    function render(){
      const needle=search.trim().toLocaleLowerCase();
      cards.replaceChildren();
      if(root.AiselAccess.isOwner)cards.append(button('＋ 새 디자인',()=>edit({id:crypto.randomUUID(),revision:0,sheet:{}},true),'newcard'));
      for(const item of entries){
        if(filter==='__none__'&&item.designer||filter&&filter!=='__none__'&&filter!==item.designer)continue;
        if(needle&&![item.name,item.category,item.designer].some(t=>String(t||'').toLocaleLowerCase().includes(needle)))continue;
        const card=button('',()=>open(item.id),'gcard');
        if(item.thumbnail){const img=el('img');img.alt='';img.loading='lazy';img.src=item.thumbnail;card.append(img);}
        card.append(el('strong',item.name||'이름 없는 디자인'),el('small',item.designer||'미배정'));
        cards.append(card);
      }
      if(!entries.length)cards.append(el('p','아직 등록된 디자인이 없습니다.'));
    }
    query.oninput=()=>{search=query.value;render();};who.onchange=()=>{filter=who.value;render();};
    bar.append(query,who);content.replaceChildren(bar,cards);render();
  }
  function edit(record,canEdit){
    stamp=record;revision=0;dirty=false;photo=record.photo||'';message.textContent='';
    const actions=el('div',null,'gallery-head'),host=el('div'),t=generation;
    actions.append(button('저장',()=>save()),button('목록',async()=>{if(await canLeave()&&current(t))await show();}));
    const cancel=button('수정 취소',async()=>{
      if(pending||fileBusy)return;
      if(dirty&&!root.confirm('저장하지 않은 수정을 취소할까요?'))return;
      dirty=false;
      if(current(t))await show();
    });
    actions.append(cancel);
    content.replaceChildren(actions,host);
    const sheet=root.AiselDesignIdeaSheet.mount(host,{designers:roster.map(d=>d.name),canAssign:root.AiselAccess.isOwner,
      editable:canEdit,onChange:()=>{dirty=true;++revision;message.textContent='미저장';}});
    editor=sheet;sheet.load(record.sheet||{});
    const img=el('img');img.alt='디자인 레퍼런스 또는 도식화';img.hidden=!photo;if(photo)img.src=photo;
    const upload=el('input');upload.type='file';upload.accept='image/*';upload.hidden=true;upload.setAttribute('aria-label','사진 파일');
    const choose=button('사진',()=>upload.click());choose.disabled=!canEdit;
    upload.onchange=async()=>{
      const file=upload.files[0];if(!file)return;
      const tag=stamp;fileBusy=true;choose.disabled=true;
      try{
        const result=await imageData(file);
        if(!current(t)||stamp!==tag)return;
        photo=result.photo;record.thumbnail=result.thumbnail;img.src=photo;img.hidden=false;dirty=true;++revision;message.textContent='미저장';
      }catch(e){if(current(t)&&stamp===tag)report(e);}
      finally{if(current(t)&&stamp===tag){fileBusy=false;choose.disabled=!canEdit;upload.value='';}}
    };
    sheet.photoHost.append(img,choose,upload);
    actions.firstElementChild.disabled=!canEdit;
  }
  async function imageData(file){
    const url=URL.createObjectURL(file),image=new Image();
    try{
      image.src=url;await image.decode();
      const scale=Math.min(1,1400/Math.max(image.width,image.height)),canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
      const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const photo=canvas.toDataURL('image/jpeg',0.82);
      const ratio=Math.min(1,180/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
      return {photo,thumbnail:canvas.toDataURL('image/jpeg',0.65)};
    }catch{throw Error('사진을 열 수 없습니다. JPG 또는 PNG 파일을 선택해 주세요.');}
    finally{URL.revokeObjectURL(url);}
  }
  function save(){
    if(pending)return pending;
    if(fileBusy){message.textContent='사진을 읽고 있습니다.';return Promise.resolve(false);}
    if(!editor||!dirty)return Promise.resolve(true);
    const t=generation,record=stamp,version=revision,sheet=editor.getValue();
    if(!sheet.name.trim()){message.textContent='품명을 입력해 주세요.';return Promise.resolve(false);}
    const selected=roster.find(person=>person.name===sheet.designer);
    const assignmentChanged=sheet.designer!==(record.sheet?.designer||'');
    if(assignmentChanged&&sheet.designer&&!selected){message.textContent='담당 디자이너를 목록에서 다시 선택해 주세요.';return Promise.resolve(false);}
    const op={id:record.id,expectedRevision:record.revision,sheet,photo,thumbnail:record.thumbnail||''};
    const key=JSON.stringify(op);
    if(record._requestKey!==key){record._requestKey=key;record._requestId=crypto.randomUUID();}
    op.requestId=record._requestId;
    message.textContent='저장 중…';
    const task=root.AiselAccess.request('saveDesignIdea',op).then(result=>{
      if(!current(t)||stamp!==record)return false;
      record.revision=result.revision;record.sheet=sheet;record._requestKey='';dirty=revision!==version;
      message.textContent=dirty?'새 변경사항이 있습니다.':'저장됨';return !dirty;
    }).catch(err=>{if(current(t))report(err);return false;});
    pending=task;task.finally(()=>{if(pending===task)pending=null;});return task;
  }
  async function canLeave(){return pending?await pending:!fileBusy&&(!dirty||await save());}
  async function open(id){
    if(!await canLeave())return false;
    const t=++generation;message.textContent='불러오는 중…';
    try{const result=await root.AiselAccess.request('getDesignIdea',{id});if(!current(t))return false;edit(result.item,result.canEdit);return true;}
    catch(e){if(current(t))report(e);return false;}
  }
  async function show(){
    if(!root.AiselAccess?.isOwner){clear();return false;}
    if(!await canLeave())return false;
    const t=++generation;user=activeUser();editor=null;stamp=null;dirty=false;fileBusy=false;
    content.replaceChildren();pane.hidden=false;message.textContent='디자인 목록을 불러오는 중…';
    try{
      const res=await root.AiselAccess.request('listDesignIdeas');
      if(!current(t))return false;
      entries=res.items||[];roster=res.designers||[];list();return true;
    }catch(e){if(current(t)){report(e);content.replaceChildren(button('다시 시도',show));}return false;}
  }
  root.AiselDesignIdeas={show,hide:clear,canLeave};
})(window);
