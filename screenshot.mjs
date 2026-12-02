import { chromium } from 'playwright'

async function screenshot() {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.setViewportSize({ width: 390, height: 844 }) // iPhone 14 Pro
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle', timeout: 30000 })
  await page.screenshot({ path: 'preview-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.screenshot({ path: 'preview-desktop.png', fullPage: true })
  await browser.close()
  console.log('Screenshots saved')
}

screenshot().catch(console.error)
