import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('matches the five-cycle figure and follows a split square back to Graph', async ({ page }) => {
  await page.goto('/?graph=5-2')
  await expect(page.locator('.paper-table')).toBeVisible()
  const figure = await page.locator('.paper-table > *').allTextContents()
  await button(page, 'Table').click()
  const cells = page.locator('.cell-targets button')
  await expect(cells).toHaveCount(25)
  expect(await cells.allTextContents()).toEqual(figure)
  expect(figure.map((cell) => cell || '.').join('')).toBe('.4455344.33.2231122.11.55')
  await cells.nth(3).press('ArrowUp')
  await expect(cells.nth(23)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.cell-targets .tracked')).toHaveText(['5', '5', '5', '5'])
  await button(page, 'Graph').click()
  await expect(button(page, 'Inspect vertex (3, 4), in set')).toHaveClass(/tracked/)
  await expect(page.locator('.paper-table .tracked')).toHaveCount(4)
})

test('keeps a carried box in the same cut until Graph locates its full origin', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('.view-tools button')).toHaveText([
    'Graph',
    'Table',
    'Packing',
    'Cube',
    'Pair counts',
    'Torus',
  ])
  await button(page, 'Table').click()
  await expect(page.locator('.display-options')).toHaveCount(0)
  await expect(page.locator('.cell-targets [data-kind="start"]')).toHaveCount(8)
  await expect(page.locator('.cell-targets [data-kind="carry"]')).toHaveCount(28)
  const word = '(2, 0, 6, 6, 2, 0, 0)'
  const box = button(page, 'Box 9, ' + word + ', from another plane')
  await expect(box).toHaveCount(4)
  await box.first().click()
  await expect(page.locator('.inspector')).toContainText(word)
  await button(page, 'Packing').click()
  await expect(button(page, 'Plane 0, 2 origins')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Inspect box ' + word)).toHaveCount(4)
  await button(page, 'Table').click()
  await expect(page.locator('.cell-targets .tracked')).toHaveText(['9', '9', '9', '9'])
  await expect(page.getByLabel('Coordinate 4')).toHaveValue('0')
  await expect(page.getByLabel('Coordinate 5')).toHaveValue('3')
  await button(page, 'Graph').click()
  await expect(page.getByLabel('Coordinate 4')).toHaveValue('6')
  await expect(page.getByLabel('Coordinate 5')).toHaveValue('2')
  await expect(button(page, 'Inspect vertex ' + word + ', in set')).toHaveClass(/tracked/)
})

test('updates local numbering after editing a carried word and changing planes', async ({
  page,
}) => {
  await page.goto('/?graph=7-3')
  await button(page, 'Table').click()
  await button(page, 'Plane 0, 3 origins').click()
  await expect(page.locator('.cell-targets [data-kind="start"]')).toHaveCount(12)
  await expect(page.locator('.cell-targets [data-kind="carry"]')).toHaveCount(28)
  await button(page, 'Box 9, (5, 6, 6), from another plane').first().click()
  await button(page, 'Remove from set').click()
  await expect(page.locator('.cell-targets [data-kind="carry"]')).toHaveCount(24)
  await expect(button(page, 'Box 9, (6, 4, 6), from another plane')).toHaveCount(4)
  await button(page, 'Plane 6, 6 origins').click()
  await expect(button(page, 'Box 6, (6, 4, 6), starts here')).toHaveCount(4)
})

test('keeps all 52 square labels visible on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/?graph=15-2')
  await button(page, 'Table').click()
  const cells = page.locator('.cell-targets button')
  await expect(cells).toHaveCount(225)
  await expect(page.locator('.cell-targets [data-kind]')).toHaveCount(208)
  await page.evaluate(() => document.fonts.ready)
  expect(
    await cells.evaluateAll((nodes) => nodes.every((el) => el.scrollWidth <= el.clientWidth + 1)),
  ).toBe(true)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320)
  await expect(cells.filter({ hasText: /^52$/ })).toHaveCount(4)
})
