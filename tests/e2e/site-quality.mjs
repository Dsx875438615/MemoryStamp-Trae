import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
const server = await preview({build:{outDir:process.env.A5_OUT_DIR || 'dist'},preview: {host:'127.0.0.1',port:4192,strictPort:true}})
const root = server.resolvedUrls.local[0]
const b = await chromium.launch(process.env.E2E_BROWSER_EXECUTABLE ? {executablePath:process.env.E2E_BROWSER_EXECUTABLE} : {})
try {
  for(const lang of ['zh-CN','en']) {
    for(const width of [320,390,768,1024,1440]) {
      const p=await b.newPage({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500,acceptDownloads:true})
      p.setDefaultTimeout(30000)
      const errors=[];p.on('pageerror',e=>errors.push(e.message))
      const id=k=>p.getByTestId(k)
      const fits=async()=>assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1), 'body overflow '+width+' '+p.url()+' '+await p.evaluate(()=>[document.body.scrollWidth,[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(e=>[e.tagName,e.getAttribute('class')])]).then(JSON.stringify))
      const within=async k=>{const r=await id(k).boundingBox();assert(r&&r.x>=-1&&r.x+r.width<=width+1, k+' '+JSON.stringify(r))}
      for(const route of ['','how-it-works/','privacy/','credits/','404.html']){
        await p.goto(root+route+'?lang='+lang);await p.locator('h1').waitFor();await fits()
        if(route==='404.html'){await p.locator('main a').first().click();await id('file-input').waitFor({state:'attached'});assert.equal(new URL(p.url()).pathname,new URL(root).pathname)}
      }
      await p.goto(root+'?lang='+lang)
      const n=width>=390?10:3
      await id('file-input').setInputFiles(Array(n).fill('tests/fixtures/sample-date-only.jpg'))
      await id('photo-count').waitFor();await id('import-progress').waitFor({state:'hidden'});await id('preview-image').waitFor()
      await p.waitForFunction(n=>document.querySelector('[data-testid=photo-count]')?.textContent?.includes(String(n)),n)
      for(const k of ['photo-rail','preview-image','date-input','current-place']) await within(k)
      await fits()
      await id('date-input').fill('2020-01-01')
      await p.locator('header nav a').first().click()
      await p.goBack()
      await id('preview-image').waitFor();assert.equal(await id('date-input').inputValue(),'2020-01-01')
      if(width===390){
        await id('create-button-mobile').click()
        await id('mobile-download').waitFor()
        const [download]=await Promise.all([p.waitForEvent('download'),id('mobile-download').click()])
        assert(download.suggestedFilename().endsWith('.zip'))
        await id('date-input').fill('2020-01-02')
        await id('mobile-download').waitFor({state:'hidden'})
        assert(await id('create-button-mobile').isVisible())
      }
      assert.deepEqual(errors,[])
      console.log('PASS',lang,width,n)
      await p.close()
    }
  }
  const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true})
  const id=k=>p.getByTestId(k)
  await p.goto(root+'credits/?lang=en')
  const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.getByRole('button',{name:'Choose Photos',exact:true}).click()])
  await picker.setFiles('tests/fixtures/sample-date-only.jpg')
  await id('preview-image').waitFor()
  await id('create-button-mobile').click();await id('mobile-download').waitFor()
  const [dl]=await Promise.all([p.waitForEvent('download'),id('mobile-download').click()])
  assert(dl.suggestedFilename().endsWith('.jpg'))
  assert(!(await id('export-summary').innerText()).includes('ZIP'))
  await p.locator('header nav a').first().click()
  await p.locator('footer a[href$="credits/"]').click()
  await p.goBack();await p.goBack()
  await id('preview-image').waitFor();assert(await id('mobile-download').isVisible())
  console.log('PASS direct credits picker, single download, multi-page history')
  await p.goto(root+'?lang=en')
  await id('file-input').setInputFiles(Array(100).fill('tests/fixtures/sample-date-only.jpg'))
  await p.waitForFunction(()=>document.querySelector('[data-testid=photo-count]')?.textContent?.includes('100'),{},{timeout:90000})
  await id('import-progress').waitFor({state:'hidden'})
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1))
  for(const k of ['photo-rail','preview-image','date-input','current-place']) {
    const r=await id(k).boundingBox();assert(r&&r.x>=0&&r.x+r.width<=391,k)
  }
  console.log('PASS mobile 100 photos')
  await p.close()
}finally{await b.close();server.httpServer.close()}
