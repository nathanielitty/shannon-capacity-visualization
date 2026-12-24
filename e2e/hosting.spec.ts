import { expect, test } from '@playwright/test'

test('serves crawler rules and the private reporting contact as text', async ({ request }) => {
  const robots = await request.get('/robots.txt')
  expect(robots.status()).toBe(200)
  expect(robots.headers()['content-type']).toMatch(/^text\/plain/)
  expect(await robots.text()).toMatch(/User-agent: \*\s+Allow: \/\s*$/)

  const security = await request.get('/.well-known/security.txt')
  expect(security.status()).toBe(200)
  expect(security.headers()['content-type']).toMatch(/^text\/plain/)
  const body = await security.text()
  expect(body).toContain(
    'Contact: https://github.com/nathanielitty/shannon-capacity-visualization/security/advisories/new',
  )
  expect(body).toMatch(/^Expires: \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/m)
})

test('the production policy allows the theme, graph, dialog and verification workers', async ({
  page,
}) => {
  const violations: string[] = []
  page.on('console', (msg) => {
    if (/content security policy/i.test(msg.text())) violations.push(msg.text())
  })
  const response = await page.goto('/#explorer')
  const headers = response!.headers()
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(headers['content-security-policy']).not.toContain("'unsafe-inline'")
  expect(headers['x-content-type-options']).toBe('nosniff')
  await expect(page.locator('.bound-formula button')).toHaveText('3,756')
  await page.getByRole('button', { name: 'Codewords' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByText('Graph details', { exact: true }).click()
  await page.getByRole('link', { name: 'Verify with SAT' }).click()
  await page.getByRole('button', { name: 'Check target' }).click()
  await expect(page.locator('.sat-outcome')).toContainText('3,756 distinct vertices')
  expect(violations).toEqual([])
})
