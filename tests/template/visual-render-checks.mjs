// Browser-only real Canvas regression. Compiled production modules are injected by visual-render.mjs.
export async function runVisualChecks(after, before = null, collectSamples = false) {
  const R = await import(after.renderStamp)
  const { TEMPLATES, TEMPLATE_IDS } = await import(after.templates)
  const oldR = before ? await import(before.renderStamp) : null
  const oldT = before ? (await import(before.templates)).TEMPLATES : null
  const results = [], samples = {}, details = {}
  const check = (name, condition, detail = '') => results.push({ name, pass: !!condition, detail })
  const px = (ctx, x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data).slice(0, 3).join(',')
  const colors = ['220,40,40', '30,160,70', '35,70,220', '230,170,25']
  const cornerMap = [[0,1,2,3],[1,0,3,2],[3,2,1,0],[2,3,0,1],[0,2,1,3],[2,0,3,1],[3,1,2,0],[1,3,0,2]]
  const makeBitmap = async (w, h, markers = false) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const x = c.getContext('2d')
    if (markers) {
      colors.forEach((color, i) => { x.fillStyle = `rgb(${color})`; x.fillRect((i%2)*w/2, Math.floor(i/2)*h/2, w/2,h/2) })
    } else {
      const g = x.createLinearGradient(0,0,w,h); g.addColorStop(0,'#dce9e5'); g.addColorStop(1,'#b4cbd9'); x.fillStyle=g;x.fillRect(0,0,w,h)
      x.fillStyle='#f5d89a';x.beginPath();x.arc(w*.76,h*.24,Math.min(w,h)*.09,0,Math.PI*2);x.fill()
      for (const [color, offset, points] of [['#789a98',.12,[[0,.65],[.19,.28],[.4,.62],[.61,.38],[1,.67]]],['#476c71',0,[[0,.76],[.32,.51],[.5,.74],[.8,.48],[1,.73]]]]) {
        x.fillStyle=color;x.beginPath();x.moveTo(0,h);for(const [a,b] of points)x.lineTo(a*w,(b-offset)*h);x.lineTo(w,h);x.closePath();x.fill()
      }
      x.fillStyle='#a6c2bc';x.fillRect(0,h*.79,w,h*.21)
      x.fillStyle='rgba(255,255,255,.38)';for(let i=0;i<5;i++)x.fillRect(w*.12*(i+1),h*(.82+.028*i),w*.3,Math.max(2,h*.003))
    }
    return createImageBitmap(c)
  }
  const groups = (id, lang, long=false) => {
    const zh = lang==='zh-CN'
    const date = {field:'date',role:'primary',text:zh?'2026年6月18日':'June 18, 2026',calendarDate:'2026-06-18'}
    const location={field:'location',role:'secondary',text:long?(zh?'京都市·非常长的中英文混合地点名称 Kyoto International Botanical Garden':'Kyoto International Botanical Garden, Northern Mountain District, Japan'):(zh?'京都，日本':'Kyoto, Japan')}
    const note={field:'note',role:'secondary',text:long?(zh?'这是用于检查中英文混合文字和长句换行的测试纪念文字 MemoryStamp':'A long memory of a quiet summer with friends and family'):zh?'珍贵的小小瞬间':'Little moments'}
    const age={field:'age',role:'primary',text:long?(zh?'2岁4个月12天':'2 Years, 4 Months, 12 Days'):(zh?'6个月':'6 Months')}
    if(id==='retro')return [date]
    if(id==='milestone')return [date,age,location]
    if(id==='instant'||id==='diary')return [date,note]
    return [date,location,...(long?[note]:[])]
  }
  const bitmap = await makeBitmap(800,600,true)
  const measureCtx = document.createElement('canvas').getContext('2d')
  const measure = R.createMeasure(measureCtx)
  for(const id of TEMPLATE_IDS){
    const spec=TEMPLATES[id]
    for(let orientation=1;orientation<=8;orientation++){
      const W=orientation>=5?600:800,H=orientation>=5?800:600
      const g=id==='retro'?[]:groups(id,'en')
      const r=R.renderStampedPhoto({bitmap,orientation,template:id,color:spec.defaultColor,groups:g})
      const l=id==='retro'?{photoRect:{x:0,y:0,w:W,h:H},canvasW:W,canvasH:H}:R.layoutOuterFrame(spec,W,H,g,measure)
      const ctx=r.canvas.getContext('2d'),{x,y,w,h}=l.photoRect
      const points=[[x+8,y+8],[x+w-9,y+8],[x+8,y+h-9],[x+w-9,y+h-9]]
      const got=points.map(([a,b])=>px(ctx,a,b))
      let ok=got.every((v,i)=>v===colors[cornerMap[orientation-1][i]]) && r.outputWidth===l.canvasW && r.outputHeight===l.canvasH
      const expectedColor=spec.defaultColor.slice(1).match(/../g).map(v=>parseInt(v,16)).join(',')
      if(x>0)ok=ok&&px(ctx,x-2,y+Math.floor(h/2))===expectedColor
      if(y>0)ok=ok&&px(ctx,x+Math.floor(w/2),y-2)===expectedColor
      if(x>0)ok=ok&&px(ctx,x+w+1,y+Math.floor(h/2))===expectedColor
      check(`frame ${id} EXIF ${orientation}`,ok,got.join(' / '))
    }
    const empty=R.renderStampedPhoto({bitmap,orientation:1,template:id,color:spec.defaultColor,groups:[]})
    check(`empty ${id}`,empty.contentEmpty&&empty.outputWidth===800&&empty.outputHeight===600+(id==='cinema'?Math.round(600*spec.topPaddingS):0))
  }
  bitmap.close()
  const dateCases=['2026-01-01','2026-02-09','2026-03-10','2026-04-11','2026-05-12','2026-06-18','2026-07-13','2026-08-14','2026-09-15','2026-10-16','2026-11-17','2026-12-31','2024-02-29','2025-12-31','2026-01-01']
  const monthNames=['January','February','March','April','May','June','July','August','September','October','November','December']
  const whiteCanvas=document.createElement('canvas');whiteCanvas.width=1200;whiteCanvas.height=1600
  const whiteCtx=whiteCanvas.getContext('2d');whiteCtx.fillStyle='#FFFFFF';whiteCtx.fillRect(0,0,1200,1600)
  const dateBitmap=await createImageBitmap(whiteCanvas)
  for(const date of dateCases)for(const lang of ['en','zh-CN'])for(const orientation of ['portrait','landscape']){
    const [year,month,day]=date.split('-'),monthNo=Number(month),dayNo=Number(day)
    const display=lang==='en'?`${monthNames[monthNo-1]} ${dayNo}, ${year}`:`${year}年${monthNo}月${dayNo}日`
    const group={field:'date',role:'primary',text:display,calendarDate:date}
    const outOrientation=orientation==='portrait'?1:6
    const laid=R.layoutRetro(1200,1600,[group])
    const rendered=R.renderStampedPhoto({bitmap:dateBitmap,orientation:outOrientation,template:'retro',color:TEMPLATES.retro.defaultColor,groups:[group]})
    const preview=R.renderStampedPhoto({bitmap:dateBitmap,orientation:outOrientation,template:'retro',color:TEMPLATES.retro.defaultColor,groups:[group],maxWidth:360})
    const expected=date.replaceAll('-','.'),fullCtx=rendered.canvas.getContext('2d'),previewCtx=preview.canvas.getContext('2d')
    const ink=(ctx,w,h)=>{const pixels=ctx.getImageData(Math.floor(w*.55),Math.floor(h*.55),w-Math.floor(w*.55),h-Math.floor(h*.55)).data;let count=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]!==255||pixels[i+1]!==255||pixels[i+2]!==255)count++;return count}
    const fullInk=ink(fullCtx,rendered.outputWidth,rendered.outputHeight),previewInk=ink(previewCtx,preview.outputWidth,preview.outputHeight)
    const expectedDims=orientation==='portrait'?[1200,1600]:[1600,1200]
    const scale=Math.min(1,360/rendered.outputWidth)
    check(`retro date ${date} ${lang} ${orientation}`,laid.dateText===expected&&rendered.outputWidth===expectedDims[0]&&rendered.outputHeight===expectedDims[1]&&!rendered.contentEmpty&&preview.outputWidth===Math.round(rendered.outputWidth*scale)&&preview.outputHeight===Math.round(rendered.outputHeight*scale)&&fullInk>0&&previewInk>0,JSON.stringify({dateText:laid.dateText,full:[rendered.outputWidth,rendered.outputHeight,fullInk],preview:[preview.outputWidth,preview.outputHeight,previewInk]}))
    if(collectSamples&&date==='2026-06-18')samples[`retro-date-${lang}-${orientation}.jpg`]=rendered.canvas.toDataURL('image/jpeg',.92).split(',')[1]
  }
  dateBitmap.close()
  const src=await makeBitmap(1200,1600)
  for(const id of TEMPLATE_IDS)for(const lang of ['en','zh-CN'])for(const orientation of ['landscape','portrait'])for(const mode of ['normal','long','missing']){
    const spec=TEMPLATES[id], portrait=orientation==='portrait', w=portrait?800:1200,h=portrait?1200:800
    const bm=await makeBitmap(w,h), gs=mode==='missing'?groups(id,lang).filter(g=>g.field==='date'):groups(id,lang,mode==='long')
    const actual=R.renderStampedPhoto({bitmap:bm,orientation:1,template:id,color:spec.defaultColor,groups:gs})
    const preview=R.renderStampedPhoto({bitmap:bm,orientation:1,template:id,color:spec.defaultColor,groups:gs,maxWidth:360})
    const expectedScale=Math.min(1,360/actual.outputWidth)
    check(`preview scale ${id} ${lang} ${mode}`,preview.outputWidth===Math.round(actual.outputWidth*expectedScale)&&preview.outputHeight===Math.round(actual.outputHeight*expectedScale))
    if(id!=='retro'){
      const l=R.layoutOuterFrame(spec,w,h,gs,measure)
      const boxes=l.textLines.map(line=>{
        measureCtx.font=R.canvasFont(line.font,line.fontSize)
        const m=measureCtx.measureText(line.text)
        return {line,x0:line.x-m.actualBoundingBoxLeft,x1:line.x+m.actualBoundingBoxRight,y0:line.baseline-m.actualBoundingBoxAscent,y1:line.baseline+m.actualBoundingBoxDescent,actualWidth:m.width,font:measureCtx.font}
      })
      const safe=boxes.every(b=>b.x0>=0&&b.x1<=l.canvasW&&b.y0>=l.barTop&&b.y1<=l.canvasH&&Math.abs(b.actualWidth-b.line.width)<.001&&b.font.includes(`${b.line.fontSize}px`))
      const overlaps=(a,b)=>Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)>0.5&&Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)>0.5
      const noOverlap=boxes.every((b,i)=>boxes.slice(i+1).every(c=>!overlaps(b,c)))
      const divider=l.decorations.every(d=>boxes.every(b=>!overlaps(b,{x0:d.x,x1:d.x+d.w,y0:d.y,y1:d.y+d.h})))
      check(`text bounds ${id} ${lang} ${mode}`,safe&&noOverlap&&divider,JSON.stringify(boxes.map(b=>({text:b.line.text,x0:b.x0,x1:b.x1,y0:b.y0,y1:b.y1,font:b.font}))))
    } else check(`retro size ${lang} ${mode}`,actual.outputWidth===w&&actual.outputHeight===h)
    if(collectSamples&&mode!=='missing'){
      const key=`${id}-${lang}-${orientation}-${mode}`
      samples[`${key}-after.jpg`]=actual.canvas.toDataURL('image/jpeg',.92).split(',')[1]
      if(oldR){const old=oldR.renderStampedPhoto({bitmap:bm,orientation:1,template:id,color:oldT[id].defaultColor,groups:gs});samples[`${key}-before.jpg`]=old.canvas.toDataURL('image/jpeg',.92).split(',')[1]}
    }
    bm.close()
  }
  // Check real fillText/measureText font settings, including the actual call through the production renderer.
  const proto=CanvasRenderingContext2D.prototype,oldFill=proto.fillText,oldMeasure=proto.measureText
  const calls=[], measured=[]
  try{
    proto.measureText=function(text){const m=oldMeasure.call(this,text);measured.push([text,this.font,m.width]);return m}
    proto.fillText=function(text,x,y,...args){calls.push([text,this.font,oldMeasure.call(this,text).width]);return oldFill.call(this,text,x,y,...args)}
    const gs=groups('signature','en')
    R.renderStampedPhoto({bitmap:src,orientation:1,template:'signature',color:'#FFFFFF',groups:gs})
    check('actual measure and fill font agreement',calls.length===2&&calls.every(c=>measured.some(m=>m[0]===c[0]&&m[1]===c[1]&&Math.abs(m[2]-c[2])<.001))&&calls[0][1].includes('59px')&&calls[1][1].includes('42px'),JSON.stringify(calls))
    details.signatureFonts=calls
  }finally{proto.fillText=oldFill;proto.measureText=oldMeasure}
  const gs=groups('signature','en')
  const off=R.renderStampedPhoto({bitmap:src,orientation:1,template:'signature',color:'#FFFFFF',groups:gs.filter(g=>g.field!=='location')})
  const on=R.renderStampedPhoto({bitmap:src,orientation:1,template:'signature',color:'#FFFFFF',groups:gs})
  const jpegDecode=async c=>{const im=await createImageBitmap(await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.92)));const decoded=document.createElement('canvas');decoded.width=im.width;decoded.height=im.height;decoded.getContext('2d').drawImage(im,0,0);im.close();return decoded}
  const ink=async (c,x0,x1)=>{const d=await jpegDecode(c),ctx=d.getContext('2d'),data=ctx.getImageData(x0,1604,x1-x0,d.height-1604).data;let n=0,min=Infinity,max=-1;for(let i=0;i<data.length;i+=4){if(data[i]<180&&data[i+1]<180&&data[i+2]<180){n++;const y=Math.floor((i/4)/(x1-x0));min=Math.min(min,y);max=Math.max(max,y)}}return {count:n,height:max>=0?max-min+1:0}}
  const a=await ink(off.canvas,636,1200),b=await ink(on.canvas,636,1200),dateInk=await ink(off.canvas,0,600)
  check('signature real JPEG location on/off',a.count===0&&b.count>100&&b.height>=25,JSON.stringify({off:a,on:b}))
  check('signature actual JPEG date glyph size',dateInk.height>=35&&dateInk.height<=75,JSON.stringify(dateInk))
  details.jpeg={off:a,on:b,date:dateInk}
  if(collectSamples){samples['signature-location-off.jpg']=off.canvas.toDataURL('image/jpeg',.92).split(',')[1];samples['signature-location-on.jpg']=on.canvas.toDataURL('image/jpeg',.92).split(',')[1]}
  if(collectSamples){
    const compare=document.createElement('canvas'),rowH=540
    compare.width=1600;compare.height=rowH*TEMPLATE_IDS.length
    const cc=compare.getContext('2d');cc.fillStyle='#f4f1eb';cc.fillRect(0,0,compare.width,compare.height)
    cc.font='600 25px system-ui';cc.fillStyle='#202124'
    for(let i=0;i<TEMPLATE_IDS.length;i++){
      const id=TEMPLATE_IDS[i],y=i*rowH
      cc.fillText(`${id} · English`,28,y+32);cc.fillText(`${id} · 中文`,820,y+32)
      for(const [lang,x] of [['en',20],['zh-CN',810]]){
        const key=`${id}-${lang}-landscape-normal-after.jpg`,blob=Uint8Array.from(atob(samples[key]),c=>c.charCodeAt(0))
        const image=await createImageBitmap(new Blob([blob],{type:'image/jpeg'}))
        const scale=Math.min(770/image.width,480/image.height),width=Math.round(image.width*scale),height=Math.round(image.height*scale)
        cc.drawImage(image,x+Math.round((770-width)/2),y+44,width,height);image.close()
      }
    }
    samples['comparison-en-zh-templates.jpg']=compare.toDataURL('image/jpeg',.9).split(',')[1]
  }
  src.close()
  return {results,samples,details}
}
