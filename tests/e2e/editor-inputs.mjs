import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4197, strictPort: true } })
const browser = await chromium.launch()
try {
  for (const [lang, width, timezoneId] of [['zh-CN', 390, 'Asia/Shanghai'], ['en', 1440, 'America/Los_Angeles']]) {
    const mobile = width < 500
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: mobile, isMobile: mobile,
      timezoneId, permissions: ['geolocation'], geolocation: { latitude: 35.0116, longitude: 135.7681 } })
    page.setDefaultTimeout(25000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('request', req => {
      if (/^https?:/.test(req.url()) && (!req.url().startsWith(server.resolvedUrls.local[0]) || /35\.0116|135\.7681/.test(req.url()))) errors.push(req.url())
    })
    await page.addInitScript(() => {
      window.picked = []
      const original = HTMLInputElement.prototype.showPicker
      HTMLInputElement.prototype.showPicker = function () {
        original.call(this)
        window.picked.push(this.id)
      }
      const geo = navigator.geolocation
      const locate = geo.getCurrentPosition.bind(geo)
      window.calls = 0
      geo.getCurrentPosition = (...args) => { window.calls++; locate(...args) }
    })
    await page.goto(server.resolvedUrls.local[0] + '?lang=' + lang)
    const id = key => page.getByTestId(key)
    await id('file-input').setInputFiles('tests/fixtures/sample-no-exif.jpg')
    await id('preview-image').waitFor()
    assert(await id('time-input').isDisabled())
    await id('toggle-show-baby-age').click()
    for (const key of ['date-input', 'time-input', 'baby-birthday']) {
      const field = id(key)
      const box = await field.boundingBox()
      for (const x of [8, Math.floor(box.width / 2), Math.floor(box.width - 16)]) {
        const options = { position: { x, y: 20 } }
        if (mobile) await field.tap(options)
        else await field.click(options)
        await page.keyboard.press('Escape')
      }
      if (key === 'date-input') await field.fill('2025-10-01')
    }
    assert.deepEqual(await page.evaluate(() => window.picked), ['photo-date', 'photo-time', 'baby-birthday'].flatMap(s => [s,s,s]))
    const birth = id('baby-birthday')
    const today = await page.evaluate(() => new Date().toLocaleDateString('sv-SE'))
    assert.equal(await birth.getAttribute('max'), today)
    await birth.fill(today)
    await birth.fill('2099-12-31')
    assert.equal(await birth.inputValue(), today)
    await id('toggle-show-nickname').click()
    assert.equal(await id('nickname-input').getAttribute('placeholder'), mobile ? '输入姓名' : 'Enter a name')
    assert.match(await id('create-button').innerText(), mobile ? /导出/ : /Export/)
    assert.equal(await page.evaluate(() => window.calls), 0)
    await id('location-input').pressSequentially('New York')
    await id('current-place').click()
    await id('apply-current').waitFor()
    assert.equal(await id('location-input').inputValue(), 'New York')
    await id('apply-current').click()
    assert.match(await id('location-input').inputValue(), /Kyoto/)
    await id('geo-applied').waitFor()
    await page.evaluate(() => { navigator.geolocation.getCurrentPosition = (_, fail) => fail({code:1}) })
    await id('current-place').click()
    await page.getByText(mobile ? /定位权限已关闭/ : /Location access denied/).waitFor()
    assert.match(await id('location-input').inputValue(), /Kyoto/)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.deepEqual(errors, [])
    console.log('PASS', lang, width, 'picker, date, name, export, current place, denial, network, width')
    await id('file-input').setInputFiles('tests/fixtures/sample-date-only.jpg')
    const thumb = index => page.locator('[data-testid="thumb-' + index + '"]:visible, [data-testid="rail-thumb-' + index + '"]:visible').first()
    await thumb(1).waitFor()
    await thumb(0).click()
    await page.evaluate(() => {
      navigator.geolocation.getCurrentPosition = ok => { window.finish = () => ok({ coords: { latitude: 35, longitude: 135 } }) }
    })
    await id('current-place').click()
    await thumb(1).click()
    await page.evaluate(() => window.finish())
    assert.equal(await id('location-input').inputValue(), '')
    assert.equal(await id('apply-current').count(), 0)
    await thumb(0).click()
    assert.match(await id('location-input').inputValue(), /Kyoto/)
    console.log('PASS', lang, 'late location after switching photos')
    await page.close()
  }
} finally {
  await browser.close()
  server.httpServer.close()
}
