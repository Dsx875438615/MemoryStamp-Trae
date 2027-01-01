import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4198, strictPort: true } })
const browser = await chromium.launch()
try {
  for (const mobile of [true, false]) {
    const page = await browser.newPage({ isMobile: mobile, hasTouch: mobile,
      viewport: { width: mobile ? 390 : 1440, height: 844 } })
    page.setDefaultTimeout(15000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const root = server.resolvedUrls.local[0]
    for (const [path, index] of [['how-it-works/', 0], ['how-it-works/', 1], ['privacy/', 0]]) {
      const url = root + path + '?lang=' + (mobile ? 'zh-CN' : 'en')
      await page.goto(url)
      const button = page.getByRole('button', { name: mobile ? '选择照片' : 'Choose Photos', exact: true }).nth(index)
      async function choose(files) {
        const [picker] = await Promise.all([
          page.waitForEvent('filechooser'), mobile ? button.tap() : button.click(),
        ])
        assert(picker.isMultiple())
        assert.equal(page.url(), url)
        await picker.setFiles(files)
      }
      await choose([])
      assert.equal(page.url(), url)
      assert(await button.isVisible())
      const files = ['tests/fixtures/sample-date-only.jpg']
      if (index) files.push('tests/fixtures/sample-no-exif.jpg')
      await choose(files)
      await page.getByTestId('preview-image').waitFor()
      assert.equal(new URL(page.url()).pathname, new URL(root).pathname)
      assert.match(await page.getByTestId('photo-count').innerText(), new RegExp(String(files.length)))
      await page.goBack()
      await button.waitFor()
      await page.goForward()
      await page.getByTestId('preview-image').waitFor()
      console.log('PASS', mobile ? 'touch' : 'desktop', path, index)
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
  server.httpServer.close()
}
