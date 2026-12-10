(function(root){
 'use strict';
 function parse(raw){try{const data=JSON.parse(raw||'{}');return {...(data.sampleColor?{sampleColor:String(data.sampleColor)}:{}),primaryColor:root.AiselEditorValues?.color(String(data.primaryColor||''))||String(data.primaryColor||''),rows:Array.isArray(data.rows)?data.rows.map(r=>({id:String(r.id||''),...(r.width?{width:String(r.width)}:{}),...(r.sampleColor?{sampleColor:String(r.sampleColor)}:{}),color:root.AiselEditorValues?.color(String(r.color||''))||String(r.color||''),supplier:String(r.supplier||''),name:String(r.name||''),blend:(root.AiselEditorValues?.blend(String(r.blend||''))||String(r.blend||''))})):[]};}catch(_){return null;}}
 function mount({document,getKey,getColors}){
  const base=document.getElementById('fabricSupplierField').closest('.cell'),editor=document.getElementById('editorView');
  base.classList.add('fabric-variant-base');
  const field=document.createElement('input');field.id='fabricVariantsData';field.type='hidden';editor.append(field);
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  const makeRemove=()=>{const button=make('button','fabric-variant-remove ref-icon-btn danger');button.type='button';button.title='삭제';button.innerHTML=document.getElementById('refLinkDelBtn').innerHTML;return button;};
  const add=make('button','fabric-variant-add noprint','+');add.type='button';add.setAttribute('aria-label','컬러별 원단 추가');add.title='컬러별 원단 추가';
  const primary=make('div','fabric-variant-color noprint'),primaryLabel=make('span','fabric-variant-title','원단'),primaryColorLabel=make('span','fabric-variant-color-label','컬러'),primarySelect=make('select');primarySelect.setAttribute('aria-label','기본 원단 컬러');const primaryRemove=makeRemove();primaryRemove.type='button';primaryRemove.setAttribute('aria-label','기본 원단 삭제');primary.append(primaryLabel,primaryColorLabel,primarySelect,primaryRemove,add);base.append(primary);
  const list=make('div','fabric-variant-list noprint'),print=make('div','fabric-variant-print');base.append(list);document.querySelector('#sheet > .detail2 > .cell.mat > .sec-title').after(print);
  let data={primaryColor:'',rows:[]},key='',signature='',invalid=false;
  const published=['staff','owner'].includes(document.documentElement.dataset.appEdition);
  let sampleInput,widthInput;
  const storedWidth=document.getElementById('fabricWidth');
  const examples={supplier:'원단처 예) 레전드',name:'원단명 예) 보카시울니트',width:'예) 58~60인치',blend:'예) P95 SP5',sampleColor:'예) #3 차콜'};
  if(published){
    const supplier=document.getElementById('fabricSupplierField'),name=document.getElementById('fabricNameField'),blend=document.getElementById('blend');
    sampleInput=make('textarea','noprint');sampleInput.id='fabricSampleColor';sampleInput.rows=1;sampleInput.placeholder='예) #3 차콜';
    widthInput=make('input','noprint');widthInput.id='workorderFabricWidth';widthInput.type='text';widthInput.placeholder='58~60';
    for(const [input,key,label] of [[supplier,'supplier','원단처'],[name,'name','원단명'],[widthInput,'width','원단 폭 (인치)'],[blend,'blend','혼용률'],[sampleInput,'sampleColor','샘플 컬러']]){
      input.setAttribute('aria-label',label);input.placeholder=examples[key];
    }
    name.after(widthInput);blend.after(sampleInput);
    widthInput.oninput=()=>{storedWidth.value=widthInput.value;storedWidth.dispatchEvent(new Event('input',{bubbles:true}));};
    storedWidth.addEventListener('input',()=>{widthInput.value=storedWidth.value;});
    sampleInput.oninput=()=>{if(!invalid){data.sampleColor=sampleInput.value;commit();}};
  }
  function options(select,value){select.replaceChildren(new Option('공통',''));for(const color of new Set([...(getColors()||[]),value].filter(Boolean)))select.append(new Option(color,color));select.value=value;}
  function printText(){print.replaceChildren();if(!data.rows.length&&!data.sampleColor)return;print.append(make('strong','','컬러별 원단'),make('div','',[(data.primaryColor||'공통'),document.getElementById('fabricSupplierField').value,document.getElementById('fabricNameField').value,root.workorderOutputBlend_?.()??document.getElementById('blend').value,data.sampleColor].filter(Boolean).join(' · ')));for(const row of data.rows)print.append(make('div','',[(row.color||'공통'),row.supplier,row.name,row.blend,row.sampleColor].filter(Boolean).join(' · ')));}
  function commit(){field.value=JSON.stringify(data);signature=field.value;printText();field.dispatchEvent(new Event('input',{bubbles:true}));}
  function draw(){if(sampleInput){sampleInput.value=data.sampleColor||'';sampleInput.disabled=invalid;}primary.hidden=false;const single=data.rows.length===0;primary.classList.toggle('fabric-single',single);primaryColorLabel.hidden=single;primarySelect.hidden=single;options(primarySelect,data.primaryColor);list.replaceChildren();for(const row of data.rows){const block=make('div','fabric-variant-row'),heading=make('div','fabric-variant-color'),select=make('select'),remove=makeRemove();select.setAttribute('aria-label','추가 원단 컬러');options(select,row.color);select.onfocus=()=>options(select,row.color);select.onchange=()=>{row.color=select.value;commit();};remove.type='button';remove.setAttribute('aria-label','추가 원단 삭제');remove.onclick=()=>{if([row.supplier,row.name,row.blend,row.sampleColor,row.width].some(Boolean)&&!confirm('이 컬러의 원단 정보를 삭제할까요?'))return;data.rows=data.rows.filter(r=>r!==row);commit();draw();};const rowAdd=make('button','fabric-variant-add','+');if(published)rowAdd.textContent='+ 원단 추가';rowAdd.type='button';rowAdd.setAttribute('aria-label','컬러별 원단 추가');rowAdd.disabled=invalid;rowAdd.onclick=addRow;heading.append(make('span','fabric-variant-title','원단'),make('span','fabric-variant-color-label','컬러'),select,remove,rowAdd);block.append(heading);const line=make('div','fabric-variant-fields');for(const [prop,label]of [['supplier','원단처'],['name','원단명'],...(published?[['width','원단 폭 (인치)']]:[]),['blend','혼용률'],...(published?[['sampleColor','샘플 컬러']]:[])]){const input=make(prop==='sampleColor'?'textarea':'input');if(prop==='sampleColor')input.rows=1;else input.type='text';input.value=prop==='blend'?root.AiselEditorValues.editorBlend(row.blend,getKey()):row[prop]||'';input.placeholder=published?examples[prop]:prop==='blend'?'예) P95 SP5':label;input.setAttribute('aria-label','추가 원단 '+label);input.dataset.fabricField=prop;input.oninput=()=>{
      row[prop]=prop==='blend'?root.AiselEditorValues.storedBlend(input.value,row.blend,getKey()):input.value;
      commit();
    };
    if(prop==='blend'){
      let composing=false;
      const showBlend=()=>{if(!composing)input.value=root.AiselEditorValues.editorBlend(input.value,getKey());};
      input.oncompositionstart=()=>{composing=true;};
      input.oncompositionend=()=>{composing=false;if(document.activeElement!==input)showBlend();};
      input.onblur=showBlend;
    }if(published){const wrapper=make('label');wrapper.dataset.property=prop;wrapper.append(input);line.append(wrapper);}else line.append(input);}block.append(line);list.append(block);}printText();}
  primarySelect.onfocus=()=>options(primarySelect,data.primaryColor);primarySelect.onchange=()=>{data.primaryColor=primarySelect.value;commit();};
  function addRow(){if(invalid)return;data.rows.push({id:crypto.randomUUID(),color:'',supplier:'',name:'',blend:''});commit();draw();list.lastElementChild.querySelector('select').focus();}add.onclick=addRow;
  primaryRemove.onclick=()=>{if(invalid)return;const ids=['fabricSupplierField','fabricNameField','blend'];if((ids.some(id=>document.getElementById(id).value.trim())||data.primaryColor||data.sampleColor||(published&&storedWidth.value))&&!root.confirm('이 원단 정보를 삭제할까요?'))return;const next=data.rows.shift();if(widthInput){storedWidth.value=next?.width||'';widthInput.value=storedWidth.value;}data.primaryColor=next?.color||'';if(next?.sampleColor)data.sampleColor=next.sampleColor;else delete data.sampleColor;ids.forEach((id,i)=>{const input=document.getElementById(id);const value=next?.[['supplier','name','blend'][i]]||'';input.value=id==='blend'?root.AiselEditorValues.editorBlend(value,getKey()):value;input.dispatchEvent(new Event('input',{bubbles:true}));});commit();draw();};
  function refresh(){if(widthInput)widthInput.value=storedWidth.value;const nextKey=String(getKey()||''),raw=field.value;if(key===nextKey&&signature===raw)return;key=nextKey;signature=raw;const parsed=parse(raw);invalid=!parsed;add.disabled=invalid;primaryRemove.disabled=invalid;primarySelect.disabled=invalid;if(invalid){data={primaryColor:'',rows:[]};draw();return;}data=parsed;draw();}
  root.addEventListener('beforeprint',printText);draw();return {refresh};
 }
 root.AiselFabricVariants={mount,parse};if(typeof module==='object'&&module.exports)module.exports=root.AiselFabricVariants;
})(typeof window==='object'?window:globalThis);
