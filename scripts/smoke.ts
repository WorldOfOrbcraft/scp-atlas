// Interaction smoke test on the built site (bun run build first), served as Vercel serves it (scripts/serve.ts), in
// the local Chrome: the map draws countries and markers, a marker and a country can be picked, every page renders,
// search finds an entry, the language switch works, and no page logs an error. Exit code 1 on any failure.
import {chromium} from 'playwright-core'
import {serve} from './serve'

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const server = serve(0)
const origin = `http://127.0.0.1:${server.port}`
const browser = await chromium.launch({executablePath: CHROME, headless: true})
const failures: string[] = []
const check = (ok: unknown, what: string) => {console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what)}
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 800}, locale: 'en-US'})
  const errors: string[] = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => {if (m.type() === 'error') errors.push(m.text())})
  page.on('response', r => {if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`)})

  await page.goto(`${origin}/?lang=en`)
  await page.waitForFunction(() => !document.querySelector('.map-status'), null, {timeout: 20000})
  await page.waitForTimeout(400)
  // Distinct colours on the canvas: ocean, land, borders, markers.
  const colours = await page.evaluate(() => {
    const c = document.querySelector('.map-host canvas') as HTMLCanvasElement
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
    const seen = new Set<number>()
    for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4)
    return seen.size
  })
  check(colours > 8, `map canvas painted (${colours} colour groups)`)
  const legend = await page.locator('.legend label').allTextContents()
  check(legend.some(l => l.includes('Foundation facilities')), 'legend lists facilities as setting')
  check(await page.locator('.legend h2').count() === 2, 'legend separates setting and measured geography')

  // Pick a country: the middle of the USA on the home view.
  const box = (await page.locator('.map-host').boundingBox())!
  await page.mouse.click(box.x + box.width * 0.22, box.y + box.height * 0.36)
  await page.waitForTimeout(300)
  const picked = await page.locator('.pick').textContent()
  check(picked && !picked.includes('Tap a marker'), `picking the map shows details (${picked?.slice(0, 60)})`)

  // Projections, one lazily loaded.
  await page.selectOption('.legend select', 'robinson')
  await page.waitForTimeout(600)
  check(new URL(page.url()).searchParams.get('projection') === 'robinson', 'projection switch to Robinson')
  await page.selectOption('.legend select', 'orthographic')
  await page.waitForTimeout(300)

  for (const [path, text] of [['/facilities', 'Site-11'], ['/e/site-11', 'Lansing'], ['/credits', 'Foundation Facilities'], ['/ledger', 'ledger'], ['/entries', 'Entries']] as const) {
    await page.goto(`${origin}${path}`)
    await page.waitForFunction(t => document.querySelector('main')?.textContent?.toLowerCase().includes(t.toLowerCase()), text, {timeout: 15000}).catch(() => {})
    check((await page.locator('main').textContent())?.toLowerCase().includes(text.toLowerCase()), `${path} renders "${text}"`)
    check((await page.locator('footer').textContent())?.includes('CC BY-SA 3.0'), `${path} carries the licence notice`)
  }
  const entry = await page.goto(`${origin}/e/site-11`).then(() => page.waitForSelector('.attribution')).then(() => page.locator('.attribution').textContent())
  check(entry?.includes('revision') && entry.includes('CC BY-SA'), 'entry credits its page with revision and licence')

  await page.fill('.search input', 'Lansing')
  await page.waitForSelector('.hits button', {timeout: 10000}).catch(() => {})
  const hits = await page.locator('.hits button').allTextContents()
  check(hits.some(h => h.includes('Site-11')), `search "Lansing" finds Site-11 (${hits.slice(0, 3).join(' | ')})`)

  await page.click('.lang button:first-child')
  await page.waitForTimeout(200)
  check((await page.locator('footer').textContent())?.includes('非官方'), 'language switch to Chinese')

  check(errors.length === 0, `no console errors or failed requests${errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''}`)
} finally {
  await browser.close()
  server.stop(true)
}
console.log(failures.length ? `${failures.length} failed` : 'all passed')
process.exit(failures.length ? 1 : 0)
