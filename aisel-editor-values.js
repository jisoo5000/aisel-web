(function(root){
 'use strict';
 const aliases={5:4,9:8,11:10};
 function categoryIndex(value){const n=Number(value);return Object.hasOwn(aliases,n)?aliases[n]:n;}
 // Compact editor labels and full material names share one parser. Only a complete
 // list of recognised fiber/amount pairs is formatted; free text stays verbatim.
 const blendFibers = [
  ['P','POLYESTER','poly','폴리','폴리에스터','폴리에스테르'],
  ['A','ACRYLIC','아크릴','아크릴릭'],
  ['N','NYLON','나일론'],
  ['W','WOOL','울','모'],
  ['SP','SPANDEX','polyurethane','elastane','스판','스판덱스','폴리우레탄'],
  ['C','COTTON','cot','면','코튼'],
  ['R','RAYON','레이온'],
  ['L','LINEN','린넨','리넨'],
  ['TENCEL','TENCEL','텐셀']
 ];
 const koreanFiberNames={P:'폴리에스터',A:'아크릴',N:'나일론',W:'울',SP:'스판덱스',C:'면',R:'레이온',L:'린넨',TENCEL:'텐셀'};
 const blendNames = new Map();
 for(const [short,name,...aliases] of blendFibers){
  for(const alias of [short,name,...aliases])blendNames.set(alias.toLowerCase(),{short,name});
 }
 // Keep the catalog's existing vocabulary when reading previously registered data.
 const editorOnlyAliases=new Set(['a','l','모','아크릴릭','리넨','폴리에스테르']);
 const catalogAliases=new Set(['sp','tencel','텐셀','t']);
 const blendPattern = [...blendNames.keys(),'t'].sort((a,b)=>b.length-a.length).join('|');
 function formatBlend(value,style,code){
  const source=String(value??'').trim();
  if(!source)return '';
  const tokens=new RegExp('('+blendPattern+')\\s*(\\d+(?:\\.\\d+)?)\\s*%?','igy');
  const parts=[];
  let total=0,offset=0;
  while(offset<source.length){
   tokens.lastIndex=offset;
   const pair=tokens.exec(source);
   if(!pair)return value;
   const alias=pair[1].toLowerCase(),amount=pair[2],percent=Number(amount);
   if((style==='full'||style==='catalog')&&editorOnlyAliases.has(alias))return value;
   if(style==='full'&&catalogAliases.has(alias))return value;
   // This workorder's supplier specifically confirmed that T stands for Tencel.
   const fiber=alias==='t'&&code==='AS-26F-PT-042'?blendNames.get('tencel'):blendNames.get(alias);
   if(!fiber||percent<=0||percent>100)return value;
   const short=fiber.short==='TENCEL'&&code==='AS-26F-PT-042'?'T':fiber.short;
   const name=style==='korean'?koreanFiberNames[fiber.short]:fiber.name;
   parts.push(style==='editor'?short+amount:name+' '+amount+'%');
   total+=percent;
   offset=tokens.lastIndex;
   const separator=source.slice(offset).match(/^[\s/,+·]+/);
   if(separator){
    offset+=separator[0].length;
    if(offset===source.length&&/[\/,+·]/.test(separator[0]))return value;
   }
  }
  if((style==='catalog'||style==='full')&&Math.abs(total-100)>=0.01)return value;
  if(style==='korean')return parts.join(' · ');
  return parts.join(style==='catalog'?', ':' ');
 }
 function blend(value){return formatBlend(value,'full');}
 function catalogBlend(value,code){return formatBlend(value,code?'catalog':'full',code);}
 function editorBlend(value,code){return formatBlend(value,'editor',code);}
 function koreanBlend(value,code){return formatBlend(value,'korean',code);}
 function storedBlend(value,previous,code){
  const original=String(previous??'');
  if(editorBlend(value,code)===editorBlend(original,code))return original;
  return formatBlend(value,'stored',code);
 }
 // Workroom shorthand is normalized only when both stripe colors are explicit.
 const stripeAliases={아이보리:'아이보리',아이:'아이보리',아:'아이보리',ivory:'아이보리',검정:'검정',블랙:'검정',검:'검정',black:'검정',화이트:'화이트',흰색:'화이트',흰:'화이트',white:'화이트',크림:'크림',cream:'크림',베이지:'베이지',베:'베이지',beige:'베이지',네이비:'네이비',곤색:'네이비',곤:'네이비',navy:'네이비',딥네이비:'딥 네이비',그레이:'그레이',회색:'그레이',gray:'그레이',grey:'그레이',차콜:'차콜',먹색:'차콜',charcoal:'차콜',블루:'블루',blue:'블루',핑크:'핑크',pink:'핑크',브라운:'브라운',brown:'브라운'};
 function stripeColors(value){
  const s=String(value||'').trim();
  const prefix=/^(?:스트라이프|줄무늬|striped|stripes|stripe|st)[\s·/,_+-]*(.+)$/i;
  const suffix=/^(.+?)[\s·/,_+-]*(?:스트라이프|줄무늬|striped|stripes|stripe|st)$/i;
  const match=s.match(prefix)||s.match(suffix);if(!match)return null;
  const body=match[1].trim().toLowerCase(),parts=body.split(/[\s·/,_+&-]+/).filter(Boolean);
  let result=parts.length===2&&parts.every(x=>Object.hasOwn(stripeAliases,x))?parts.map(x=>stripeAliases[x]):null;
  if(!result){const compact=body.replace(/[\s·/,_+&-]+/g,'');for(const a of Object.keys(stripeAliases).sort((a,b)=>b.length-a.length)){if(!compact.startsWith(a))continue;const b=compact.slice(a.length);if(Object.hasOwn(stripeAliases,b)){result=[stripeAliases[a],stripeAliases[b]];break;}}}
  if(!result||result[0]===result[1])return null;
  if(result.includes('아이보리')&&result.includes('검정'))return ['아이보리','검정'];
  return result;
 }
 function color(value){const s=String(value||'').trim(),stripe=stripeColors(s);return stripe?stripe.join('·')+' 스트라이프':s;}
 function validCode(value){return /^AS-\d{2}[A-Z]{1,2}-(?:BL|SH|HT|LT|SL|KT|KN|CD|OP|SK|WSK|PT|CP|DN|JK|CT|VT|SET|OPS|SC)-\d{3,6}$/.test(value)&&Number(value.split('-').at(-1))>0;}
  const previousMainParts_=["어깨","가슴","허리","엉덩이","목둘레","밑단둘레","암홀","소매길이","소매밑단","앞밑위","뒷밑위","총기장","목넓이","목깊이","끈길이"];
  const previousEditorParts_=["총기장","어깨","가슴","허리","소매길이","끈길이","암홀","소매밑단","엉덩이","밑단둘레","앞밑위","뒷밑위","목둘레","목넓이","목깊이"];
  const defaultMeasureParts=["총기장","허리","엉덩이","앞밑위","뒷밑위","밑단둘레","어깨","가슴","암홀","소매길이","소매밑단","목둘레","목넓이","목깊이","끈길이"];
  function orderedMeasureRows(st,legacySpecParts_){
    const defaults=()=>defaultMeasureParts.map(part=>({part,values:[]}));
    if(!Array.isArray(st.sizeSpec))return defaults();
    const rows=st.sizeSpec.map(r=>({part:r?.part||"",values:r?.values||[]}));
    // Upgrade only a recognizable template. Keep each measurement with its original label.
    const startsWith=parts=>parts.every((part,i)=>rows[i]?.part===part);
    for(const template of [previousMainParts_,previousEditorParts_]){
      if(startsWith(template))return defaultMeasureParts.map(part=>rows[template.indexOf(part)]).concat(rows.slice(template.length));
    }
    const aliases={"총장":"총기장","어깨단면":"어깨","가슴단면":"가슴","허리단면":"허리","소매기장":"소매길이","엉덩이단면":"엉덩이","앞미디":"앞밑위","뒷미디":"뒷밑위"};
    const rank=row=>{const name=row.part.replace(/\s/g,'');const index=defaultMeasureParts.indexOf(aliases[name]||name);return index<0?100:index;};
    if(!startsWith(legacySpecParts_))return rows.sort((a,b)=>rank(a)-rank(b));
    const standard=rows.slice(0,legacySpecParts_.length),custom=rows.slice(legacySpecParts_.length);
    if(standard.every(r=>!r.values.some(v=>String(v??"").trim()))){
      const customNames=new Set(custom.map(r=>r.part));
      return defaults().filter(r=>!customNames.has(r.part)).concat(custom);
    }

    const strap=custom.find(row=>row.part.replace(/\s/g,"")==="끈길이");
    standard.push(strap||{part:"끈길이",values:[]});
    return standard.sort((a,b)=>rank(a)-rank(b)).concat(custom.filter(row=>row!==strap));
  }
 // Displayed measurements and the saved Cafe24 option use the same spelling.
 function catalogSizeLabel(value){
  if(typeof value!=='string')return value;
  const key=value.trim().replace(/\s/g,'').toUpperCase();
  return ({'1':'1(S M)','1번':'1(S M)','1(SM)':'1(S M)','2':'2(L XL)','2번':'2(L XL)','2(LXL)':'2(L XL)'}[key]||value);
 }
 function catalogSizePatch(cols){
  if(!Array.isArray(cols))return null;
  const labels=cols.map(catalogSizeLabel);
  return labels.some((name,i)=>name!==cols[i])?labels:null;
 }
 const api={catalogSizeLabel,catalogSizePatch,categoryIndex,blend,catalogBlend,editorBlend,koreanBlend,storedBlend,color,stripeColors,validCode,orderedMeasureRows,defaultMeasureParts,navy:'#2F3B52'};root.AiselEditorValues=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis);

(function (root) {
  'use strict';
  const valid = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  function overrides(records, names) {
    const selected = new Set(names);
    return new Map((Array.isArray(records) ? records : [])
      .filter(item => item && item.custom === true && selected.has(item.name) && valid(item.hex))
      .map(item => [item.name, item.hex.toUpperCase()]));
  }
  function serialize(names, custom, lookup) {
    if (!names.some(name => custom.has(name))) return null;
    return names.flatMap(name => {
      const hex = custom.get(name) || lookup(name)?.hex;
      return valid(hex) ? [{name, hex: hex.toUpperCase(), custom: custom.has(name)}] : [];
    });
  }
  let dialog;
  function close() {
    if (!dialog) return;
    if (dialog.open) dialog.close();
    dialog.remove();
    dialog = null;
  }
  function hslHex(hue, saturation, lightness) {
    const a = saturation * Math.min(lightness, 1 - lightness);
    const channel = offset => {
      const k = (offset + hue / 30) % 12;
      const value = lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(255 * value).toString(16).padStart(2, '0');
    };
    return ('#' + [0, 8, 4].map(channel).join('')).toUpperCase();
  }
  const hues = [198, 220, 255, 285, 325, 2, 23, 39, 49, 60, 74, 96];
  const tones = [.12, .2, .29, .38, .48, .6, .72, .83, .92];
  function open(name, current, onPick, familyNames, colorFor) {
    close();
    const d = root.document;
    function element(tag, css, text) {
      const el = d.createElement(tag);
      if (css) el.style.cssText = css;
      if (text) el.textContent = text;
      return el;
    }
    function button(text, action) {
      const el = element('button', '', text);
      el.type = 'button';
      el.addEventListener('click', action);
      return el;
    }
    const box = dialog = element('dialog', '');
    box.className = 'aisel-swatch-picker';
    const style = d.createElement('style');
    style.textContent = `
      dialog.aisel-swatch-picker {
        box-sizing:border-box; width:min(94vw,410px); max-height:92dvh; overflow:auto;
        margin:auto; padding:16px; border:1px solid #e1d7da; border-radius:12px;
        background:white; color:#342c30; font:14px/1.45 system-ui,sans-serif;
        box-shadow:0 8px 36px #3b283321;
      }
      .aisel-swatch-picker::backdrop { background:#33272d36; }
      .aisel-swatch-picker .swatch-heading { display:flex; align-items:center; justify-content:space-between; gap:12px; }
      .aisel-swatch-picker .swatch-heading strong { font-size:16px; }
      .aisel-swatch-picker .swatch-action, .aisel-swatch-picker .swatch-names button {
        box-sizing:border-box; cursor:pointer; font:inherit; border-radius:6px;
      }
      .aisel-swatch-picker .swatch-close { flex:none; min-height:36px; padding:4px 10px; color:#695861; border:1px solid #e4dce0; background:white; }
      .aisel-swatch-picker .swatch-names { margin:12px 0 0; padding:10px; border-radius:8px; background:#faf6f7; }
      .aisel-swatch-picker .swatch-names-label { display:block; margin-bottom:7px; font-size:12px; font-weight:600; color:#69565f; }
      .aisel-swatch-picker .swatch-name-options { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:5px; }
      .aisel-swatch-picker .swatch-names button { min-width:0; min-height:36px; padding:4px; border:1px solid #e2d9dd; background:white; color:#51464b; font-size:13px; }
      .aisel-swatch-picker .swatch-names button[aria-pressed="true"] { border-color:#a67587; background:#f2e3e9; color:#553b46; font-weight:650; }
      .aisel-swatch-picker .swatch-save {
        margin-left:auto; min-height:36px; min-width:56px; padding:4px 12px;
        border:1px solid #d7c0c8; border-radius:4px; background:#f6ecef; color:#443e40;
        font:600 13px/18px var(--aisel-font,system-ui,sans-serif);
      }
      @media (hover:hover) {
        .aisel-swatch-picker .swatch-save:enabled:hover { background:#f2e3e9; }
      }
      .aisel-swatch-picker .swatch-save:enabled:active { background:#ead8df; }
      .aisel-swatch-picker .swatch-save:disabled { opacity:.45; cursor:default; }
      .aisel-swatch-picker :is(button,input,[tabindex]):focus-visible { outline:2px solid #86596c; outline-offset:2px; }
    `;
    box.append(style);
    let chosenName = name;
    const title = element('strong', '', name + ' 색상 선택');
    box.setAttribute('aria-label', title.textContent);
    const header = element('div');
    header.className = 'swatch-heading';
    const closeButton = button('닫기', close);
    closeButton.className = 'swatch-action swatch-close';
    header.append(title, closeButton);
    box.append(header);
    if (familyNames?.length > 1) {
      const names = element('div');
      names.className = 'swatch-names';
      names.setAttribute('role','group');
      names.setAttribute('aria-label','판매 색상명');
      const label = element('span', '', '판매 색상명');
      label.className = 'swatch-names-label';
      const options = element('div');
      options.className = 'swatch-name-options';
      names.append(label, options);
      function markNames() {
        for (const option of names.querySelectorAll('button')) {
          const selected = option.textContent === chosenName;
          option.setAttribute('aria-pressed',String(selected));
        }
      }
      for (const value of familyNames) {
        const option = button(value, () => {
          if (chosenName === value) return;
          chosenName = value;
          title.textContent = value + ' 색상 선택';
          box.setAttribute('aria-label', title.textContent);
          setColor(colorFor(value));
          markNames();
        });
        options.append(option);
      }
      markNames();
      box.append(names);
    }
    const tabs = element('div', 'display:flex;gap:3px;margin:12px 0 8px;padding:3px;background:#f5eff1;border-radius:8px');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', '색상 선택 방식');
    const grid = element('div', 'display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-template-rows:repeat(10,1fr);overflow:hidden');
    const spectrum = element('div', 'position:relative;touch-action:none;cursor:crosshair;overflow:hidden;background:linear-gradient(to right,#fff,transparent 50%,#000),linear-gradient(to bottom,red,#ff0,#0f0,#0ff,#00f,#f0f,red)');
    const marker = element('span', 'position:absolute;width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 0 0 1px #292929;transform:translate(-50%,-50%);pointer-events:none');
    spectrum.append(marker);
    spectrum.tabIndex = 0;
    spectrum.setAttribute('aria-label', '스펙트럼 색상 선택. 방향키로 밝기와 색조 조절');
    const panels = [grid, spectrum];
    const names = ['격자', '스펙트럼'];
    const switches = names.map((caption, index) => {
      const tab = button(caption, () => show(index));
      tab.id = 'swatch-tab-' + index;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', 'swatch-panel-' + index);
      tab.style.cssText = 'flex:1;min-height:32px;padding:2px 8px;border:0;border-radius:6px;font:inherit;color:#55464d;cursor:pointer';
      tab.onkeydown = event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index;
        show(next);
        switches[next].focus();
      };
      const panel = panels[index];
      panel.id = 'swatch-panel-' + index;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.style.cssText += ';box-sizing:border-box;width:100%;height:clamp(140px,min(69vw,36dvh),275px);border-radius:8px;border:1px solid #0002';
      tabs.append(tab);
      return tab;
    });
    function show(index) {
      panels.forEach((panel, i) => {
        panel.style.display = i !== index ? 'none' : i === 0 ? 'grid' : 'block';
        switches[i].tabIndex = i === index ? 0 : -1;
        switches[i].setAttribute('aria-selected', String(i === index));
        switches[i].style.background = i === index ? 'white' : 'transparent';
      });
    }
    const controls = element('div', 'display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:12px');
    const preview = element('span', 'width:24px;height:24px;border-radius:5px;border:1px solid #0003');
    const code = element('input', 'width:82px;min-width:0;padding:4px 6px;font:13px/1.4 ui-monospace,monospace');
    code.setAttribute('aria-label', '컬러 웹코드');
    code.maxLength = 7;
    code.spellcheck = false;
    const save = button('저장', () => {
      if (!valid(code.value)) return;
      const value = code.value.toUpperCase();
      close();
      onPick(value, chosenName);
    });
    save.className = 'swatch-action swatch-save';
    controls.append(preview, code, save);
    let point = {x:.5, y:0};
    function setColor(value, position) {
      current = valid(value) ? value.toUpperCase() : '#808080';
      code.value = current;
      save.disabled = false;
      code.removeAttribute('aria-invalid');
      preview.style.backgroundColor = current;
      for (const tile of grid.children) {
        const chosen = tile.dataset.hex === current;
        tile.setAttribute('aria-pressed', String(chosen));
        tile.style.boxShadow = chosen ? 'inset 0 0 0 2px white,inset 0 0 0 4px #222' : '';
      }
      if (position) point = position;
      marker.hidden = !position;
      marker.style.left = (point.x * 100) + '%';
      marker.style.top = (point.y * 100) + '%';
    }
    code.addEventListener('input', () => {
      const value = code.value.startsWith('#') ? code.value : '#' + code.value;
      if (valid(value)) setColor(value);
      else { save.disabled = true; code.setAttribute('aria-invalid', 'true'); }
    });
    for (let row = 0; row <= tones.length; row++) {
      for (let col = 0; col < hues.length; col++) {
        const value = !row ? hslHex(0, 0, 1 - col / (hues.length - 1)) : hslHex(hues[col], .81, tones[row - 1]);
        const tile = button('', () => setColor(value));
        tile.setAttribute('aria-label', (row + 1) + '행 ' + (col + 1) + '열 색상');
        tile.dataset.hex = value;
        tile.style.cssText = 'box-sizing:border-box;width:100%;height:100%;min-width:0;min-height:0;margin:0;padding:0;border:0;border-radius:0;cursor:pointer;background:' + value;
        grid.append(tile);
      }
    }
    const clamp = n => Math.max(0, Math.min(1, n));
    function sample(x, y) {
      x = clamp(x); y = clamp(y);
      setColor(hslHex((360*y)%360, 1, 1-x), {x,y});
    }
    function sampleEvent(event) {
      const rect = spectrum.getBoundingClientRect();
      sample((event.clientX-rect.left)/rect.width, (event.clientY-rect.top)/rect.height);
    }
    spectrum.onpointerdown = event => {
      if (!event.isPrimary || event.button !== 0) return;
      spectrum.setPointerCapture(event.pointerId);
      sampleEvent(event);
    };
    spectrum.onpointermove = event => {
      if (spectrum.hasPointerCapture(event.pointerId)) sampleEvent(event);
    };
    spectrum.onkeydown = event => {
      const steps = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      if (!Object.hasOwn(steps, event.key)) return;
      event.preventDefault();
      const [dx,dy] = steps[event.key], step = event.shiftKey ? .05 : .005;
      sample(point.x + dx*step, point.y + dy*step);
    };
    box.append(tabs, grid, spectrum, controls);
    show(0);
    setColor(current);
    box.addEventListener('close', () => {
      box.remove();
      if (dialog === box) dialog = null;
    }, {once:true});
    d.body.append(box);
    box.showModal();
  }
  root.AiselProductSwatches = {overrides, serialize, open, close};
})(typeof window === 'object' ? window : globalThis);
