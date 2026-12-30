import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const slots = (page: Page) => page.locator('.paper .slot')
const file = async (name: string, id = 65) => ({
  name,
  mimeType: 'image/webp',
  buffer: await readFile('public/demo/' + id + '.webp'),
})
async function newAlbum(page: Page) {
  await page.goto('/')
  await button(page, 'Projects').click()
  await button(page, 'New project').click()
  await page.getByLabel('Project name').fill('Winter')
}
async function create(page: Page) {
  await button(page, 'Create project').click()
  await expect(button(page, 'Winter')).toBeVisible()
}

test('sample opens to a filled spread, user sets page area and can rename and delete a saved project', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('.paper .slot img')).toHaveCount(4)
  await newAlbum(page)
  await expect(page.getByText('4 slots per new page · 200 slots total')).toBeVisible()
  await button(page, 'cm').click()
  await expect(page.getByLabel('Width')).toHaveValue('25.4')
  await page.getByLabel('Pages', { exact: true }).fill('3')
  await create(page)
  await expect(slots(page)).toHaveCount(4)
  await button(page, 'Winter').click()
  await page.getByLabel('Project name').fill('Snow')
  await button(page, 'Save changes').click()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await expect(button(page, 'Snow')).toBeVisible()
  await button(page, 'Next spread').click()
  await expect(slots(page)).toHaveCount(8)
  await expect(button(page, 'Next spread')).toBeDisabled()
  await button(page, 'Projects').click()
  await button(page, 'Delete Snow').click()
  await button(page, 'Cancel').click()
  await button(page, 'Delete Snow').click()
  await button(page, 'Delete project').click()
  await page.reload()
  await expect(button(page, 'Italian Summer')).toBeVisible()
  await button(page, 'Projects').click()
  await expect(button(page, 'Delete Snow')).toHaveCount(0)
})

test('mixed import, ranks, drag to slot, click to place, swap, undo, fit, crop and export', async ({
  page,
}) => {
  await newAlbum(page)
  await create(page)
  await page
    .locator('input[type=file]')
    .setInputFiles([
      await file('One.webp'),
      { name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('broken') },
      await file('Two,2.webp', 2),
      await file('Three.webp', 34),
    ])
  await expect(page.getByRole('status')).toContainText('Imported 3 photos · Could not read 1')
  await button(page, 'Favourite Three.webp').click()
  await button(page, 'Favourites').click()
  await expect(page.locator('.photo')).toHaveCount(1)
  await button(page, 'All').click()
  await button(page, 'Select One.webp').dragTo(slots(page).first())
  await expect(slots(page).first().locator('img')).toBeVisible()
  await slots(page).nth(1).click()
  await button(page, 'Select Two,2.webp').click()
  await button(page, 'Unused').click()
  await expect(page.locator('.photo')).toHaveCount(1)
  await slots(page).nth(1).dragTo(slots(page).first())
  await button(page, 'Undo').click()
  await button(page, 'Redo').click()
  await slots(page).first().click()
  await button(page, 'Edit print').click()
  await page.getByLabel('Width (in)').fill('9')
  await expect(button(page, 'Apply changes')).toBeDisabled()
  await page.getByLabel('Width (in)').fill('3')
  await page.getByLabel('Zoom', { exact: true }).fill('1.5')
  await button(page, 'Apply changes').click()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await expect(slots(page).first().locator('img')).toHaveCSS('transform', 'matrix(1.5, 0, 0, 1.5, 0, 0)')
  await expect(button(page, 'Favourite Three.webp')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Print list').click()
  await expect(page.getByText(/1 unplaced favourite/)).toContainText('Three.webp')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Download CSV').click(),
  ])
  const csv = await readFile(await download.path(), 'utf8')
  expect(csv.split('\r\n')).toHaveLength(3)
  expect(csv).toContain('"1","1","Two,2.webp","3","6"')
  expect(csv).toContain('"1","2","One.webp","4","6"')
  await button(page, 'Close').click()
  await button(page, 'Auto-fill').click()
  await expect(page.locator('.slot img')).toHaveCount(3)
  await button(page, 'Layout').click()
  await button(page, 'One 8 × 12″').click()
  await button(page, 'Apply layout').click()
  await expect(slots(page)).toHaveCount(1)
  await button(page, 'Undo').click()
  await expect(page.locator('.slot img')).toHaveCount(3)
  await button(page, 'Preview').click()
  await expect(page.locator('.library')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.locator('.library')).toBeVisible()
})

test('custom board rejects impossible sizes and supports one page', async ({ page }) => {
  await newAlbum(page)
  await page.getByLabel('Width').fill('7')
  await page.getByLabel('Height').fill('5')
  await page.getByLabel('Pages', { exact: true }).fill('1')
  await expect(button(page, 'Create project')).toBeDisabled()
  await button(page, 'Custom grid').click()
  await page.getByLabel('Columns').fill('2')
  await expect(button(page, 'Create project')).toBeDisabled()
  await page.getByLabel('Print W (in)').fill('3')
  await create(page)
  await expect(slots(page)).toHaveCount(2)
  await expect(button(page, 'Next spread')).toBeDisabled()
  await expect(button(page, 'Go to page 1')).toHaveAttribute('draggable', 'false')
  await button(page, 'Add page').click()
  await expect(button(page, 'Page 2 layout')).toBeVisible()
})

test('dragging a 10 × 12 page shifts its neighbours and follows the print through history and reload', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Page 4 layout').click()
  await button(page, 'Custom grid').click()
  await page.getByLabel('Print W (in)').fill('10')
  await page.getByLabel('Print H (in)').fill('12')
  await button(page, 'Apply layout').click()
  await button(page, 'Rotate page 4').click()
  await slots(page).first().click()
  await button(page, 'Rotate photo clockwise').click()
  const hero = (n: number) => button(page, 'Page ' + n + ', slot 1, placed, 10 × 12 inches')
  const thumb = (n: number) => button(page, 'Go to page ' + n)
  const next = await thumb(5).locator('img').first().getAttribute('src')
  const last = await thumb(8).locator('img').first().getAttribute('src')
  await thumb(4).dragTo(thumb(8))
  await expect(hero(8).locator('img')).toHaveAttribute('src', '/demo/7.webp')
  await expect(thumb(4).locator('img').first()).toHaveAttribute('src', next!)
  await expect(thumb(7).locator('img').first()).toHaveAttribute('src', last!)
  await expect(button(page, 'Cancel selection')).toHaveCount(0)
  await button(page, 'Undo').click()
  await expect(hero(4)).toBeVisible()
  await button(page, 'Redo').click()
  await expect(hero(8)).toBeVisible()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await expect(hero(8)).toBeVisible()
  await button(page, 'Print list').click()
  const row = page.getByRole('row').filter({ hasText: 'Italy_001.jpg' })
  await expect(row.getByRole('cell').first()).toHaveText('8 ↻ 90°')
  await expect(row).toContainText('10 × 12″')
  await expect(row).toContainText('Rotate 90° CW')
})

test('All pages supports dragging across rows and moving directly to the last page on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/')
  await button(page, 'All pages').click()
  const dialog = page.getByRole('dialog')
  const thumb = (n: number) => dialog.getByRole('button', { name: 'Go to page ' + n, exact: true })
  await thumb(4).dragTo(thumb(1))
  await expect(thumb(1).locator('img')).toHaveAttribute('src', '/demo/thumb/7.jpg')
  await expect(dialog.getByLabel('Move page')).toHaveValue('1')
  await dialog.getByLabel('Destination page').fill('50')
  await button(page, 'Move').click()
  await expect(thumb(50)).toBeInViewport()
  await expect(thumb(50).locator('img')).toHaveAttribute('src', '/demo/thumb/7.jpg')
  await thumb(50).click()
  await expect(slots(page)).toHaveCount(1)
  await expect(slots(page).locator('img')).toHaveAttribute('src', '/demo/7.webp')
  await button(page, 'Undo').click()
  await expect(button(page, 'Page 1 layout')).toBeVisible()
})

test('page drops respect insertion edges and ignore photo drags, cancelled moves and unchanged order', async ({
  page,
}) => {
  await page.goto('/')
  const thumb = (n: number) => button(page, 'Go to page ' + n)
  const leftEdge = { targetPosition: { x: 3, y: 20 } }
  await button(page, 'Select Italy_001.jpg').dragTo(thumb(2))
  await thumb(4).dragTo(slots(page).first())
  await thumb(4).dragTo(thumb(5), leftEdge)
  await expect(button(page, 'Undo')).toBeDisabled()
  await thumb(4).dragTo(thumb(7), leftEdge)
  await expect(thumb(6).locator('img')).toHaveAttribute('src', '/demo/thumb/7.jpg')
  await expect(thumb(7).locator('img')).toHaveAttribute('src', '/demo/thumb/45.jpg')
  await expect(page.locator('[data-insert], .moving')).toHaveCount(0)

  // A selected print can stay selected while browsing a different spread.
  await slots(page).first().click()
  await thumb(10).click()
  await expect(button(page, 'Edit print')).toBeVisible()
  await button(page, 'Undo').click()
  await expect(button(page, 'Cancel selection')).toHaveCount(0)
  await expect(button(page, 'Page 10 layout')).toBeVisible()
})

test('phone can change one page without altering its neighbour and place by tap', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/')
  await button(page, 'Page 5 layout').click()
  await button(page, 'Two 6 × 9″').click()
  await button(page, 'Apply layout').click()
  await expect(slots(page)).toHaveCount(3)
  await button(page, 'All pages').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Go to page 49', exact: true }).click()
  await page.locator('.photo').first().click()
  await slots(page).first().click()
  await expect(slots(page).first().locator('img')).toBeVisible()
  const dimensions = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.querySelector('.toolbar')!.scrollWidth,
  ])
  expect(Math.max(...dimensions)).toBeLessThanOrEqual(375)
})

test('editor responds during a 200-photo batch and reloads the complete library', async ({ page }) => {
  test.setTimeout(90000)
  await newAlbum(page)
  await create(page)
  const fixture = await file('sample.webp')
  const files = Array.from({ length: 200 }, (_, i) => ({ ...fixture, name: 'camera-' + i + '.webp' }))
  const start = Date.now()
  await page.locator('input[type=file]').setInputFiles(files)
  await expect(page.locator('.photo').first()).toBeVisible()
  const elapsed = Date.now() - start
  await button(page, 'Next spread').click()
  await expect(button(page, 'Page 2 layout')).toBeVisible()
  expect(await page.locator('.photo').count()).toBeLessThan(200)
  await expect(page.locator('.photo')).toHaveCount(200, { timeout: 60000 })
  console.log(
    '200 WebP files in ' +
      (Date.now() - start) +
      'ms. First visible by ' +
      elapsed +
      'ms, including fixture transfer.',
  )
  await button(page, 'Favourite camera-199.webp').click()
  await button(page, 'Auto-fill').click()
  await expect(page.locator('.slot img')).toHaveCount(8)
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await expect(page.locator('.photo img')).toHaveCount(200)
  await expect(page.locator('.slot img')).toHaveCount(8)
  const latency = await page.evaluate(async () => {
    const started = performance.now()
    document.querySelector<HTMLButtonElement>('.turn.next')!.click()
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    return Math.round(performance.now() - started)
  })
  await expect(button(page, 'Page 4 layout')).toBeVisible()
  console.log('Page turn with 200 photos, including two animation frames: ' + latency + 'ms')
  await button(page, 'Print list').click()
  await expect(page.locator('tbody tr').first()).toContainText('camera-199.webp')
})

test('a failed image write stops import without saving broken photo references', async ({ page }) => {
  await newAlbum(page)
  await create(page)
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      const result = original.apply(this, args)
      // Queue a conflicting insert so the database rejects the whole write.
      if (this.name === 'images') this.add(...args)
      return result
    }
  })
  await page.locator('input[type=file]').setInputFiles([await file('quota.webp')])
  await expect(page.getByText('Couldn’t save this change')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Saved locally')).not.toBeVisible()
  await button(page, 'Reload saved version').click()
  await expect(button(page, 'Winter')).toBeVisible()
  await expect(page.getByText('Drop your photos here')).toBeVisible()
})

test('remove from library persists and delete the final project without restoring the demo', async ({
  page,
}) => {
  await newAlbum(page)
  await create(page)
  await page.locator('input[type=file]').setInputFiles([await file('draft.webp')])
  await button(page, 'Select draft.webp').click()
  await slots(page).first().click()
  await page.locator('.tile').hover()
  await button(page, 'View draft.webp').click()
  await button(page, 'Remove from library').click()
  await button(page, 'Remove photo').click()
  await expect(page.locator('.slot img')).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('Drop your photos here')).toBeVisible()
  await button(page, 'Projects').click()
  await button(page, 'Delete Italian Summer').click()
  await button(page, 'Delete project').click()
  await expect(button(page, 'Winter')).toBeVisible()
  await button(page, 'Projects').click()
  await button(page, 'Delete Winter').click()
  await button(page, 'Delete project').click()
  await expect(page.getByText('Plan your first album')).toBeVisible()
  await page.reload()
  await expect(button(page, 'New project')).toBeVisible()
})

test('keyboard review ranks successive photos and leaves the spread in place', async ({ page }) => {
  await page.goto('/')
  await page.locator('.tile').first().hover()
  await button(page, 'View Italy_001.jpg').click()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('heading', { name: 'Italy_002.jpg' })).toBeVisible()
  await page.keyboard.press('f')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('heading', { name: 'Italy_001.jpg' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Favourite Italy_002.jpg')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Page 4 layout')).toBeVisible()
})

test('a landscape page keeps four landscape prints next to a portrait page, including on reload', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Go to page 3').click()
  const paper = page.locator('.paper').last()
  const neighbour = page.locator('.paper').first()
  const aspect = async (locator: typeof paper) =>
    locator.evaluate((el) => el.clientWidth / el.clientHeight)
  const ids = await paper.locator('img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src')))
  await expect(button(page, 'Rotate page 3')).toBeVisible()
  await button(page, 'Rotate page 3').click()
  expect(await aspect(paper)).toBeCloseTo(1.3, 2)
  expect(await aspect(neighbour)).toBeCloseTo(10 / 13, 2)
  await expect(paper.locator('.slot')).toHaveCount(4)
  for (const slot of await paper.locator('.slot').all()) expect(await aspect(slot)).toBeCloseTo(1.5, 1)
  expect(
    await paper.locator('img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src'))),
  ).toEqual(ids)
  expect(await aspect(button(page, 'Go to page 3').locator('.mini'))).toBeCloseTo(1.3, 1)
  await button(page, 'Undo').click()
  expect(await aspect(paper)).toBeCloseTo(10 / 13, 2)
  await button(page, 'Redo').click()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await button(page, 'Preview').click()
  expect(await aspect(paper)).toBeCloseTo(1.3, 2)
  await button(page, 'Exit preview').click()
  await button(page, 'Print list').click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Download CSV').click(),
  ])
  const csv = await readFile(await download.path(), 'utf8')
  expect(csv).toContain('"3","1","Italy_022.jpg","6","4","6.625","0.875"')
  await button(page, 'Close').click()
  await page.setViewportSize({ width: 375, height: 800 })
  await button(page, 'Page 3 layout').click()
  await expect(button(page, 'Landscape')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Portrait').click()
  await button(page, 'Apply layout').click()
  expect(await aspect(paper)).toBeCloseTo(10 / 13, 1)
})

test('placed image turns and flips independently, stays cropped and exports after a reload', async ({
  page,
}) => {
  await newAlbum(page)
  await create(page)
  await page.locator('input[type=file]').setInputFiles([await file('coast.webp', 7)])
  for (const slot of (await slots(page).all()).slice(0, 2)) {
    await button(page, 'Select coast.webp').click()
    await slot.click()
  }
  const first = slots(page).first()
  const image = first.locator('img')
  await first.click()
  await button(page, 'Rotate photo clockwise').click()
  const rect = await first.boundingBox()
  const turned = await image.boundingBox()
  expect(turned!.width).toBeCloseTo(rect!.width, 0)
  expect(turned!.height).toBeCloseTo(rect!.height, 0)
  expect(await image.evaluate((img) => img.clientWidth)).toBeCloseTo(rect!.height, 0)
  await button(page, 'Edit print').click()
  await button(page, 'Flip horizontally').click()
  await page.getByLabel('Horizontal', { exact: true }).fill('20')
  await page.getByLabel('Vertical', { exact: true }).fill('70')
  await page.getByLabel('Zoom', { exact: true }).fill('1.5')
  await button(page, 'Apply changes').click()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await expect(image).toHaveCSS('transform', 'matrix(1.5, 0, 0, 1.5, 0, 0)')
  await button(page, 'Print list').click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Download CSV').click(),
  ])
  const csv = await readFile(await download.path(), 'utf8')
  const lines = csv.split('\r\n')
  expect(lines[1]).toContain('"1.5","20","70"')
  expect(lines[1]).toMatch(/"0","90","Yes","No"$/)
  expect(lines[2]).toMatch(/"0","0","No","No"$/)
})

test('landscape custom grids use the visible rows, columns and measurements', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Go to page 11').click()
  await button(page, 'Page 11 layout').click()
  await button(page, 'Landscape').click()
  await button(page, 'Custom grid').click()
  await page.getByLabel('Columns').fill('2')
  await page.getByLabel('Rows').fill('1')
  await button(page, 'Apply layout').click()
  const sheet = page.locator('.paper').last()
  const boxes = await sheet
    .locator('.slot')
    .evaluateAll((slots) => slots.map((s) => s.getBoundingClientRect()))
  expect(boxes).toHaveLength(2)
  expect(boxes[0].width / boxes[0].height).toBeCloseTo(1.5, 2)
  expect(boxes[0].y).toBeCloseTo(boxes[1].y, 2)
  await sheet.locator('.slot').first().click()
  await button(page, 'Size & position').click()
  await expect(page.getByLabel('Width (in)', { exact: true })).toHaveValue('6')
  await page.getByLabel('Top (in)', { exact: true }).fill('1')
  await button(page, 'Apply changes').click()
  await button(page, 'Rotate page 11').click()
  await sheet.locator('.slot').first().click()
  await button(page, 'Size & position').click()
  await expect(page.getByLabel('Left (in)', { exact: true })).toHaveValue('1')
  await expect(page.getByLabel('Width (in)', { exact: true })).toHaveValue('4')
})
