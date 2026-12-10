(function (root) {
  'use strict';

  function parse(raw) {
    try {
      const data = JSON.parse(raw || '{}');
      const color = value => root.AiselEditorValues?.color(String(value || '')) || String(value || '');
      const labels = item => ({
        ...(item.title ? {title: String(item.title)} : {}),
        ...(item.sampleColor != null ? {sampleColor: String(item.sampleColor)} : {})
      });
      return {
        ...labels(data),
        primaryColor: color(data.primaryColor),
        rows: Array.isArray(data.rows) ? data.rows.map(row => ({
          id: String(row.id || ''), ...labels(row),
          ...(row.width ? {width: String(row.width)} : {}),
          color: color(row.color), supplier: String(row.supplier || ''), name: String(row.name || ''),
          blend: root.AiselEditorValues?.blend(String(row.blend || '')) || String(row.blend || '')
        })) : []
      };
    } catch (_) { return null; }
  }

  function mount({document, getKey}) {
    const byId = id => document.getElementById(id);
    const supplier = byId('fabricSupplierField'), name = byId('fabricNameField'), blend = byId('blend');
    const base = supplier.closest('.cell'), editor = byId('editorView'), storedWidth = byId('fabricWidth');
    const published = ['staff', 'owner'].includes(document.documentElement.dataset.appEdition);
    const examples = {supplier: '원단처 예) 레전드', name: '원단명 예) 보카시울니트', width: '예) 58~60인치', blend: '예) P95 SP5'};
    const make = (tag, cls, text) => {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      if (text) el.textContent = text;
      return el;
    };
    const field = make('input');
    field.type = 'hidden';
    field.id = 'fabricVariantsData';
    editor.append(field);
    base.classList.add('fabric-variant-base');
    const add = make('button', 'fabric-variant-add noprint', '+');
    add.type = 'button';
    add.title = '원단 추가';
    add.setAttribute('aria-label', '원단 추가');
    const list = make('div', 'fabric-variant-list noprint');
    const print = make('div', 'fabric-variant-print');
    document.querySelector('#sheet > .detail2 > .cell.mat > .sec-title').after(print);
    let data = {primaryColor: '', rows: []}, key = '', signature = '', invalid = false;

    // An older entry can have only a garment color. Keep it readable until a fabric shade is entered.
    const shade = row => row.sampleColor ?? row.primaryColor ?? row.color ?? '';

    function heading(isBase, record, onRemove) {
      const group = make('div', 'fabric-variant-color noprint');
      const fields = make('div', 'fabric-part-fields');
      function entry(key, caption, placeholder) {
        const label = make('label', 'fabric-part-label'), input = make('input', 'fabric-part-input');
        label.append(make('span', '', caption), input);
        input.type = 'text';
        input.placeholder = placeholder;
        input.setAttribute('aria-label', (isBase ? '기본' : '추가') + ' 원단 ' + caption);
        input.value = key === 'sampleColor' ? shade(record()) : record().title || '';
        input.disabled = invalid;
        input.oninput = () => {
          if (invalid) return;
          record()[key] = input.value;
          commit();
        };
        fields.append(label);
        return input;
      }
      const title = entry('title', '제목', isBase ? '예) 몸판용' : '예) 에리용');
      const color = entry('sampleColor', '컬러', '예) 메란지');
      if (isBase) color.id = 'fabricSampleColor';
      const remove = make('button', 'fabric-variant-remove ref-icon-btn danger');
      remove.type = 'button';
      remove.title = '삭제';
      remove.setAttribute('aria-label', (isBase ? '기본' : '추가') + ' 원단 삭제');
      remove.innerHTML = byId('refLinkDelBtn').innerHTML;
      remove.disabled = invalid;
      remove.onclick = onRemove;
      fields.append(remove);
      group.append(fields);
      return {group, fields, title, color, remove};
    }

    const primary = heading(true, () => data, removePrimary);
    primary.group.append(add);
    supplier.closest('.designer').before(primary.group);
    base.append(list);
    let widthInput;
    if (published) {
      widthInput = make('input', 'noprint');
      widthInput.type = 'text';
      widthInput.id = 'workorderFabricWidth';
      for (const [el, prop, label] of [[supplier,'supplier','원단처'],[name,'name','원단명'],[widthInput,'width','원단 폭 (인치)'],[blend,'blend','혼용률']]) {
        el.setAttribute('aria-label', label);
        el.placeholder = examples[prop];
      }
      name.after(widthInput);
      widthInput.oninput = () => {
        storedWidth.value = widthInput.value;
        storedWidth.dispatchEvent(new Event('input', {bubbles: true}));
      };
      storedWidth.addEventListener('input', () => { widthInput.value = storedWidth.value; });
    }

    function printText() {
      print.replaceChildren();
      if (!data.rows.length && !data.title && !shade(data)) return;
      print.append(make('strong', '', '원단'));
      const first = {...data, supplier: supplier.value, name: name.value, blend: root.workorderOutputBlend_?.() ?? blend.value};
      for (const row of [first, ...data.rows]) {
        const garmentColor = row.primaryColor || row.color;
        const values = [row.title, shade(row), garmentColor && garmentColor !== shade(row) ? garmentColor : '', row.supplier, row.name, root.AiselEditorValues.koreanBlend(row.blend, getKey())];
        print.append(make('div', '', values.filter(Boolean).join(' · ')));
      }
    }

    function commit() {
      field.value = JSON.stringify(data);
      signature = field.value;
      printText();
      field.dispatchEvent(new Event('input', {bubbles: true}));
    }

    function draw() {
      primary.fields.hidden = data.rows.length === 0;
      primary.title.value = data.title || '';
      primary.color.value = shade(data);
      for (const el of [add, primary.title, primary.color, primary.remove]) el.disabled = invalid;
      list.replaceChildren();
      for (const row of data.rows) {
        const block = make('div', 'fabric-variant-row');
        const header = heading(false, () => row, () => {
          if (invalid) return;
          if ([row.title, shade(row), row.color, row.supplier, row.name, row.blend, row.width].some(Boolean) && !root.confirm('이 원단 정보를 삭제할까요?')) return;
          data.rows = data.rows.filter(item => item !== row);
          commit();
          draw();
        });
        const line = make('div', 'fabric-variant-fields');
        const properties = [['supplier','원단처'],['name','원단명'],...(published ? [['width','원단 폭 (인치)']] : []),['blend','혼용률']];
        for (const [prop, caption] of properties) {
          const input = make('input');
          input.type = 'text';
          input.value = prop === 'blend' ? root.AiselEditorValues.koreanBlend(row.blend, getKey()) : row[prop] || '';
          input.placeholder = published ? examples[prop] : prop === 'blend' ? '예) P95 SP5' : caption;
          input.setAttribute('aria-label', '추가 원단 ' + caption);
          input.dataset.fabricField = prop;
          input.oninput = () => {
            row[prop] = prop === 'blend' ? root.AiselEditorValues.storedBlend(input.value, row.blend, getKey()) : input.value;
            commit();
          };
          if (prop === 'blend') {
            let composing = false;
            const show = () => { if (!composing) input.value = root.AiselEditorValues.koreanBlend(input.value, getKey()); };
            input.oncompositionstart = () => { composing = true; };
            input.oncompositionend = () => { composing = false; if (document.activeElement !== input) show(); };
            input.onblur = show;
          }
          if (published) {
            const label = make('label');
            label.dataset.property = prop;
            label.append(input);
            line.append(label);
          } else line.append(input);
        }
        block.append(header.group, line);
        list.append(block);
      }
      printText();
    }

    add.onclick = () => {
      if (invalid) return;
      data.rows.push({id: root.crypto.randomUUID(), color: '', supplier: '', name: '', blend: ''});
      commit();
      draw();
      list.lastElementChild.querySelector('.fabric-part-input').focus();
    };

    function removePrimary() {
      if (invalid) return;
      const values = [supplier.value, name.value, blend.value, widthInput?.value, data.title, data.primaryColor, shade(data)];
      if (values.some(Boolean) && !root.confirm('이 원단 정보를 삭제할까요?')) return;
      const next = data.rows.shift();
      data.primaryColor = next?.color || '';
      if (next?.title) data.title = next.title; else delete data.title;
      if (next?.sampleColor != null) data.sampleColor = next.sampleColor; else delete data.sampleColor;
      if (widthInput) widthInput.value = storedWidth.value = next?.width || '';
      supplier.value = next?.supplier || '';
      name.value = next?.name || '';
      blend.value = root.AiselEditorValues.koreanBlend(next?.blend || '', getKey());
      commit();
      for (const el of [supplier, name, blend]) el.dispatchEvent(new Event('input', {bubbles: true}));
      draw();
    }

    function refresh() {
      if (widthInput) widthInput.value = storedWidth.value;
      const nextKey = String(getKey() || ''), raw = field.value;
      if (key === nextKey && signature === raw) return;
      key = nextKey;
      signature = raw;
      const parsed = parse(raw);
      invalid = !parsed;
      data = parsed || {primaryColor: '', rows: []};
      draw();
    }
    root.addEventListener('beforeprint', printText);
    draw();
    return {refresh};
  }

  root.AiselFabricVariants = {mount, parse};
  if (typeof module === 'object' && module.exports) module.exports = root.AiselFabricVariants;
})(typeof window === 'object' ? window : globalThis);
