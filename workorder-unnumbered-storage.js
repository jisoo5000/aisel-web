(function(root){
  'use strict';
  let opening;
  function open(){
    if(!opening)opening=new Promise((resolve,reject)=>{
      const req=indexedDB.open('aisel-unnumbered-workorders',1);
      req.onupgradeneeded=()=>{
        req.result.createObjectStore('documents',{keyPath:'id'});
        req.result.createObjectStore('titles',{keyPath:'id'}).createIndex('uid','uid');
      };
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
    }).catch(error=>{opening=null;throw error;});
    return opening;
  }
  async function read(table,index,key){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(table),store=tx.objectStore(table);
      const req=index?store.index(index).getAll(key):store.get(key);
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
  }
  async function change(ctx,values,code,remove=false){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['documents','titles'],'readwrite'),titles=tx.objectStore('titles'),docs=tx.objectStore('documents');
      const req=titles.get(ctx.id);let conflict=false;
      req.onsuccess=()=>{
        const old=req.result;
        if(old&&old.uid!==ctx.uid||(old?.revision||0)!==ctx.revision){conflict=true;tx.abort();return;}
        if(remove){titles.delete(ctx.id);docs.delete(ctx.id);return;}
        const meta={id:ctx.id,uid:ctx.uid,revision:ctx.revision+1,name:String(values.pumMyeong||'').trim()||'품명 미정',season:values.season||'26F',designer:values.designer||'',planned:values.designMeetingPlanned===true,updated:Date.now(),code:code||''};
        if(values.meetingJournal?.id){
          meta.aliases=[...new Set([values.meetingJournal.firstName,...Object.values(values.meetingJournal.entries||{}).map(e=>e.name)])].join(' ');
          meta.factory=values.factory||'';
        }
        titles.put(meta);docs.put({...meta,values});
      };
      tx.oncomplete=()=>{ctx.revision++;resolve();};
      tx.onabort=tx.onerror=()=>reject(Error(conflict?'다른 탭에서 초안이 바뀌었습니다. 목록에서 최신 초안을 다시 열어주세요.':'기기 초안을 저장하지 못했습니다. 저장 공간을 확인해주세요.'));
    });
  }
  root.AiselUnnumberedStorage={list:uid=>read('titles','uid',uid),get:id=>read('documents',null,id),change};
})(window);