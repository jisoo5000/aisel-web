/* Design ideas use the workorder sheet layout. The caller owns persistence and assignment. */
(function (root) {
  'use strict';
  function mount(host, { designers, onChange, editable = true, canAssign = false }) {
    const doc = host.ownerDocument;
    const create = (tag, cls, value) => {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (value !== undefined) el.textContent = value;
      return el;
    };
    const form = create('section', 'sheet design-idea-sheet');
    form.setAttribute('aria-label', '디자인 회의 작성');
    const fields = new Map();
    const grids = new Map();
    let hydrating = false;
    function input(key, label, { multiline = false, options, numeric = false } = {}) {
      const wrap = create('label', 'idea-field');
      const control = create(options ? 'select' : multiline ? 'textarea' : 'input');
      if (numeric) control.inputMode = 'decimal';
      if (options) for (const [value, caption] of options) control.add(new Option(caption, value));
      if (multiline) control.rows = 2;
      control.setAttribute('aria-label', label);
      control.dataset.ideaKey = key;
      fields.set(key, control);
      wrap.append(create('span', 'k', label), control);
      return wrap;
    }
    function section(label) {
      const block = create('section', 'idea-block');
      block.append(create('h3', 'sheet-section-title', label));
      return block;
    }
    function rows(host, key, label, columns, defaults) {
      const scroller = create('div','idea-grid-scroll');
      const table = create('table','idea-table');
      table.setAttribute('aria-label',label);
      const head = table.createTHead().insertRow();
      for (const title of [...columns,'']) head.append(create('th','',title));
      const body = table.createTBody();
      const add = create('button','btn ghost','＋ 항목 추가');
      add.type='button'; add.setAttribute('aria-label',label+' 항목 추가');
      const record = { columns, body, defaults, add, insert };
      function insert(values = []) {
        const row = body.insertRow();
        columns.forEach((title, i) => {
          const cell = row.insertCell(), field = create('input');
          field.setAttribute('aria-label',label+' '+title);
          if (i>0) field.inputMode='decimal';
          field.value=values[i] == null ? '' : String(values[i]);
          field.disabled=!editable;
          cell.append(field);
        });
        const remove = create('button','small-btn','×');
        remove.type='button';remove.disabled=!editable;remove.setAttribute('aria-label',label+' 행 삭제');
        remove.onclick=()=>{row.remove();changed();};
        row.insertCell().append(remove);
      }
      add.onclick=()=>{insert();changed();body.lastElementChild?.querySelector('input')?.focus();};
      add.disabled=!editable; scroller.append(table);host.append(scroller,add);grids.set(key,record);
    }
    const heading=create('div','title-row');
    heading.append(create('h1','','디자인 회의'));form.append(heading);
    const meta=create('div','meta idea-meta');
    const names=[['','미배정'],...Array.from(new Set(designers.filter(Boolean))).map(name=>[name,name])];
    meta.append(input('name','품명'),input('designer','담당 디자이너',{options:names}),input('meetingDate','회의 날짜'),
      input('category','카테고리'),input('factory','공장'),input('reference','레퍼런스 링크'));
    fields.get('meetingDate').type='date';
    form.append(meta);
    const materials=section('원단 및 컬러'), materialFields=create('div','idea-meta');
    materialFields.append(input('fabricSupplier','원단처'),input('fabricName','원단명'),input('fabricWidth','원단 폭 (인치)'),
      input('blend','혼용률'),input('colors','컬러'));materials.append(materialFields);form.append(materials);
    const main=create('div','idea-main'), drawing=section('도식화'),photoHost=create('div','idea-photos');
    drawing.append(photoHost);
    const cost=section('원가계산서');
    rows(cost,'costLines','원가 항목',['항목','단가 (원)','소요량'],[['원단','',''],['밴드','','']]);
    const fixed=create('div','idea-meta');
    fixed.append(input('labor','공임',{numeric:true}),input('finishing','시야게',{numeric:true}),
      input('loss','로스',{numeric:true}),input('salePrice','판매가',{numeric:true}));
    cost.append(fixed);
    const total=create('output','idea-total');cost.append(total);main.append(drawing,cost);form.append(main);
    const notes=section('봉제·재단 주의사항');
    notes.append(input('designNotes','디자인 메모',{multiline:true}),input('construction','봉제·재단·라벨',{multiline:true}),
      input('factoryNotes','공장 전달사항',{multiline:true}),input('yield','요척'),input('trims','부자재'));
    form.append(notes);
    const spec=section('사이즈');
    rows(spec,'sizes','사이즈표',['부위 (cm)','1 (S·M)','2 (L·XL)'],
      ['총기장','허리','엉덩이','앞밑위','뒷밑위','밑단둘레'].map(part=>[part,'','']));
    form.append(spec);
    function values(key) {
      return Array.from(grids.get(key).body.rows,row=>Array.from(row.querySelectorAll('input'),field=>field.value));
    }
    function calculate() {
      const number=value=>Number(String(value).replaceAll(',','').trim())||0;
      const amount=values('costLines').reduce((sum,[,price,quantity])=>sum+number(price)*(quantity.trim()?number(quantity):1),0)
        +['labor','finishing','loss'].reduce((sum,key)=>sum+number(fields.get(key).value),0);
      total.textContent='원가  '+Math.round(amount).toLocaleString('ko-KR')+'원';
    }
    function getValue() {
      return {...Object.fromEntries([...fields].map(([key,control])=>[key,control.value])),
        ...Object.fromEntries([...grids.keys()].map(key=>[key,values(key)]))};
    }
    function changed() {if (!hydrating) {calculate();onChange(getValue());}}
    function load(record={}) {
      hydrating=true;
      try {
        const picker=fields.get('designer');
        for(const option of [...picker.options]) if(option.dataset.historical) option.remove();
        if(record.designer && ![...picker.options].some(o=>o.value===record.designer)){
          const historical=new Option(record.designer,record.designer);historical.dataset.historical='true';picker.add(historical);
        }
        for(const [key,control] of fields){
          control.value=record[key]??'';
          control.disabled=!editable || (key==='designer' && !canAssign);
        }
        for(const [key,grid] of grids){
          grid.body.replaceChildren();
          for(const row of Array.isArray(record[key])?record[key]:grid.defaults)grid.insert(row);
        }
        calculate();
      } finally {hydrating=false;}
    }
    form.addEventListener('input',changed);
    form.addEventListener('change',e=>{if(e.target.tagName==='SELECT'||e.target.type==='date')changed();});
    host.append(form);load();
    return {load,getValue,photoHost,element:form};
  }
  root.AiselDesignIdeaSheet={mount};
})(window);
