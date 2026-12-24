import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const tab = (page: Page, name: string) => page.getByRole('link', { name, exact: true })

test('keeps the layer and inspected vertex on return from Shannon capacity', async ({ page }) => {
  await page.goto('/?graph=7-3')
  await button(page, 'Layer 0, 3 words').click()
  await button(page, 'Inspect vertex (5, 0, 0)').click()
  const inspector = page.getByRole('region', { name: 'Vertex details' })
  await expect(inspector).toContainText('(5, 6, 6)')
  await expect(page.locator('.layer-choice circle.touching')).toHaveCount(3)
  await tab(page, 'Shannon capacity').click()
  await expect(page.getByRole('heading', { name: 'Shannon capacity' })).toBeVisible()
  await page.goBack()
  await expect(inspector).toContainText('(5, 6, 6)')
  await expect(button(page, 'Layer 0, 3 words')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('main')).toHaveCount(1)
})

test('restores the correct catalog entry while traversing history', async ({ page }) => {
  await page.goto('/?graph=7-5')
  await expect(page.locator('.bound-formula button')).toHaveText('367')
  await tab(page, 'Shannon capacity').click()
  await page.getByRole('link', { name: /C5 lower bound/ }).click()
  await expect(page.getByRole('dialog')).toContainText('5 codewords')
  await page.goBack()
  await expect(page.locator('.capacity')).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/graph=7-5$/)
  await expect(page.locator('.bound-formula button')).toHaveText('367')
  await page.goForward()
  await expect(page.locator('.capacity')).toBeVisible()
})

test('uses matching bottom-left origins in graph and table', async ({ page }) => {
  await page.goto('/?graph=5-2')
  await button(page, 'Table').click()
  const cells = page.locator('.cell-targets button')
  await cells.first().press('ArrowUp')
  const bottomLeft = cells.nth(20)
  await expect(bottomLeft).toBeFocused()
  await bottomLeft.press('End')
  await expect(cells.last()).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(bottomLeft).toBeFocused()
  await bottomLeft.press('Enter')
  await expect(page.locator('.inspector')).toContainText('(0, 0)')
  await button(page, 'Graph').click()
  await expect(page.locator('.paper-vertices button.tracked')).toHaveAttribute(
    'data-coordinates',
    '00',
  )
})

test('treats multi-digit symbols as distinct coordinates', async ({ page }) => {
  await page.goto('/?graph=15-1')
  await button(page, 'Codewords').click()
  const dialog = page.getByRole('dialog')
  const filter = dialog.getByRole('searchbox')
  await filter.fill('1')
  await expect(dialog).toContainText('No matching vertices')
  await filter.fill('(10)')
  await expect(dialog.locator('.vertex-list button')).toHaveText(['(10)'])
})

test('loads a product for a graph without a direct catalog entry', async ({ page }) => {
  await page.goto('/?graph=9-3')
  await page.getByLabel('Strong power').selectOption('4')
  await expect(page).toHaveURL(/graph=9-4/)
  await page.reload()
  await expect(page.locator('.byline')).toContainText('Product of')
  await expect(page.locator('.graph-counts')).toContainText('6,561 vertices')
  await expect(page.locator('.bound-formula button')).toHaveText('324')
  await tab(page, 'SAT').click()
  await expect(page.getByRole('combobox', { name: 'Cycle length' })).toHaveValue('9')
  await expect(page.getByRole('combobox', { name: 'Power' })).toHaveValue('4')
  await expect(page.getByLabel('Target k')).toHaveValue('324')
})

test('cancelling a pending check cannot display a stale result', async ({ page }) => {
  await page.goto('/#sat')
  await page.getByRole('combobox', { name: 'Power' }).selectOption('5')
  // Hold the first job inside the worker. Cancelling it also aborts any in-flight
  // script request, so blocking the request itself would race the browser.
  await page.route(
    '**/solver.worker-*.js',
    (route) =>
      route.fulfill({
        contentType: 'application/javascript',
        headers: { 'Cache-Control': 'no-store' },
        body: 'self.onmessage = () => {}',
      }),
    { times: 1 },
  )
  const started = page.waitForEvent('worker', (worker) => worker.url().includes('solver.worker-'))
  await button(page, 'Check target').click()
  const worker = await started
  const stopped = worker.waitForEvent('close')
  await button(page, 'Cancel').click()
  await stopped
  await expect(button(page, 'Check target')).toBeEnabled()
  await expect(page.locator('.sat-outcome')).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Power' }).selectOption('3')
  await button(page, 'Check target').click()
  await expect(page.locator('.sat-outcome')).toContainText('33 distinct vertices')
})

test('keeps the graph usable when a catalog file fails validation', async ({ page }) => {
  await page.route('**/constructions/7-5.txt', (route) =>
    route.fulfill({ body: '0 0 0 0 0\n'.repeat(367) }),
  )
  await page.goto('/?graph=7-5')
  await expect(page.getByRole('alert')).toContainText('Could not verify')
  await expect(page.locator('.verified')).toHaveCount(0)
  await expect(page.locator('.byline a')).toHaveCount(0)
  await page.unroute('**/constructions/7-5.txt')
  await expect(page.locator('.paper-vertices button')).toHaveCount(49)
  await button(page, 'Try again').click()
  await expect(page.locator('.bound-formula button')).toHaveText('367')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('uses one figure across full screen, browser history and Escape', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 864 })
  await page.goto('/?graph=7-3&layer=0&view=table#explorer')
  const box = button(page, 'Box 9, (5, 6, 6), from another plane').first()
  await box.click()
  const expand = button(page, 'Full screen')
  const exit = button(page, 'Exit full screen')
  const inspector = page.getByRole('region', { name: 'Vertex details' })
  const table = page.locator('.board')
  const width = await table.evaluate((b) => b.clientWidth)
  expect(width).toBeGreaterThan(550)
  await expand.click()
  await expect(exit).toBeVisible()
  await expect(exit).toBeFocused()
  expect(await table.evaluate((b) => b.clientWidth)).toBeGreaterThan(width)
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await page.goBack()
  await expect(expand).toBeVisible()
  await expect(inspector).toContainText('(5, 6, 6)')
  await expect(box).toHaveClass(/tracked/)
  await page.goForward()
  await expect(exit).toBeVisible()
  await button(page, 'Graph').click()
  await page.keyboard.press('Escape')
  await expect(expand).toBeFocused()
  await expect(button(page, 'Layer 6, 7 words')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Inspect vertex (5, 6, 6), in set')).toHaveClass(/tracked/)
  await expect(page.getByRole('main')).toHaveCount(1)
})
test('makes the diagram primary and keeps the contact note concise', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 864 })
  await page.goto('/')
  await expect(page.locator('.paper-network')).toBeVisible()
  expect(await page.locator('.paper-network').evaluate((el) => el.clientWidth)).toBeGreaterThan(620)
  await expect(page.locator('.disclaimer p').last()).toHaveText(
    /Values may be out of date\. Last updated \d+ \w+ \d{4}\./,
  )
  await expect(page.locator('.disclaimer a, .byline a')).toHaveCount(0)
  await expect(page.locator('.disclaimer')).not.toContainText('Include the full set of codewords')
  await page.setViewportSize({ width: 390, height: 844 })
  const rect = await page.locator('.paper-network').boundingBox()
  expect(rect!.y + rect!.height).toBeLessThan(700)
  await button(page, 'Full screen').click()
  await expect(button(page, 'Exit full screen')).toBeInViewport()
  await expect(page.locator('.paper-network')).toBeInViewport()
  await button(page, 'Exit full screen').click()
  await expect(page.getByLabel('Strong power')).toHaveValue('7')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390)
})

test('keeps all three tabs available and carries the size of a paged set into SAT', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/?graph=15-10')
  await expect(page.locator('.bound-formula button')).toHaveText('420,002,648')
  const nav = page.getByRole('navigation')
  await expect(nav.getByRole('link')).toHaveText(['Independent sets', 'Shannon capacity', 'SAT'])
  for (const name of ['Shannon capacity', 'SAT', 'Independent sets']) {
    const link = nav.getByRole('link', { name, exact: true })
    await link.click()
    await expect(link).toHaveAttribute('aria-current', 'page')
    if (name === 'SAT') await expect(page.getByLabel('Target k')).toHaveValue('420002648')
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320)
    await expect(page.getByRole('link', { name: 'Paper', exact: true })).toBeInViewport()
  }
})

test('waits for activation before inspecting a graph vertex or table entry', async ({ page }) => {
  await page.goto('/?graph=5-2')
  const vertex = button(page, 'Inspect vertex (0, 0), in set')
  const marks = page.locator('.tracked, .incident, .neighbor, .inspector')
  await vertex.hover()
  await vertex.press('ArrowUp')
  await expect(marks).toHaveCount(0)
  await vertex.click()
  await button(page, 'Inspect vertex (3, 4), in set').hover()
  await expect(vertex).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.inspector')).toContainText('(0, 0)')
  await page.keyboard.press('Escape')
  await page.locator('.paper-table button').first().hover()
  await expect(marks).toHaveCount(0)
  await button(page, 'Table').click()
  const box = page.locator('.cell-targets button[data-kind]').first()
  await box.hover()
  await expect(marks).toHaveCount(0)
  await box.press('Enter')
  await expect(page.locator('.cell-targets .tracked')).toHaveCount(4)
  await page.keyboard.press('Escape')
  await expect(marks).toHaveCount(0)
})
