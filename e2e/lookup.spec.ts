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

test('looks up a power, downloads a checked witness and exports an identical matrix from Python', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Independent sets')
  await expect(page.locator('.preview-word')).toHaveCount(33)
  await expect(page.locator('.disclaimer')).toContainText('outdated')
  await page.getByLabel('Cycle length').selectOption('5')
  await page.getByLabel('Strong power').selectOption('2')
  await expect(page.locator('.bound-formula')).toContainText('≥ 5')
  await page.reload()
  await expect(page.getByLabel('Cycle length')).toHaveValue('5')
  const text = await download(page, 'Download independent set TXT')
  const words = text
    .trim()
    .split('\n')
    .map((line) => line.split(' ').map(Number))
  expect(words.length).toBe(5)
  expect(verify(words, 5, 2).valid).toBe(true)
  await button(page, 'View independent set').click()
  await expect(page.locator('.codewords span')).toHaveCount(5)
  await page.keyboard.press('Escape')
  await button(page, 'View adjacency matrix').click()
  await expect(page.locator('.matrix-sample tr')).toHaveCount(12)
  await page.keyboard.press('Escape')
  const matrix = await download(page, 'Download adjacency matrix CSV')
  expect(matrix.trim().split('\n')).toHaveLength(25)
  const generator = await download(page, 'Download Python graph generator')
  expect(
    execFileSync('python3', ['-', '5', '2', '--matrix'], { input: generator, encoding: 'utf8' }),
  ).toBe(matrix)
})

test('opens each capacity bound at its attaining set', async ({ page }) => {
  await page.goto('/#bounds')
  await expect(page.locator('.rates tbody tr')).toHaveCount(6)
  for (const [n, d, size] of [
    [5, 2, 5],
    [7, 10, 134753],
    [9, 3, 81],
    [11, 6, 21909],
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
  await page.goto('/')
  await button(page, 'Check a set').click()
  const dialog = page.getByRole('dialog')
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
  await button(page, 'Open in Explorer').click()
  await expect(page.locator('.set-size strong')).toHaveText('2')
  await expect(page.locator('.identity h1')).toContainText('Custom construction')
  await page.getByRole('link', { name: 'Independent sets' }).click()
  await expect(page.locator('.bound-formula')).toContainText('≥ 10')
})

test('the update flow checks uploads and offers no submission for a tie', async ({ page }) => {
  await page.goto('/?graph=7-4#sets')
  await button(page, 'Suggest an update').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('complete independent set')
  await expect(dialog.getByRole('link', { name: /report a correction/ })).toHaveAttribute(
    'href',
    /github.com\/nathanielitty\/shannon-capacity-visualization\/issues\/new/,
  )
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
  await button(page, 'Use Python').click()
  await expect(page.getByRole('dialog')).toContainText('python odd_cycle.py 15 10 --matrix')
  await page.keyboard.press('Escape')
  const script = await download(page, 'Download independent set generator')
  expect(script).toContain('420002648 codewords')
  await button(page, 'View independent set').click()
  const pager = page.getByRole('spinbutton', { name: 'Page' })
  await pager.fill(String(Math.ceil(420002648 / 36)))
  await pager.press('Enter')
  await expect(page.locator('.list-nav')).toContainText('420,002,648 of 420,002,648')
  const last = await page.locator('.codewords span').last().innerText()
  const base = (await readFile('public/constructions/15-8-extra.txt', 'utf8'))
    .trim()
    .split('\n')
    .at(-1)!
    .trim()
    .split(/\s+/)
  expect(last).toBe('(' + [...base, '12', '14'].join(', ') + ')')
})

test('rejects a malformed witness and permits a retry while leaving graph data available', async ({
  page,
}) => {
  await page.route('**/constructions/7-5.txt', (route) =>
    route.fulfill({ body: '0 0 0 0 0\n'.repeat(367) }),
  )
  await page.goto('/?graph=7-5#sets')
  await expect(page.getByRole('alert')).toContainText('Could not verify')
  await expect(button(page, 'Download independent set TXT')).toBeDisabled()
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
