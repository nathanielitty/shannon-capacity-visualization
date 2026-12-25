import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

async function download(page: Page, name: string) {
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name }).click()
  const file = await pending
  return readFile(await file.path(), 'utf8')
}

async function loadResult(page: Page, text: string, name = 'result.json') {
  const pending = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Load result' }).click()
  const chooser = await pending
  await chooser.setFiles({
    name,
    mimeType: name.endsWith('.json') ? 'application/json' : 'text/plain',
    buffer: Buffer.from(text),
  })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?graph=7-3#sat')
})

test('keeps encoding, construction verification and search separate on the default problem', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'SAT', exact: true }).click()
  await expect(page.getByLabel('Target k')).toHaveValue('108')
  await expect(page.getByRole('combobox', { name: 'Power', exact: true })).toHaveValue('4')
  await expect(page.locator('.sat-page .paper-network, .sat-page .cycle-graph')).toHaveCount(0)
  await expect(page.locator('.sat-stats dd')).toHaveText(['2,401', '250,153', '589,251'])
  await expect(page.getByLabel('Pinned vertices')).toBeHidden()
  await expect(page.locator('.sat-breakdown')).toBeHidden()
  await page.getByText('Encoding details').click()
  await expect(page.locator('.sat-breakdown dd')).toHaveText(['96,040', '493,211', '0'])
  const result = page.locator('.sat-outcome')
  await page.getByRole('button', { name: 'Verify set' }).click()
  await expect(result).toContainText('Verified the known construction without a search.')
  const saved = await download(page, 'Save witness')
  expect(JSON.parse(saved).result.nodes).toBe(0)
  await page.getByRole('button', { name: 'Run search' }).click()
  await expect(result).toContainText('Local search visited 20 nodes.')
  await expect(result).toContainText('Undecided')
  await expect(result).toContainText('checks the existing 108-vertex set separately')
  await loadResult(page, saved)
  await expect(result).toContainText('Verified the uploaded witness.')
  await expect(result).not.toContainText('Local search')
})

test('uses complete coordinates for checking, exporting and replaying pinned results', async ({
  page,
}) => {
  await page.goto('/#sat')
  await page.getByText('Additional constraints').click()
  const input = page.getByLabel('Pinned vertices')
  const verify = page.getByRole('button', { name: 'Verify set' })
  const search = page.getByRole('button', { name: 'Run search' })
  await input.fill('0 0 0 0')
  await verify.click()
  await expect(page.locator('.sat-outcome')).toContainText(
    'Verified a translation of the known construction',
  )
  await input.fill('0 0 0 0\n0 0 0 1')
  await expect(page.locator('.sat-outcome')).toHaveCount(0)
  await verify.click()
  await expect(page.getByRole('alert')).toContainText('Try a search')
  await expect(page.locator('.sat-outcome')).toHaveCount(0)
  await page.locator('summary').filter({ hasText: 'Additional constraints' }).click()
  await expect(page.locator('.sat-page summary').first()).toContainText('2 pinned')
  await search.click()
  const verdict = page.getByRole('heading', { name: 'UNSAT with these pins' })
  await expect(verdict).toBeVisible()
  await expect(page.locator('.sat-outcome')).toContainText('without a search')
  await expect(page.locator('.sat-outcome')).toContainText('(0, 0, 0, 1)')
  const proof = await download(page, 'Save proof')
  const cnf = await download(page, 'Download DIMACS CNF')
  expect(cnf).toContain('p cnf 250153 589253\n')
  expect(cnf).toContain('\n1 0\n2 0\n')
  await page.locator('summary').filter({ hasText: 'Additional constraints' }).click()
  await page.getByRole('button', { name: 'Clear pins' }).click()
  await expect(verdict).toBeHidden()
  await loadResult(page, proof)
  await expect(verdict).toBeVisible()
  await expect(input).toHaveValue('0 0 0 0\n0 0 0 1\n')
  await expect(page.locator('.sat-outcome')).toContainText('Replayed the uploaded proof.')
})

test('checks a catalog witness and opens that construction on the graph', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Cycle length', exact: true }).selectOption('9')
  await page.getByRole('combobox', { name: 'Power', exact: true }).selectOption('2')
  await expect(page.getByLabel('Target k')).toHaveValue('18')
  await page.getByRole('button', { name: 'Verify set' }).click()
  await expect(page.getByRole('heading', { name: 'SAT', exact: true })).toBeVisible()
  const witness = JSON.parse(await download(page, 'Save witness'))
  expect(witness.problem).toMatchObject({ n: 9, d: 2, k: 18 })
  expect(witness.result.vertices).toHaveLength(18)

  await page.getByRole('button', { name: 'Show on graph' }).click()
  await expect(page).toHaveURL(/#sets$/)
  await expect(page.locator('.bound-formula button')).toHaveText('18')
  await expect(page.locator('.byline')).not.toContainText('Custom set')
  await expect(page.locator('.graph-counts')).toContainText('81 vertices')
  await page.getByRole('button', { name: 'Codewords' }).click()
  await expect(page.getByRole('dialog')).toContainText('18 codewords')
})

test('replays a pinned UNSAT proof and rejects an incomplete tree', async ({ page }) => {
  await page.getByText('Additional constraints').click()
  await page.getByRole('checkbox', { name: /Pin all 33/ }).check()
  await page.getByLabel('Target k').fill('34')
  await page.getByRole('button', { name: 'Run search' }).click()
  const verdict = page.getByRole('heading', { name: 'UNSAT with these pins' })
  await expect(verdict).toBeVisible()
  const proof = await download(page, 'Save proof')

  // Switch problems first so the previous verdict cannot satisfy the replay check.
  await page.getByRole('combobox', { name: 'Power', exact: true }).selectOption('2')
  await expect(verdict).toBeHidden()
  await loadResult(page, proof)
  await expect(verdict).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Power', exact: true })).toHaveValue('3')
  await expect(page.getByLabel('Target k')).toHaveValue('34')
  await expect(page.getByRole('checkbox')).toBeChecked()

  const broken = JSON.parse(proof)
  broken.result.proof.steps.pop()
  await loadResult(page, JSON.stringify(broken))
  await expect(page.getByRole('alert')).toContainText('failed the independent check')
  await expect(verdict).toBeHidden()
  await expect(page.getByRole('button', { name: 'Save proof' })).toBeHidden()
})

test('does not label a bounded, unfinished search UNSAT', async ({ page }) => {
  await page.getByLabel('Target k').fill('34')
  await page.getByRole('button', { name: 'Run search' }).click()
  await expect(page.getByRole('heading', { name: 'Undecided' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Save (witness|proof)/ })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Download DIMACS CNF' })).toBeEnabled()
})

test('exports the five-cycle CNF and validates imported models against its edges', async ({
  page,
}) => {
  await page.getByRole('combobox', { name: 'Cycle length', exact: true }).selectOption('5')
  await page.getByRole('combobox', { name: 'Power', exact: true }).selectOption('1')
  await expect(page.getByLabel('Target k')).toHaveValue('2')
  const cnf = await download(page, 'Download DIMACS CNF')
  const [header, ...clauses] = cnf
    .trim()
    .split('\n')
    .filter((line) => !line.startsWith('c '))
  expect(header).toBe('p cnf 13 18')
  expect(clauses).toHaveLength(18)
  expect(clauses).toContain('-1 -5 0')

  await loadResult(page, 's SATISFIABLE\nv 1 -2 3 -4 -5 0\n', 'model.txt')
  await expect(page.getByRole('heading', { name: 'SAT', exact: true })).toBeVisible()
  await loadResult(page, 's SATISFIABLE\nv 1 -2 -3 -4 5 0\n', 'invalid.txt')
  await expect(page.getByRole('alert')).toContainText('adjacent')
  await expect(page.getByRole('button', { name: 'Show on graph' })).toBeHidden()
})

test('rejects invalid pin edits, merges extra pins and resets them on a graph change', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/#sat')
  await page.getByText('Additional constraints').click()
  const input = page.getByLabel('Pinned vertices')
  const cnf = page.getByRole('button', { name: 'Download DIMACS CNF' })
  const all = page.getByRole('checkbox', { name: /Pin all 108/ })
  await input.fill('7 1 2 3')
  await expect(page.getByRole('alert')).toContainText('0 through 6')
  await expect(cnf).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Run search' })).toBeDisabled()
  await input.fill('0 0 0 0')
  await all.check()
  await expect(page.locator('.sat-page summary').first()).toContainText('109 pinned')
  await all.uncheck()
  await expect(input).toHaveValue('0 0 0 0\n')
  await page.getByRole('button', { name: 'Clear pins' }).click()
  await all.check()
  await page.getByLabel('Target k').fill('109')
  await page.getByRole('button', { name: 'Run search' }).click()
  await expect(page.locator('.sat-outcome')).toContainText('This set is maximal')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByRole('combobox', { name: 'Power', exact: true }).selectOption('2')
  await expect(input).toHaveValue('')
  await expect(page.locator('.sat-outcome')).toHaveCount(0)
  await expect(cnf).toBeEnabled()
})

test('finds a fresh witness by search and labels proof replay independently', async ({ page }) => {
  await page.goto('/?graph=5-2#sat')
  const run = page.getByRole('button', { name: 'Run search' })
  const result = page.locator('.sat-outcome')
  await run.click()
  await expect(result).toContainText('Local search visited')
  const saved = await download(page, 'Save witness')
  expect(JSON.parse(saved).result.nodes).toBeGreaterThan(0)
  await page.getByLabel('Target k').fill('6')
  await run.click()
  await expect(result).toContainText('UNSAT')
  await expect(result).toContainText('without a search')
  await loadResult(page, saved)
  await expect(result).toContainText('Verified the uploaded witness')
  await expect(result).not.toContainText('search visited')
  await expect(page.getByLabel('Target k')).toHaveValue('5')
})

test('labels a user set separately from the catalog when returning to SAT', async ({ page }) => {
  await page.getByLabel('Target k').fill('2')
  await loadResult(page, '0 0 0\n2 0 0\n', 'two.txt')
  await page.getByRole('button', { name: 'Show on graph' }).click()
  await expect(page.locator('.byline')).toContainText('Custom set')
  await page.getByRole('link', { name: 'SAT', exact: true }).click()
  await expect(page.locator('.sat-checks')).toContainText('Your set')
  await expect(page.getByLabel('Target k')).toHaveValue('2')
  await page.getByRole('button', { name: 'Verify set' }).click()
  await expect(page.locator('.sat-outcome')).toContainText('Verified your set without a search.')
})
