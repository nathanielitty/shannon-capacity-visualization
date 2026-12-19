import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const tab = (page: Page, name: string) => page.getByRole('link', { name, exact: true })

test('keeps the layer and inspected vertex on return from Bounds', async ({ page }) => {
  await page.goto('/?graph=7-3')
  await button(page, 'Layer 0, 3 words').click()
  await button(page, 'Inspect vertex (5, 0, 0)').click()
  const inspector = page.getByRole('region', { name: 'Vertex details' })
  await expect(inspector).toContainText('(5, 6, 6)')
  await expect(page.locator('.layer-choice circle.touching')).toHaveCount(3)
  await tab(page, 'Bounds').click()
  await expect(button(page, 'Open power 3')).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('.bound-row[data-best]')).toHaveAccessibleName('Open power 10')
  await expect(button(page, 'Open power 5').locator('.bound-gap')).toHaveText('0.059801')
  await expect(button(page, 'Open power 10').locator('.bound-gap')).toHaveText('0.059646')
  await page.goBack()
  await expect(inspector).toContainText('(5, 6, 6)')
  await expect(button(page, 'Layer 0, 3 words')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('main')).toHaveCount(1)
})

test('restores the correct catalog entry while traversing history', async ({ page }) => {
  await page.goto('/?graph=7-5')
  await expect(page.locator('.set-size strong')).toHaveText('367')
  await tab(page, 'Bounds').click()
  await button(page, 'Open power 7').click()
  await expect(page.locator('.set-size strong')).toHaveText('3,670')
  await page.goBack()
  await expect(page.locator('.bounds-page')).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/graph=7-5$/)
  await expect(page.locator('.set-size strong')).toHaveText('367')
  await page.goForward()
  await expect(button(page, 'Open power 7')).toHaveAttribute('aria-current', 'true')
})

test('uses matching bottom-left origins in graph and pair counts', async ({ page }) => {
  await page.goto('/?graph=7-5')
  await button(page, 'Pair counts').click()
  const cells = page.locator('.pair-view .matrix-row')
  await expect(cells.first().locator('span')).toHaveText('6')
  await expect(cells.last().locator('span')).toHaveText('0')
  const first = cells.first().locator('button').first()
  await first.press('ArrowUp')
  const bottomLeft = cells.last().locator('button').first()
  await expect(bottomLeft).toBeFocused()
  await bottomLeft.press('End')
  await expect(cells.last().locator('button').last()).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(bottomLeft).toBeFocused()
  await bottomLeft.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('.vertex-list button')).toHaveCount(8)
  await dialog.locator('.vertex-list button').first().click()
  await expect(page.locator('.paper-vertices button.tracked')).toHaveAttribute(
    'data-coordinates',
    '00',
  )
})

test('treats multi-digit symbols as distinct coordinates', async ({ page }) => {
  await page.goto('/?graph=15-1')
  await button(page, 'View vertices').click()
  const dialog = page.getByRole('dialog')
  const filter = dialog.getByRole('searchbox')
  await filter.fill('1')
  await expect(dialog).toContainText('No matching vertices')
  await filter.fill('(10)')
  await expect(dialog.locator('.vertex-list button')).toHaveText(['(10)'])
})

test('retains the selected dimensions of a graph without a catalog entry', async ({ page }) => {
  await page.goto('/?graph=9-3')
  await button(page, 'Increase strong power').click()
  await expect(page).toHaveURL(/graph=9-4/)
  await page.reload()
  await expect(page.locator('main h1')).toContainText('Empty set')
  await expect(page.locator('.graph-counts')).toContainText('6,561 vertices')
  await expect(page.locator('.verified')).toHaveCount(0)
  await tab(page, 'Verify').click()
  await expect(page.getByRole('combobox', { name: 'Cycle length' })).toHaveValue('9')
  await expect(page.getByRole('combobox', { name: 'Power' })).toHaveValue('4')
})

test('cancelling a pending check cannot display a stale result', async ({ page }) => {
  await page.goto('/#sat')
  await page.getByRole('combobox', { name: 'Power' }).selectOption('5')
  let release!: () => void
  const blocked = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/constructions/7-5.txt', async (route) => {
    await blocked
    await route.abort()
  })
  const requested = page.waitForRequest('**/constructions/7-5.txt')
  await button(page, 'Check target').click()
  await requested
  await button(page, 'Cancel').click()
  release()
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
  await expect(page.locator('.attribution a')).toHaveCount(0)
  await page.unroute('**/constructions/7-5.txt')
  await button(page, 'Restore').click()
  await expect(page.locator('.set-size strong')).toHaveText('367')
  await expect(page.getByRole('alert')).toHaveCount(0)
})
