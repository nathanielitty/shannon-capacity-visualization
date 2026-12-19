import { test, expect, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('inspects, edits and restores the starting construction', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.graph-counts')).toContainText('343 vertices · 4,459 edges')
  await expect(button(page, 'Start rotation')).toBeVisible()
  await button(page, 'View vertices').click()
  await button(page, '(0, 0, 0)').click()
  await button(page, 'Remove from set').click()
  await expect(page.locator('.set-size strong')).toHaveText('32')
  const graph = page.locator('canvas')
  await graph.press('Enter')
  await button(page, 'Add to set').click()
  await expect(page.locator('.set-size strong')).toHaveText('33')
  await graph.press(']')
  await expect(page.locator('.inspector')).toContainText('Adjacent')
  await expect(button(page, 'Add to set')).toHaveCount(0)
  await button(page, 'Restore').click()
  await expect(page.locator('.attribution')).toContainText('Cyclic layers')
})

test('changes the graph without losing keyboard focus and resets the camera', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('/')
  for (const direction of ['Increase', 'Decrease', 'Increase', 'Decrease']) {
    const step = button(page, direction + ' strong power')
    await step.click()
    await expect(page.locator('.set-size strong')).toHaveText(
      direction === 'Increase' ? '108' : '33',
    )
    await expect(step).toBeFocused()
  }
  await button(page, 'Lattice').click()
  await button(page, 'Zoom in').click()
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('110%')
  await button(page, 'Reset view').click()
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('100%')
  await button(page, 'Grid').click()
  await button(page, 'Next slice').click()
  await expect(page.getByLabel('Slice', { exact: true })).toHaveValue('2')
  await button(page, 'Expand graph').click()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('navigation')).toBeVisible()
  expect(errors).toEqual([])
})

test('validates imported coordinates and preserves a custom set across tabs', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Import a construction').click()
  const text = page.getByRole('textbox', { name: 'Vertices or SAT model' })
  await text.fill('0 0 0\n6 6 0')
  await button(page, 'Verify and open').click()
  await expect(page.getByRole('alert')).toContainText('adjacent')
  await text.fill('0 0 0\n6 4 0')
  await button(page, 'Verify and open').click()
  await expect(page.locator('.set-size strong')).toHaveText('2')
  await page.getByRole('link', { name: 'Bounds' }).click()
  await button(page, 'Open your set').click()
  await expect(page.locator('.set-size strong')).toHaveText('2')
})

test('follows a catalog link and drills into a pair in the entire tenth power', async ({
  page,
}) => {
  await page.goto('/#constructions')
  await button(page, 'Cycle 7').click()
  await page.getByRole('button', { name: /Open C7 power 10/ }).click()
  await expect(page.locator('.set-size strong')).toHaveText('134,753', { timeout: 20000 })
  await expect(page).toHaveURL(/graph=7-10/)
  await button(page, 'View vertices').click()
  const dialog = page.getByRole('dialog')
  const cells = dialog.locator('.matrix button')
  await expect(cells).toHaveCount(49)
  expect((await cells.allTextContents()).reduce((s, x) => s + Number(x), 0)).toBe(134753)
  await cells.first().click()
  await dialog.locator('.vertex-list button').first().click()
  await expect(page.locator('.inspector')).toContainText('In the independent set')
})

test('fits mobile views and scrolls the selected point into view', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/')
  await button(page, 'Grid').click()
  await button(page, 'View vertices').click()
  await button(page, '(0, 0, 0)').click()
  await expect(page.locator('.inspector')).toBeInViewport()
  for (const tab of ['Constructions', 'Bounds', 'SAT Lab', 'Explorer']) {
    await page.getByRole('link', { name: tab, exact: true }).click()
    await expect(page.locator('nav a[aria-current]')).toHaveText(tab)
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('lets a visitor pause, drag, zoom, and resume rotation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await button(page, 'Pause rotation').click()
  const canvas = page.locator('canvas')
  const bounds = await canvas.boundingBox()
  if (!bounds) throw new Error('Missing graph')
  await page.mouse.move(bounds.x + 100, bounds.y + 200)
  await page.mouse.down()
  await page.mouse.move(bounds.x + 210, bounds.y + 175, { steps: 6 })
  await page.mouse.up()
  await page.mouse.wheel(0, -70)
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('110%')
  await button(page, 'Start rotation').click()
  await expect(button(page, 'Pause rotation')).toHaveAttribute('aria-pressed', 'true')
})
