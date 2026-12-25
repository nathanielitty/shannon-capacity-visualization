import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { verify } from '../src/math/cycles'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function download(page: Page, name: string) {
  const pending = page.waitForEvent('download')
  await page.getByLabel(name, { exact: true }).click()
  const file = await pending
  return readFile(await file.path(), 'utf8')
}

test('keeps set members neutral on load and uses a solid fill only after selection', async ({
  page,
}) => {
  await page.goto('/')
  const graph = page.locator('.paper-vertices')
  const members = graph.locator('.member')
  const accentCount = () =>
    graph.locator('button span').evaluateAll((nodes) => {
      const sample = document.createElement('span')
      sample.style.color = 'var(--accent)'
      document.body.appendChild(sample)
      const accent = getComputedStyle(sample).color
      sample.remove()
      return nodes.filter((node) => getComputedStyle(node).backgroundColor === accent).length
    })
  await expect(members).toHaveCount(3)
  await expect(graph.locator('[aria-pressed=true]')).toHaveCount(0)
  expect(await accentCount()).toBe(0)
  await members.first().click()
  await expect(graph.locator('[aria-pressed=true]')).toHaveCount(1)
  await expect.poll(accentCount).toBe(1)
  await page.reload()
  await expect(members).toHaveCount(3)
  expect(await accentCount()).toBe(0)
})

test('looks up a power, downloads a checked witness and exports an identical matrix from Python', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(
    'Independence number of C7 power 7 is at least 3756',
  )
  await expect(page.locator('header')).not.toContainText('Odd Cycles')
  await expect(page.locator('.bound-formula')).toContainText('≥ 3,756')
  await expect(page.locator('.byline')).toHaveText('Itty, Rosin, & Reichman · 14 Dec 2026')
  await expect(button(page, 'Adjacency matrix')).toHaveCount(0)
  await expect(page.getByText('Graph generator')).toHaveCount(0)
  await expect(page.getByLabel('Strong power')).toHaveValue('7')
  await expect(page.locator('.view-tools button')).toHaveText(['Graph', 'Table'])
  await expect(page.locator('.paper-vertices button')).toHaveCount(49)
  await expect(page.locator('.paper-vertices .member')).toHaveCount(3)
  const caption = page.locator('.layer-stepper span')
  const start = await caption.innerText()
  await button(page, 'Next occupied layer').click()
  await expect(caption).not.toHaveText(start)
  await button(page, 'Previous occupied layer').click()
  await expect(caption).toHaveText(start)
  await button(page, 'Table').click()
  const carried = page.locator('[data-kind=carry]').first()
  const coordinates = (await carried.getAttribute('aria-label'))!.match(/\(.*\)/)![0]
  await carried.click()
  await button(page, 'Graph').click()
  await expect(page.locator('.paper-vertices .member.tracked')).toHaveAttribute(
    'aria-label',
    'Inspect vertex ' + coordinates + ', in set',
  )
  await expect(page.locator('.disclaimer')).toContainText('out of date')
  await page.getByLabel('Cycle length').selectOption('5')
  await page.getByLabel('Strong power').selectOption('2')
  await expect(page.locator('.bound-formula')).toContainText('≥ 5')
  await page.reload()
  await expect(page.getByLabel('Cycle length')).toHaveValue('5')
  await expect(page.locator('.byline')).toContainText('Mathew & Östergård (published)')
  await button(page, 'Codewords').click()
  const text = await download(page, 'Download independent set TXT')
  const words = text
    .trim()
    .split('\n')
    .map((line) => line.split(' ').map(Number))
  expect(words.length).toBe(5)
  expect(verify(words, 5, 2).valid).toBe(true)
  await expect(page.locator('.codewords button')).toHaveCount(5)
  await page.keyboard.press('Escape')
  await button(page, 'Adjacency matrix').click()
  await expect(page.locator('.matrix-sample tr')).toHaveCount(12)
  const matrix = await download(page, 'Download adjacency matrix CSV')
  expect(matrix.trim().split('\n')).toHaveLength(25)
  expect(
    execFileSync('python3', ['scripts/odd_cycle.py', '5', '2', '--matrix'], { encoding: 'utf8' }),
  ).toBe(matrix)
})

test('opens each capacity bound at its attaining set', async ({ page }) => {
  await page.goto('/#bounds')
  await expect(page.locator('.rates tbody tr')).toHaveCount(6)
  await expect(page.locator('.rates .rate[target=_blank]')).toHaveText([
    '> 3.25885212713563806',
    '> 5.295569594446965',
    '> 6.302945035465874',
    '> 7.301635537805812',
  ])
  await expect(page.locator('.rates tbody tr').nth(1)).toContainText('Provisional')
  await button(page, 'Contact me').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.disclaimer .contact-email')).toHaveText(
    'Email nathanielitty [at] gmail [dot] com',
  )
  for (const [n, d, size] of [
    [5, 2, 5],
    [7, 10, 134753],
    [9, 3, 81],
    [11, 9, 3245680],
    [13, 6, 62530],
    [15, 8, 8076974],
  ]) {
    const count = size.toLocaleString('en-US')
    await page.getByRole('link', { name: `C${n} lower bound, view ${count} codewords` }).click()
    await expect(page).toHaveURL(new RegExp(`graph=${n}-${d}#codewords$`))
    await expect(page.getByRole('dialog')).toContainText(count + ' codewords')
    await page.keyboard.press('Escape')
    await expect(page.locator('.bound-formula')).toContainText('≥ ' + count)
    await page.goBack()
    await expect(page.locator('.capacity')).toBeVisible()
  }
})

test('checks pasted words locally, catches bad rows and clears stale results', async ({ page }) => {
  await page.goto('/?graph=7-3#sets')
  await button(page, 'Check a set').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).not.toContainText(/SAT|browser|device/)
  const text = dialog.getByRole('textbox', { name: 'Codewords' })
  const check = button(page, 'Check independent set')
  for (const [input, error] of [
    ['0 0 0\n6 6 0', 'Rows 1 and 2 are adjacent'],
    ['0 0 0\n0 0 0', 'appears twice'],
    ['0 0 0\n7 0 0', 'Row 2'],
    ['0 0', '3 integer coordinates'],
  ]) {
    await text.fill(input)
    await check.click()
    await expect(dialog.getByRole('alert')).toContainText(error)
    await expect(button(page, 'Suggest this bound')).toHaveCount(0)
  }
  await text.fill('0 0 0\n6 4 0')
  await check.click()
  await expect(dialog.getByRole('status')).toContainText('Independent set · 2 codewords')
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await expect(button(page, 'Suggest this bound')).toHaveCount(0)
  await dialog.getByLabel('Power').selectOption('2')
  await expect(dialog.getByRole('status')).toHaveCount(0)
  await text.fill('0 0\n2 1')
  await check.click()
  await button(page, 'Show on graph').click()
  await expect(page.locator('.bound-formula button')).toHaveText('2')
  await expect(page.locator('.byline')).toContainText('Custom set')
  await button(page, 'Restore original').click()
  await expect(page.locator('.bound-formula')).toContainText('≥ 10')
})

test('Contact me reveals only the obfuscated address in place', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')
  const contact = button(page, 'Contact me')
  const email = page.locator('.disclaimer .contact-email')
  await expect(contact).toHaveAttribute('aria-expanded', 'false')
  await expect(email).toHaveCount(0)
  await expect(page.locator('.paper-network')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await contact.evaluate((button) => button.scrollIntoView({ block: 'end' }))
  await contact.click()
  await expect(contact).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(email).toHaveText('Email nathanielitty [at] gmail [dot] com')
  await expect(email).toBeInViewport({ ratio: 1 })
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await contact.press('Enter')
  await expect(email).toHaveCount(0)
})

test('the checker validates uploads and offers no submission for a tie', async ({ page }) => {
  await page.goto('/?graph=7-4#sets')
  await button(page, 'Check a set').click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('input[type=file]').setInputFiles('public/constructions/7-4.txt')
  await button(page, 'Check independent set').click()
  await expect(dialog.getByRole('status')).toContainText('108 codewords')
  await expect(button(page, 'Suggest this bound')).toHaveCount(0)
  await button(page, 'Remove file').click()
  await expect(dialog.getByRole('status')).toHaveCount(0)
})

test('pages through a large product, offers generator scripts and avoids dense arrays', async ({
  page,
}) => {
  await page.goto('/?graph=15-10#sets')
  await expect(page.locator('.bound-formula')).toContainText('420,002,648')
  await expect(button(page, 'Download adjacency matrix CSV')).toHaveCount(0)
  await expect(page.locator('.paper-vertices .member').first()).toBeVisible()
  await button(page, 'Table').click()
  await expect(page.locator('.cell-targets button')).toHaveCount(225)
  await button(page, 'Next occupied layer').click()
  await expect(page.locator('.cell-targets [data-kind=start]').first()).toBeVisible()
  await expect(button(page, 'Adjacency matrix')).toHaveCount(0)
  await button(page, 'Codewords').click()
  const script = await download(page, 'Download independent set generator')
  expect(script).toContain('420002648 codewords')
  const pager = page.getByRole('spinbutton', { name: 'Page' })
  await pager.fill(String(Math.ceil(420002648 / 36)))
  await pager.press('Enter')
  await expect(page.locator('.list-nav')).toContainText('420,002,648 of 420,002,648')
  const last = await page.locator('.codewords button').last().innerText()
  const base = (await readFile('public/constructions/15-8-extra.txt', 'utf8'))
    .trim()
    .split('\n')
    .at(-1)!
    .trim()
    .split(/\s+/)
  expect(last).toBe('(' + [...base, '12', '14'].join(', ') + ')')
  await page.locator('.codewords button').last().click()
  await expect(page.locator('.inspector')).toContainText(last)
  await expect(page.locator('.inspector')).toContainText('In the independent set')
  await button(page, 'Graph').click()
  await expect(button(page, 'Inspect vertex ' + last + ', in set')).toHaveClass(/tracked/)
})

test('rejects a malformed witness and permits a retry while leaving graph data available', async ({
  page,
}) => {
  await page.route('**/constructions/7-5.txt', (route) =>
    route.fulfill({ body: '0 0 0 0 0\n'.repeat(367) }),
  )
  await page.goto('/?graph=7-5#sets')
  await expect(page.getByRole('alert')).toContainText('Could not verify')
  await expect(button(page, 'Codewords')).toBeDisabled()
  await expect(page.locator('.bound-formula')).toHaveCount(0)
  await page.unroute('**/constructions/7-5.txt')
  await button(page, 'Try again').click()
  await expect(page.locator('.bound-formula')).toContainText('≥ 367')
})

test('fits the lookup and checker on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 678 })
  await page.goto('/?graph=15-10#sets')
  await expect(page.locator('.bound-formula')).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320)
  await button(page, 'Check a set').click()
  const modal = page.getByRole('dialog')
  expect(await modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Shannon capacity' }).click()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320)
})

test('keeps the same numbered section in full screen and resets it when the power changes', async ({
  page,
}) => {
  await page.goto('/?graph=7-3#sets')
  await button(page, 'Next occupied layer').click()
  await button(page, 'Table').click()
  const cells = await page.locator('.cell-targets button').allTextContents()
  expect(cells).toHaveLength(49)
  await button(page, 'Full screen').click()
  await expect(button(page, 'Exit full screen')).toBeVisible()
  await expect(page.locator('.view-tools button[aria-pressed=true]')).toHaveText('Table')
  await expect(page.locator('.cell-targets button')).toHaveText(cells)
  await button(page, 'Exit full screen').click()
  await expect(page.locator('.cell-targets button')).toHaveText(cells)
  await page.getByLabel('Strong power').selectOption('2')
  await expect(page).toHaveURL(/graph=7-2#sets$/)
  await expect(button(page, 'Graph')).toHaveAttribute('aria-pressed', 'true')
})

test('distinguishes a team certificate, a product using it and a public derivation', async ({
  page,
}) => {
  await page.goto('/?graph=15-9#sets')
  await expect(page.locator('.byline')).toContainText('Itty, Rosin, & Reichman · 18 Dec 2026')
  await button(page, 'Independence numbers').click()
  await expect(page.getByRole('dialog')).toContainText('lower bound on the independence number')
  await expect(page.locator('.all-bounds button')).toHaveCount(60)
  await expect(page.getByRole('dialog')).not.toContainText('†')
  await page.getByRole('button', { name: /C13 power 8, 2,443,369 codewords, lower bound/ }).click()
  await expect(page.locator('.bound-formula')).toContainText('2,443,369')
  await button(page, 'Codewords').click()
  await expect(page.getByRole('dialog')).toContainText('Itty, Rosin, & Reichman · 18 Dec 2026')
  await expect(page.locator('.codewords button')).toHaveCount(36)
  await page.keyboard.press('Escape')
  await page.goto('/?graph=11-9#sets')
  await expect(page.locator('.byline')).toContainText('Z. Sparks (derived)')
})
test('withholds the bound and codewords if a compact witness fails verification', async ({
  page,
}) => {
  await page.route('**/constructions/11-8.json', (r) =>
    r.fulfill({ json: { n: 11, size: 594052, rows: [] } }),
  )
  await page.goto('/?graph=11-8#sets')
  await expect(page.getByRole('alert')).toContainText('Could not verify')
  await expect(button(page, 'Codewords')).toBeDisabled()
  await expect(page.locator('.bound-formula')).toHaveCount(0)
})

test('keeps data references and reuse terms with the corresponding codewords', async ({ page }) => {
  for (const [id, credit, license] of [
    ['7-4', 'Vesel & Žerovnik', 'CC BY 4.0'],
    ['7-6', 'Oleksii Stavriianov', 'CC BY 4.0'],
    ['11-9', 'Pjotr Buys', 'Apache License 2.0'],
    ['15-9', 'Henry Chan Jung', 'CC BY 4.0'],
  ]) {
    await page.goto('/?graph=' + id + '#codewords')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText(credit)
    await expect(dialog.getByRole('link', { name: license })).toBeVisible()
  }
})
