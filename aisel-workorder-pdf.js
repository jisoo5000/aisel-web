/* Mobile PDF preview. Both the on-screen pages and the PDF embed the same local JPEGs. */
(function(root){
  'use strict';
  const d=root.document, assets=new Map();
  let current=null;
  const scale=2, width=718, pageHeight=Math.floor(width*277/190);
  function script(path,ready){
    if(ready())return Promise.resolve();
    if(!assets.has(path)){
      const tag=d.createElement('script');
      const work=new Promise((resolve,reject)=>{
        tag.onload=()=>ready()?resolve():reject(Error('PDF 도구를 열지 못했습니다.'));
        tag.onerror=()=>reject(Error('PDF 도구를 불러오지 못했습니다. 연결을 확인해주세요.'));
      }).catch(error=>{assets.delete(path);tag.remove();throw error;});
      assets.set(path,work);tag.src=path;d.head.append(tag);
    }
    return assets.get(path);
  }
  function mobile(){
    const n=root.navigator;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(n.userAgent)||n.platform==='MacIntel'&&n.maxTouchPoints>1||root.matchMedia('(pointer:coarse)').matches;
  }
  function el(tag,text){
    const n=d.createElement(tag);if(text)n.textContent=text;return n;
  }
  function close(){
    if(!current)return;
    const job=current;current=null;
    job.frame?.remove();
    if(job.dialog.open)job.dialog.close();
    job.dialog.remove();
    job.urls.forEach(url=>URL.revokeObjectURL(url));
    if(job.opener?.isConnected)job.opener.focus({preventScroll:true});
  }
  function live(job){
    return current===job&&job.options.isCurrent();
  }
  function objectUrl(job,blob){
    const url=URL.createObjectURL(blob);job.urls.push(url);return url;
  }
  // Print the rendered final pages. The editor still contains confidential prices.
  function printPreview(job){
    const frame=el('iframe');frame.title='최종 PDF 인쇄';
    frame.style.cssText='position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0';
    job.dialog.append(frame);
    const doc=frame.contentDocument,win=frame.contentWindow,css=doc.createElement('style');
    css.textContent='@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0}section{width:210mm;height:296.9mm;padding:10mm;break-after:page;overflow:hidden}section:last-child{break-after:auto}img{display:block;width:190mm;height:auto}';
    doc.head.append(css);doc.title=job.options.title;
    const images=[];
    for(const source of job.pages.querySelectorAll('img')){
      const page=doc.createElement('section'),img=doc.createElement('img');img.src=source.src;
      page.append(img);doc.body.append(page);images.push(img);
    }
    Promise.all(images.map(img=>img.decode())).then(()=>{
      if(!live(job)){frame.remove();return;}
      win.addEventListener('afterprint',()=>frame.remove(),{once:true});win.focus();win.print();
    }).catch(()=>{frame.remove();if(live(job))job.status.textContent='인쇄할 페이지를 열지 못했습니다. PDF 저장을 눌러주세요.';});
  }
  function toolbarButton(toolbar,label,run){
    const b=el('button',label);b.type='button';b.onclick=run;toolbar.append(b);return b;
  }
  const style=el('style');
  style.textContent=[
    '#workorderPdfDialog{position:fixed;inset:0;width:100%;max-width:none;height:100%;height:100dvh;max-height:none;box-sizing:border-box;margin:0;border:0;padding:0;color:#24282d;background:#e7eaec;font:15px/1.45 system-ui,sans-serif;z-index:2147483000}',
    '#workorderPdfDialog[open]{display:flex;flex-direction:column}#workorderPdfDialog::backdrop{background:#23262b80}',
    '#workorderPdfDialog header{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;padding-top:max(10px,env(safe-area-inset-top));background:white;border-bottom:1px solid #cfd4d6}',
    '#workorderPdfDialog header strong{flex:1 0 auto;font-size:16px}#workorderPdfDialog nav{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
    '#workorderPdfDialog :is(button,a){display:inline-flex;align-items:center;justify-content:center;min-height:38px;border:1px solid #cbd1d4;border-radius:5px;padding:4px 10px;background:white;color:#24282d;text-decoration:none;font:inherit;cursor:pointer}',
    '#workorderPdfDialog [role=status]{margin:12px 14px}#workorderPdfDialog [role=status]:empty{display:none}',
    '#workorderPdfDialog .pdf-pages{overflow:auto;flex:1;min-height:0;padding:10px 8px max(10px,env(safe-area-inset-bottom));overscroll-behavior:contain}',
    '#workorderPdfDialog .pdf-pages img{display:block;box-sizing:border-box;background:white;width:100%;max-width:850px;margin:0 auto 10px;padding:4.76% 4.76% 3.81%;height:auto;box-shadow:0 1px 4px #0002}',
    '#workorderPdfDialog [hidden]{display:none!important}',
    '#editorView .mobile-final-pdf{display:block;margin:12px auto;padding:8px 15px;color:inherit;background:white;border:1px solid #cbd1d4;border-radius:5px;font:inherit}',
    '@media print{#workorderPdfDialog,.mobile-final-pdf{display:none!important}body:has(#workorderPdfDialog[data-final-pdf][open])>:not(#workorderPdfDialog){display:none!important}body #workorderPdfDialog[data-final-pdf][open]{display:block!important;position:static!important;width:auto!important;height:auto!important;overflow:visible!important;background:white}#workorderPdfDialog[data-final-pdf] :is(header,[role=status]){display:none!important}#workorderPdfDialog[data-final-pdf] .pdf-pages{display:block;padding:0;overflow:visible}#workorderPdfDialog[data-final-pdf] .pdf-pages>div{position:static!important;aspect-ratio:auto!important;margin:0!important;break-after:page}#workorderPdfDialog[data-final-pdf] .pdf-pages>div:last-child{break-after:auto}#workorderPdfDialog[data-final-pdf] .pdf-pages img{position:static!important;width:100%!important}}'
  ].join('\n');
  d.head.append(style);
  function printMedia(media){
    return (media||'all').split(',').map(part=>part.trim()).filter(part=>!/\bscreen\b/i.test(part)).map(part=>part.replace(/\bprint\b/gi,'all')).join(',');
  }
  function printRules(rules){
    const css=[];
    for(const rule of rules){
      if(rule.type===4){
        const media=printMedia(rule.conditionText||rule.media.mediaText);
        if(media)css.push('@media '+media+'{'+printRules(rule.cssRules)+'}');
      }else if(rule.type!==3&&rule.type!==6)css.push(rule.cssText);
    }
    return css.join('\n');
  }
  function printCss(){
    const css=[];
    for(const sheet of d.styleSheets){
      if(sheet.disabled)continue;
      const media=printMedia(sheet.media?.mediaText);
      if(!media)continue;
      try{css.push('@media '+media+'{'+printRules(sheet.cssRules)+'}');}catch(error){if(error.name!=='SecurityError')throw error;}
    }
    return css.join('\n');
  }
  function makeFrame(job,projection){
    const frame=el('iframe');frame.title='PDF 페이지 구성';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');
    frame.style.cssText='position:fixed;top:0;left:-10000px;width:794px;height:1123px;border:0;pointer-events:none';
    job.frame=frame;d.body.append(frame);
    const doc=frame.contentDocument,base=doc.createElement('base');base.href=d.baseURI;doc.head.append(base);
    for(const attr of d.documentElement.attributes)if(attr.name==='class'||attr.name==='lang'||attr.name.startsWith('data-'))doc.documentElement.setAttribute(attr.name,attr.value);
    doc.body.className=projection.classes;
    const styles=doc.createElement('style');
    styles.textContent=printCss()+'\nhtml,body{display:block!important;margin:0!important;padding:0!important;min-width:0!important;background:white!important}#editorView{display:block!important;width:190mm!important;min-width:0!important;padding:0!important;margin:0!important}#sheet#sheet{display:block!important;position:static!important;margin:0!important;width:190mm!important;max-width:190mm!important;box-sizing:border-box!important;transform:none!important}';
    doc.head.append(styles);
    const editor=d.getElementById('editorView').cloneNode(false);editor.removeAttribute('style');
    const sheet=projection.sheet;
    sheet.querySelectorAll('script,iframe,object,embed,.noprint').forEach(node=>node.remove());
    editor.append(sheet);doc.body.append(editor);
    return sheet;
  }
  async function readyImages(sheet){
    for(const img of sheet.querySelectorAll('img')){
      if(!img.getClientRects().length||!img.getAttribute('src'))continue;
      await img.decode();
      // html2canvas does not implement object-fit. Preserve a contained technical drawing.
      const rect=img.getBoundingClientRect(),cs=img.ownerDocument.defaultView.getComputedStyle(img);
      if(cs.objectFit==='contain'&&rect.width&&rect.height&&img.naturalWidth){
        const factor=Math.min(rect.width/img.naturalWidth,rect.height/img.naturalHeight);
        img.style.setProperty('width',img.naturalWidth*factor+'px','important');
        img.style.setProperty('height',img.naturalHeight*factor+'px','important');
        img.style.setProperty('align-self','center');img.style.setProperty('margin','auto','important');
      }
    }
  }
  function factoryDrawings(sheet){
    if(!sheet.ownerDocument.body.classList.contains('factory-print-mode'))return [];
    const paper=sheet.getBoundingClientRect(),drawings=[];
    for(const img of sheet.querySelectorAll('img')){
      if(!img.getClientRects().length||!img.currentSrc.startsWith('data:image/'))continue;
      const rect=img.getBoundingClientRect();
      drawings.push({img,x:rect.left-paper.left,y:rect.top-paper.top,width:rect.width,height:rect.height});
      // Keep the layout box. WebKit's cloned page can double a replaced image's
      // paint coordinates on phones and cover the instructions below it.
      img.style.setProperty('visibility','hidden','important');
    }
    return drawings;
  }
  function paintDrawings(canvas,slice,drawings){
    if(!drawings.length)return;
    const ctx=canvas.getContext('2d'),factor=canvas.width/width;
    ctx.save();ctx.setTransform(factor,0,0,factor,0,-slice.y*factor);
    for(const picture of drawings){
      if(picture.y+picture.height>slice.y&&picture.y<slice.y+slice.height)
        ctx.drawImage(picture.img,picture.x,picture.y,picture.width,picture.height);
    }
    ctx.restore();
  }
  function splitPages(sheet){
    const top=sheet.getBoundingClientRect().top,total=Math.ceil(sheet.getBoundingClientRect().height);
    if(total<20)throw Error('작업지시서 양식을 불러오지 못했습니다.');
    const blocks=[...sheet.querySelectorAll('tr,.fm-notes,.print-materials-value')].map(n=>n.getBoundingClientRect()).filter(r=>r.height>0&&r.height<pageHeight/2).map(r=>[Math.floor(r.top-top),Math.ceil(r.bottom-top)]);
    const slices=[];
    for(let y=0;y<total;){
      let end=Math.min(total,y+pageHeight);
      if(end<total){
        for(const [start,bottom] of blocks)if(y+pageHeight/2<start&&start<end&&end<bottom)end=start;
      }
      slices.push({y,height:end-y});y=end;
    }
    return slices;
  }
  async function jpeg(canvas){
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PDF 페이지를 만들지 못했습니다.')),'image/jpeg',0.94));
  }
  async function createPdf(job){
    const options=job.options;
    await Promise.all([
      options.prepare(),
      script('vendor/html2canvas-1.4.1.min.js',()=>!!root.html2canvas),
      script('vendor/pdf-lib-1.17.1.min.js',()=>!!root.PDFLib)
    ]);
    if(!live(job))return;
    const sheet=makeFrame(job,options.snapshot());
    await sheet.ownerDocument.fonts?.ready;
    await readyImages(sheet);
    if(!live(job))return;
    const pdf=await root.PDFLib.PDFDocument.create();
    pdf.setTitle(options.title);pdf.setCreator('AISEL');
    const slices=splitPages(sheet),images=[],drawings=factoryDrawings(sheet);
    for(const [index,slice] of slices.entries()){
      if(!live(job))return;
      job.status.textContent='PDF 준비 중 · '+(index+1)+' / '+slices.length;
      const canvas=await root.html2canvas(sheet,{backgroundColor:'#ffffff',logging:false,useCORS:true,scale,width,height:slice.height,y:slice.y,windowWidth:794,windowHeight:1123,scrollX:0,scrollY:0});
      if(!live(job)){canvas.width=canvas.height=0;return;}
      paintDrawings(canvas,slice,drawings);
      const image=await jpeg(canvas);canvas.width=canvas.height=0;
      if(!live(job))return;
      const embedded=await pdf.embedJpg(await image.arrayBuffer());
      const page=pdf.addPage([595.2756,841.8898]),drawWidth=538.5827,drawHeight=drawWidth*embedded.height/embedded.width;
      page.drawImage(embedded,{x:28.3465,y:page.getHeight()-28.3465-drawHeight,width:drawWidth,height:drawHeight});
      images.push({image,height:slice.height});
    }
    const bytes=await pdf.save();
    if(!live(job))return;
    const blob=new Blob([bytes],{type:'application/pdf'}),file=new File([blob],options.filename,{type:blob.type});
    const pdfUrl=objectUrl(job,blob);
    for(const [index,{image,height}] of images.entries()){
      const page=el('div'),img=el('img');
      page.style.cssText='position:relative;background:#fff;box-sizing:border-box;max-width:850px;aspect-ratio:210/297;margin:0 auto 10px;';
      img.style.cssText='position:absolute;left:4.7619%;top:3.367%;width:90.4762%;height:auto;margin:0;padding:0;box-shadow:none';img.width=width;img.height=height;
      img.alt=options.title+' '+(index+1)+'페이지';img.src=objectUrl(job,image);page.append(img);job.pages.append(page);
    }
    const save=el('a','PDF 저장');save.href=pdfUrl;save.download=file.name;save.target='_blank';save.rel='noopener';job.tools.prepend(save);
    if(root.navigator.canShare?.({files:[file]})){
      toolbarButton(job.tools,'공유',async()=>{
        try{await root.navigator.share({files:[file],title:options.title});}
        catch(error){if(error.name!=='AbortError'&&live(job))job.status.textContent='PDF 저장을 눌러 파일을 열어주세요.';}
      });
    }
    toolbarButton(job.tools,'인쇄',()=>{if(!live(job))return;if(options.printPreview)printPreview(job);else{close();options.print();}});
    job.status.textContent='';
  }
  function open(options){
    close();
    const dialog=el('dialog');dialog.id='workorderPdfDialog';dialog.setAttribute('aria-label',options.title);
    if(options.printPreview)dialog.dataset.finalPdf='';
    const head=el('header'),tools=el('nav'),status=el('p','PDF 준비 중…'),pages=el('div');
    status.setAttribute('role','status');pages.className='pdf-pages';
    head.append(el('strong',options.title),tools);dialog.append(head,status,pages);d.body.append(dialog);
    const job={options,dialog,status,pages,tools,urls:[],opener:d.activeElement};current=job;
    toolbarButton(tools,'닫기',close);dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
    if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
    createPdf(job).catch(error=>{
      if(live(job)){
        status.textContent=error.message||'PDF를 준비하지 못했습니다.';
        toolbarButton(tools,'다시 열기',()=>open(options));
        if(!options.printPreview)toolbarButton(tools,'인쇄',()=>{if(live(job)){close();options.print();}});
      }
    }).finally(()=>{job.frame?.remove();if(current===job&&!live(job))close();});
  }
  root.addEventListener('aisel-workorder-detached',close);
  root.addEventListener('aisel-session-change',close);
  root.addEventListener('pagehide',close);
  root.AiselWorkorderPdf={mobile,open,close};
})(window);
