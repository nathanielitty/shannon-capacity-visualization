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

test('checks a catalog witness and opens that construction on the graph', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Cycle length', exact: true }).selectOption('9')
  await page.getByRole('combobox', { name: 'Power', exact: true }).selectOption('2')
  await expect(page.getByLabel('Target k')).toHaveValue('18')
  await page.getByRole('button', { name: 'Check target' }).click()
  await expect(page.getByRole('heading', { name: 'SAT', exact: true })).toBeVisible()
  const witness = JSON.parse(await download(page, 'Save witness'))
  expect(witness.problem).toMatchObject({ n: 9, d: 2, k: 18 })
  expect(witness.result.vertices).toHaveLength(18)

  await page.getByRole('button', { name: 'Show on graph' }).click()
  await expect(page).toHaveURL(/#sets$/)
  await expect(page.locator('.bound-formula button')).toHaveText('18')
  await expect(page.locator('.graph-counts')).toContainText('81 vertices')
  await page.getByRole('button', { name: 'Codewords' }).click()
  await expect(page.getByRole('dialog')).toContainText('18 codewords')
})

test('replays a pinned UNSAT proof and rejects an incomplete tree', async ({ page }) => {
  await page.getByRole('checkbox', { name: /Pin all 33/ }).check()
  await page.getByLabel('Target k').fill('34')
  await page.getByRole('button', { name: 'Check target' }).click()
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
  await page.getByRole('button', { name: 'Check target' }).click()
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

test('leaves both endpoints of the example unselected until activated', async ({ page }) => {
  await page.getByText('Edge clause', { exact: true }).click()
  const a = page.getByRole('button', { name: 'Select vertex 1' })
  const b = page.getByRole('button', { name: 'Select vertex 2' })
  for (const endpoint of [a, b]) {
    await expect(endpoint).toHaveAttribute('aria-pressed', 'false')
    await endpoint.click()
  }
  await expect(page.locator('.sat-clause-state')).toContainText('The clause fails')
  await a.click()
  await expect(page.locator('.sat-clause-state')).toContainText('satisfied')
})
