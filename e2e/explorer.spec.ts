import { test, expect, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('opens the seventh power from the original Explorer link and returns to it on reset', async ({
  page,
}) => {
  await page.goto('/#explorer')
  await expect(button(page, 'Graph')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.identity h1')).toContainText('Product of 367 and 10')
  await expect(page.locator('.set-size strong')).toHaveText('3,670')
  await button(page, 'Decrease strong power').click()
  await expect(page).toHaveURL(/graph=7-6#explorer$/)
  await button(page, 'Reset graph').click()
  await expect(page).toHaveURL(/graph=7-7#explorer$/)
  await expect(page.locator('.set-size strong')).toHaveText('3,670')
  await page.reload()
  await expect(page.locator('.set-size strong')).toHaveText('3,670')
})

test('inspects, edits and restores the 33-word construction', async ({ page }) => {
  await page.goto('/?graph=7-3')
  await expect(page.locator('.graph-counts')).toContainText('343 vertices · 4,459 edges')
  await expect(button(page, 'Graph')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.paper-vertices button')).toHaveCount(49)
  await expect(page.locator('canvas')).toHaveCount(0)
  await button(page, 'View vertices').click()
  await button(page, '(0, 0, 0)').click()
  await button(page, 'Remove from set').click()
  await expect(page.locator('.set-size strong')).toHaveText('32')
  await button(page, 'Cube').click()
  const graph = page.locator('canvas')
  await graph.press('Enter')
  await button(page, 'Add to set').click()
  await expect(page.locator('.set-size strong')).toHaveText('33')
  await graph.press(']')
  await expect(page.locator('.inspector')).toContainText('Adjacent')
  await expect(button(page, 'Add to set')).toHaveCount(0)
  await button(page, 'Restore').click()
  await expect(page.locator('.identity h1')).toContainText('Cyclic layers')
})

test('changes the graph without losing keyboard focus and resets the camera', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('/?graph=7-3')
  for (const direction of ['Increase', 'Decrease', 'Increase', 'Decrease']) {
    const step = button(page, direction + ' strong power')
    await step.click()
    await expect(page.locator('.set-size strong')).toHaveText(
      direction === 'Increase' ? '108' : '33',
    )
    await expect(step).toBeFocused()
  }
  await button(page, 'Cube').click()
  await button(page, 'Zoom in').click()
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('110%')
  await button(page, 'Reset view').click()
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('100%')
  await button(page, 'Graph').click()
  await button(page, 'Layer 1, 4 words').click()
  await expect(page.locator('.paper-vertices .member')).toHaveCount(4)
  await button(page, 'Expand graph').click()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('navigation')).toBeVisible()
  expect(errors).toEqual([])
})

test('validates imported coordinates and preserves a custom set across tabs', async ({ page }) => {
  await page.goto('/?graph=7-3')
  await button(page, 'Import a construction').click()
  const text = page.getByRole('textbox', { name: 'Vertices or SAT model' })
  await text.fill('0 0 0\n6 6 0')
  await button(page, 'Verify and open').click()
  await expect(page.getByRole('alert')).toContainText('adjacent')
  await text.fill('0 0 0\n6 4 0')
  await button(page, 'Verify and open').click()
  await expect(page.locator('.set-size strong')).toHaveText('2')
  await page.getByRole('link', { name: 'Shannon capacity' }).click()
  await page.getByRole('link', { name: 'Explorer' }).click()
  await expect(page.locator('.set-size strong')).toHaveText('2')
})

test('follows a catalog link and drills into a pair in the entire tenth power', async ({
  page,
}) => {
  await page.goto('/#constructions')
  await button(page, 'All lower bounds').click()
  await page.getByRole('button', { name: /C7 power 10/ }).click()
  await page.getByRole('link', { name: 'Open in Explorer' }).click()
  await expect(page.locator('.set-size strong')).toHaveText('134,753', { timeout: 20000 })
  await expect(page).toHaveURL(/graph=7-10/)
  await expect(button(page, 'Graph')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Pair counts').click()
  await expect(page.locator('.pair-view .matrix button')).toHaveCount(49)
  await button(page, 'View vertices').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('.vertex-list')).toBeVisible()
  await dialog.getByRole('button', { name: 'Pair counts' }).click()
  const cells = dialog.locator('.matrix button')
  await expect(cells).toHaveCount(49)
  expect(
    (await cells.allTextContents()).reduce((s, x) => s + Number(x.replaceAll(',', '')), 0),
  ).toBe(134753)
  await cells.first().click()
  await dialog.locator('.vertex-list button').first().click()
  await expect(page.locator('.inspector')).toContainText('In the independent set')
})

test('fits mobile views and scrolls the selected point into view', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/#explorer')
  await button(page, 'Graph').click()
  await button(page, 'View vertices').click()
  await page.getByRole('dialog').locator('.vertex-list button').first().click()
  await expect(page.locator('.inspector')).toBeInViewport()
  for (const tab of ['Independent sets', 'Shannon capacity', 'Explorer']) {
    await page.getByRole('link', { name: tab, exact: true }).click()
    await expect(page.locator('nav a[aria-current]')).toHaveText(tab)
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('lets a visitor pause, drag, zoom, and resume rotation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#explorer')
  await button(page, 'Cube').click()
  await expect(button(page, 'Start rotation')).toHaveAttribute('aria-pressed', 'false')
  await button(page, 'Start rotation').click()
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

test('links all five words and numbered squares of Figure 1 across both seams', async ({
  page,
}) => {
  await page.goto('/?graph=5-2')
  await expect(page.locator('.paper-network path')).toHaveCount(100)
  await expect(page.locator('.paper-network path.wrap')).toHaveCount(28)
  await expect(page.locator('.paper-vertices .member')).toHaveText(['00', '21', '42', '13', '34'])
  const rows = await page.locator('.paper-table > *').allTextContents()
  expect(rows.map((c) => c || '.').join('')).toBe('.4455' + '344.3' + '3.223' + '1122.' + '11.55')
  const vertex = button(page, 'Inspect vertex (3, 4), in set')
  await vertex.click()
  await expect(page.locator('.paper-table .tracked')).toHaveCount(4)
  await expect(page.locator('.paper-table .tracked').first()).toHaveText('5')
  await expect(page.locator('.paper-network .incident')).toHaveCount(8)
  await expect(page.locator('.paper-network .neighbor')).toHaveCount(8)
  await vertex.press('ArrowUp')
  await expect(button(page, 'Inspect vertex (3, 0)')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.inspector')).toContainText('Adjacent')
  await expect(button(page, 'Add to set')).toHaveCount(0)
  await button(page, 'Square 3, (4, 2)').first().click()
  await expect(page.locator('.inspector')).toContainText('(4, 2)')
})

test('distinguishes word layers from boxes carried into a packing plane', async ({ page }) => {
  await page.goto('/?graph=7-3')
  await button(page, 'Layer 0, 3 words').click()
  await expect(page.locator('.paper-table')).toHaveCount(0)
  await button(page, 'Inspect vertex (5, 0, 0)').click()
  await expect(page.locator('.inspector')).toContainText('(5, 6, 6)')
  await expect(button(page, 'Add to set')).toHaveCount(0)
  await button(page, 'Packing').click()
  await expect(page.locator('.packing-key')).toContainText('7 from plane 6')
  await expect(page.locator('.packing-key')).toContainText('9 empty cells')
  const owner = button(page, 'Inspect box (5, 6, 6)')
  await expect(owner).toHaveCount(4)
  await owner.first().click()
  await expect(page.locator('.inspector')).toContainText('(5, 6, 6)')
  await button(page, 'Cube').click()
  await expect(page.locator('.inspector')).toContainText('(5, 6, 6)')
  await button(page, 'Graph').click()
  await expect(button(page, 'Layer 6, 7 words')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Inspect vertex (5, 6, 6), in set')).toHaveClass(/tracked/)
  await button(page, 'Layer 0, 3 words').click()
  await button(page, 'Packing').click()
  await owner.first().click()
  await button(page, 'Remove from set').click()
  await expect(page.locator('.packing-key')).toContainText('6 from plane 6')
  await button(page, 'Plane 6, 6 origins').click()
  await expect(page.locator('.packing-key')).toContainText('6 start here')
})

test('keeps the complete square and keyboard wrap on the large cycle', async ({ page }) => {
  await page.goto('/?graph=15-2')
  await expect(page.locator('.paper-vertices .member')).toHaveCount(52)
  await button(page, 'Packing').click()
  await expect(page.locator('.cell-targets button')).toHaveCount(225)
  await expect(page.locator('.cell-targets [aria-label^="Inspect box"]')).toHaveCount(208)
  await expect(page.locator('.packing-key')).toContainText('17 empty cells')
  await page.setViewportSize({ width: 901, height: 800 })
  const packing = page.locator('.packing')
  await expect.poll(() => packing.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  const cells = page.locator('.cell-targets button')
  await cells.first().press('ArrowUp')
  await expect(cells.nth(210)).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(cells.last()).toBeFocused()
})

test('changes pair axes and follows a cell to a specific section in power four', async ({
  page,
}) => {
  await page.goto('/?graph=7-4')
  await expect(page.locator('.set-size strong')).toHaveText('108')
  await button(page, 'Pair counts').click()
  await page.getByRole('combobox', { name: 'Rows', exact: true }).selectOption('0')
  await expect(page.getByRole('combobox', { name: 'Columns', exact: true })).toHaveValue('1')
  await page.getByRole('combobox', { name: 'Columns', exact: true }).selectOption('3')
  await page.locator('.pair-view .matrix button[aria-disabled="false"]').first().click()
  await expect(page.locator('.filter-tag')).toContainText('position 4')
  await page.locator('.vertex-list button').first().click()
  await expect(button(page, 'Graph')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.inspector')).toContainText('In the independent set')
  await button(page, 'Close vertex details').click()
  const coord = page.getByLabel('Coordinate 4')
  await coord.selectOption('0')
  await button(page, 'Next occupied cube').click()
  await expect(coord).toHaveValue('1')
})

test('shows each word in its own layer preview and retains keyboard focus when switching layers', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 })
  await page.goto('/?graph=7-3')
  const layers = page.getByRole('group', { name: 'Word layers' })
  await expect(layers.locator('circle')).toHaveCount(33)
  const previews = await layers.getByRole('button').evaluateAll((elements) =>
    elements.map((el) => ({
      row: el.getBoundingClientRect().top,
      size: el.querySelectorAll('circle').length,
    })),
  )
  expect(new Set(previews.map((p) => p.row)).size).toBe(1)
  expect(previews.map((p) => p.size)).toEqual([3, 4, 6, 3, 7, 3, 7])
  const layer = button(page, 'Layer 0, 3 words')
  await layer.press('Enter')
  await expect(layer).toBeFocused()
  await expect(layer).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.paper-vertices .member')).toHaveCount(3)
  await expect(page.locator('.paper-table')).toHaveCount(0)
})

test('links the Polak and Schrijver construction and its product in Explorer', async ({ page }) => {
  await page.goto('/?graph=7-3')
  await button(page, '367 words · Power 5').click()
  await expect(page.locator('.set-size strong')).toHaveText('367')
  await expect(page.locator('.attribution a')).toHaveAttribute(
    'href',
    'https://arxiv.org/abs/1808.07438',
  )
  await button(page, '3,670 words · Power 7 product').click()
  await expect(page.locator('.set-size strong')).toHaveText('3,670')
  await expect(button(page, 'Torus')).toHaveCount(0)
})

test('opens the 367-word example on a most populated layer and keeps its coordinates across views', async ({
  page,
}) => {
  await page.goto('/?graph=7-5')
  await expect(button(page, 'Graph')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.set-size strong')).toHaveText('367')
  await expect(page.locator('.paper-vertices .member')).toHaveCount(2)
  await expect(page.getByLabel('Coordinate 4')).toHaveValue('0')
  await expect(page.getByLabel('Coordinate 5')).toHaveValue('3')
  await expect(button(page, 'Inspect vertex (5, 0, 0, 0, 3), in set')).toBeVisible()
  await button(page, 'Layer 1, 1 word').click()
  await button(page, 'Packing').click()
  await expect(button(page, 'Plane 1, 1 origin')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Cube').click()
  await button(page, 'Graph').click()
  await expect(button(page, 'Layer 1, 1 word')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Next occupied cube').click()
  await expect(page.getByLabel('Coordinate 4')).toHaveValue('1')
  await expect(page.getByLabel('Coordinate 5')).toHaveValue('3')
  await button(page, 'Previous occupied cube').click()
  await expect(page.locator('.paper-vertices .member')).toHaveCount(2)
})

test('keeps the linked construction on Verify, including after reload', async ({ page }) => {
  await page.goto('/?graph=7-7#sat')
  await expect(page.getByLabel('Target k')).toHaveValue('3670')
  await page.reload()
  await expect(page.getByLabel('Target k')).toHaveValue('3670')
  await button(page, 'Check target').click()
  await expect(page.locator('.sat-outcome')).toContainText('3,670 distinct vertices')
  await page.getByRole('link', { name: 'Explorer', exact: true }).click()
  await expect(page.locator('.set-size strong')).toHaveText('3,670')
  await expect(button(page, 'Graph')).toHaveAttribute('aria-pressed', 'true')
})

test('applies the system theme and keeps a manual choice across routes and reloads', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/#explorer')
  const header = page.locator('.topbar')
  await expect(header.getByRole('button', { name: 'Suggest an update' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await button(page, 'Cube').click()
  await button(page, 'Zoom in').click()
  const corner = () =>
    page
      .locator('canvas')
      .evaluate((canvas: HTMLCanvasElement) =>
        Array.from(canvas.getContext('2d')!.getImageData(1, 1, 1, 1).data),
      )
  await expect.poll(corner).toEqual([27, 27, 26, 255])
  await button(page, 'Switch to light mode').click()
  await expect.poll(corner).toEqual([250, 249, 245, 255])
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('110%')
  await page.getByRole('link', { name: 'Verify', exact: true }).click()
  await page.reload()
  await expect(button(page, 'Switch to dark mode')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})
