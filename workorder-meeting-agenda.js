(function () {
  'use strict';
  const byId=id=>document.getElementById(id);
  const toggle=byId('meetingPlanButton'), adapter=window.AiselEditorAdapter;
  if(!toggle || !adapter) return;
  const allowed=()=>window.AiselAccess?.isOwner===true;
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
  function list(){
    rows.replaceChildren();
    const items=allowed()?window.AiselAgendaRows():[];
    for(const item of items.sort((a,b)=>a.name.localeCompare(b.name,'ko'))){
      const row=document.createElement('li'),meta=document.createElement('small');
      const link=button(item.name,async()=>{
        if(!allowed())return;
        panel.close();await window.AiselUnified.show('editor',{code:item.code});
      });
      meta.textContent=[item.code,item.designer].filter(Boolean).join(' · ');link.append(meta);row.append(link);rows.append(row);
    }
    empty.hidden=items.length>0;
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
  function refresh(){
    const ok=allowed();toggle.hidden=!ok;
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
