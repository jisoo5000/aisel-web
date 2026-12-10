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
   parts.push(style==='editor'?short+amount:fiber.name+' '+amount+'%');
   total+=percent;
   offset=tokens.lastIndex;
   const separator=source.slice(offset).match(/^[\s/,+·]+/);
   if(separator){
    offset+=separator[0].length;
    if(offset===source.length&&/[\/,+·]/.test(separator[0]))return value;
   }
  }
  if((style==='catalog'||style==='full')&&Math.abs(total-100)>=0.01)return value;
  return parts.join(style==='catalog'?', ':' ');
 }
 function blend(value){return formatBlend(value,'full');}
 function catalogBlend(value,code){return formatBlend(value,code?'catalog':'full',code);}
 function editorBlend(value,code){return formatBlend(value,'editor',code);}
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
 const api={catalogSizeLabel,catalogSizePatch,categoryIndex,blend,catalogBlend,editorBlend,storedBlend,color,stripeColors,validCode,orderedMeasureRows,defaultMeasureParts,navy:'#2F3B52'};root.AiselEditorValues=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis);

// Each row runs from light to dark so a fabric can be compared within one hue.
(function (root) {
  'use strict';
  const rows = [
    ['그레이', 'FFFFFF F2F2F1 E0DFDD C3C3C2 A1A1A1 757576 4E5052 202123'],
    ['차콜', 'ECEDEF D3D6D8 B4BBC0 91999F 727C83 56616A 38434D 262C33'],
    ['아이보리·크림', 'FFFCF5 F8F4E9 F0EBDC E9E0CF DCCEB7 CEBC9F B3A083 948169'],
    ['베이지', 'F8EFE4 EEE0D0 DFCCB7 CEB79C B9A185 A18C74 88725D 695747'],
    ['카멜·브라운', 'F5E5D5 E7CDB4 D4AD88 BF946D A67A54 865F42 654531 432F26'],
    ['핑크·로즈', 'FBEDEF F3DCE1 EAC3CF D6A7B7 BD889B A16D7E 845265 613D4D'],
    ['레드·와인', 'FBE4E0 F1C7C1 E49D98 D57A75 C05553 A83C40 82313F 542732'],
    ['옐로·오렌지', 'FFF5D9 FAE8B7 F0D48F EAC16F D9A458 C88B4C AA6939 865132'],
    ['카키·올리브', 'EFF0E0 DFDFC9 C6C6AA AEAF8E 939678 797D60 60664E 434B3A'],
    ['민트·그린', 'E4F1E9 CDE3D6 ADCFBE 8EB6A3 6D9987 517E6D 396253 264539'],
    ['블루·네이비', 'EDF3F8 D6E5F0 B5CDE0 92B2CB 6D91B0 4D708E 344E6A 202D43'],
    ['라벤더·퍼플', 'F3EFF7 E4DAED D1C0DF B7A4CA 9B87B0 806E94 675677 4A3D57'],
    ['블랙', 'F6F5F4 DCDAD9 B9B7B7 908E8F 656365 413F42 19181A 000000'],
    ['그레이지', 'F5F2EE E9E4DD DAD3C8 C8BFB2 B1A799 978D80 766D62 534C45'],
    ['모카', 'F5EAE4 E6D4C8 D7BDAE C1A18E A58574 896B5C 6D5147 483630'],
    ['더스티 핑크', 'F8F0F1 EFDFE2 E0C9D0 CEB0BB B996A3 A17D8C 805D6D 624554'],
    ['코랄', 'FFF0EA FFDBCF F7BCAA ED9D86 DE816C C26858 9C5148 713C37'],
    ['머스터드', 'FAF1D4 EFE2AE E3CD86 D4B75F C19E44 A38335 7D642A 58481F'],
    ['세이지', 'EFF2EB DFE6D8 CBD5C3 B3C0AA 96A58D 7B8A75 5D6D5A 445040'],
    ['포레스트', 'E9F1E9 CDDCCD B0C7AF 8EAA90 6C9073 4F745A 33543E 213D2E'],
    ['청록', 'E4F3F0 C5E4DF A0D0C9 78B7B1 539C98 377F7D 285F60 194546'],
    ['스카이 블루', 'F0F8FC DCEEF8 BFDDEE 9DCAE4 79B1D3 5D94B8 437797 30586F'],
    ['데님', 'EBEFF3 CFDAE4 B0C1D1 91A8BC 6F8BA4 536E87 384F65 223445'],
    ['플럼', 'F4EBF1 E7D6E1 D4BBCC B89BB3 9A7A96 805E7C 64465F 493247']
  ];
  const palette = rows.flatMap(([family, series]) => series.split(' ').map((value, i) => ({
    family, hex: '#' + value, label: family + ' ' + (i + 1)
  })));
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
  function open(name, current, onPick, familyNames, colorFor) {
    close();
    const d = root.document;
    const box = d.createElement('dialog');
    dialog = box;
    box.className = 'aisel-swatch-dialog';
    box.style.cssText = 'box-sizing:border-box;width:min(96vw,410px);max-height:94dvh;overflow:auto;margin:auto;padding:16px;border:1px solid #d6d7d8;border-radius:10px;background:white;color:#26282a;box-shadow:0 8px 45px #0003;font:14px/1.45 system-ui,sans-serif';
    const title = d.createElement('strong');
    title.textContent = name + ' 색상 선택';
    box.setAttribute('aria-label', title.textContent);
    const grid = d.createElement('div');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', '원단 색상 ' + palette.length + '개');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px;margin:8px 0 12px;max-height:min(44dvh,360px);overflow-y:auto;overscroll-behavior:contain;align-content:start';
    const button = (text, action) => {
      const el = d.createElement('button');
      el.type = 'button';
      el.textContent = text;
      el.addEventListener('click', action);
      return el;
    };
    const choices = d.createElement('label');
    let chosenName = name;
    if (familyNames?.length) {
      choices.textContent = '판매 색상명 ';
      const select = d.createElement('select');
      for (const value of familyNames) {
        const option = d.createElement('option');
        option.value = value;
        option.textContent = value;
        select.append(option);
      }
      select.value = name;
      select.addEventListener('change', () => {
        chosenName = select.value;
        current = colorFor(chosenName);
        title.textContent = chosenName + ' 색상 선택';
        box.setAttribute('aria-label', title.textContent);
        input.value = current;
        code.textContent = current.toUpperCase();
        for (const tile of grid.children) mark(tile);
      });
      choices.append(select);
      choices.style.cssText = 'display:block;margin-top:8px';
    }
    function mark(tile) {
      const chosen = tile.dataset.hex === current.toUpperCase();
      tile.setAttribute('aria-pressed', String(chosen));
      tile.style.boxShadow = chosen ? 'inset 0 0 0 2px white,inset 0 0 0 4px #24272a' : '';
    }
    function apply(value) {
      close();
      onPick(value, chosenName);
    }
    const familyFilter = d.createElement('select');
    familyFilter.setAttribute('aria-label', '색상 계열');
    familyFilter.style.cssText = 'display:block;margin-top:8px;min-height:32px;max-width:100%';
    for (const family of ['', ...rows.map(([family]) => family)]) {
      const option = d.createElement('option');
      option.value = family;
      option.textContent = family || '전체 ' + palette.length + '색';
      familyFilter.append(option);
    }
    familyFilter.addEventListener('change', () => {
      for (const tile of grid.children) {
        tile.hidden = !!familyFilter.value && tile.dataset.family !== familyFilter.value;
      }
      grid.scrollTop = 0;
    });
    palette.forEach(({family, hex, label}) => {
      const tile = button('', () => apply(hex));
      tile.title = label + ' · ' + hex;
      tile.setAttribute('aria-label', tile.title);
      tile.dataset.hex = hex;
      tile.dataset.family = family;
      tile.style.cssText = 'min-width:0;width:100%;height:36px;touch-action:manipulation;margin:0;padding:0;border:1px solid #0002;border-radius:3px;cursor:pointer;background:' + hex;
      mark(tile);
      grid.append(tile);
    });
    const controls = d.createElement('div');
    controls.style.cssText = 'display:flex;align-items:center;flex-wrap:wrap;gap:8px';
    const label = d.createElement('label');
    label.style.cssText = 'display:inline-flex;align-items:center;gap:5px';
    label.textContent = '직접 조정';
    const input = d.createElement('input');
    input.type = 'color';
    input.value = valid(current) ? current : '#808080';
    input.style.cssText = 'width:36px;height:32px;padding:1px;cursor:pointer';
    label.append(input);
    const code = d.createElement('output');
    code.style.cssText = 'font:500 12px/1.4 ui-monospace,monospace';
    code.textContent = input.value.toUpperCase();
    input.addEventListener('input', () => {
      current = input.value.toUpperCase();
      code.textContent = current;
      for (const tile of grid.children) mark(tile);
    });
    const applyButton = button('적용', () => apply(input.value.toUpperCase()));
    const cancel = button('닫기', close);
    cancel.style.marginLeft = 'auto';
    controls.append(label, code, applyButton, cancel);
    box.append(title);
    if (familyNames?.length) box.append(choices);
    box.append(familyFilter, grid, controls);
    box.addEventListener('close', () => {
      box.remove();
      if (dialog === box) dialog = null;
    }, {once:true});
    d.body.append(box);
    box.showModal();
  }
  root.AiselProductSwatches = {overrides, serialize, open, close};
})(typeof window === 'object' ? window : globalThis);
