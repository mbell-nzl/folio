import test from 'node:test'
import assert from 'node:assert/strict'
import {
  arrange,
  spread,
  changeLayout,
  movePage,
  place,
  frame,
  manifest,
  fits,
  fill,
  configure,
  viewPage,
  toPhysicalSlot,
  turnPhoto,
  panAxes,
  type Project,
} from '../src/model.ts'

const area = { width: 10, height: 13 }
test('WHSmith layouts centre actual print sizes on a 10 × 13 side', () => {
  const positions = (layout: 'four' | 'pair' | 'mixed' | 'large') =>
    arrange(area, layout)?.map(({ x, y, w, h }) => [x, y, w, h])
  assert.deepEqual(positions('four'), [
    [0.875, 0.375, 4, 6],
    [5.125, 0.375, 4, 6],
    [0.875, 6.625, 4, 6],
    [5.125, 6.625, 4, 6],
  ])
  assert.deepEqual(positions('pair'), [
    [0.5, 0.375, 9, 6],
    [0.5, 6.625, 9, 6],
  ])
  assert.deepEqual(positions('mixed'), [
    [0.5, 0.375, 9, 6],
    [0.875, 6.625, 4, 6],
    [5.125, 6.625, 4, 6],
  ])
  assert.deepEqual(positions('large'), [[1, 0.5, 8, 12]])
})

test('no whitespace required for an exact fit, no silent rescaling', () => {
  assert.equal(arrange({ width: 8, height: 12 }, 'four')?.length, 4)
  assert.equal(arrange({ width: 8.999, height: 12 }, 'mixed'), null)
  assert.equal(arrange({ width: 9, height: 11.99 }, 'pair'), null)
  const grid = { cols: 3, rows: 2, w: 3, h: 2 }
  assert.equal(arrange({ width: 9, height: 4 }, grid)?.length, 6)
  assert.equal(arrange({ width: 8.9, height: 4 }, grid), null)
})

test('odd physical pages are on the right, covers have no imaginary neighbour', () => {
  assert.deepEqual(spread(1, 50), [1])
  assert.deepEqual(spread(2, 50), [2, 3])
  assert.deepEqual(spread(3, 50), [2, 3])
  assert.deepEqual(spread(50, 50), [50])
  assert.deepEqual(spread(1, 1), [1])
})

function example(): Project {
  return {
    id: 'test',
    name: 'Test',
    ...area,
    unit: 'in',
    layout: 'four',
    pages: [changeLayout(area, 'four'), changeLayout(area, 'pair')],
    photos: ['a', 'b', 'c'].map((id) => ({ id, name: id + '.jpg', favourite: id === 'b' })),
  }
}
const a = { page: 1, index: 2 },
  b = { page: 2, index: 0 }

test('moving a hero page shifts its neighbours and preserves the complete layout and print order', () => {
  const p = place(place(example(), a, 'a'), b, 'b')
  const [first, second] = p.pages
  const hero = changeLayout(area, { cols: 1, rows: 1, w: 10, h: 12 })
  hero.turned = true
  hero.manual = true
  hero.slots[0] = { x: 0, y: 1, w: 10, h: 12, frame: { ...frame('c'), zoom: 1.5, rotation: 90 } }
  p.pages.push(hero)

  const moved = movePage(p, 3, 1)
  assert.deepEqual(p.pages, [first, second, hero])
  assert.deepEqual(moved.pages, [hero, first, second])
  assert.equal(moved.pages[0], hero)
  assert.deepEqual(
    manifest(moved).map((print) => [print.page, print.name, print.size]),
    [
      [1, 'c.jpg', '10 × 12'],
      [2, 'a.jpg', '6 × 4'],
      [3, 'b.jpg', '6 × 9'],
    ],
  )
  assert.deepEqual(movePage(moved, 1, 3), p)
  assert.equal(movePage(p, 2, 2), p)
  assert.equal(movePage(p, 0, 2), p)
  assert.equal(movePage(p, 2, 4), p)
})

test('drop swaps photos across pages, keeps originals and counts duplicate prints', () => {
  const p = place(place(example(), a, 'a'), b, 'b')
  const swapped = place(p, a, b)
  assert.equal(p.pages[0].slots[2].frame?.id, 'a')
  assert.equal(swapped.pages[0].slots[2].frame?.id, 'b')
  assert.equal(swapped.pages[1].slots[0].frame?.id, 'a')
  const more = place(swapped, { page: 2, index: 1 }, 'b')
  assert.deepEqual(
    manifest(more).map((p) => [p.name, p.page, p.size]),
    [
      ['b.jpg', 1, '6 × 4'],
      ['a.jpg', 2, '6 × 9'],
      ['b.jpg', 2, '6 × 9'],
    ],
  )
  assert.equal(manifest(place(more, a, null)).length, 2)
})

test('fill starts with unused favourites and never overwrites a photo', () => {
  const p = fill(place(example(), a, 'c'), [1])
  assert.deepEqual(
    p.pages[0].slots.map((s) => s.frame?.id),
    ['b', 'a', 'c', undefined],
  )
  assert.equal(manifest(fill(p, [2])).length, 3)
  const reduced = changeLayout(area, 'large', p.pages[0])
  assert.deepEqual(
    reduced.slots.map((s) => s.frame),
    [frame('b')],
  )
  assert.equal(p.photos.length, 3)
})

test('manual slots may touch but not overlap or leave the adhesive area', () => {
  const neighbours = [{ x: 0, y: 0, w: 4, h: 6 }]
  assert.equal(fits(area, { x: 4, y: 0, w: 6, h: 4 }, neighbours), true)
  assert.equal(fits(area, { x: 3.99, y: 0, w: 6, h: 4 }, neighbours), false)
  assert.equal(fits(area, { x: 4.01, y: 0, w: 6, h: 4 }, neighbours), false)
})

test('reconfigure blank pages, retain placed prints, refuse impossible reflows', () => {
  const p = place(example(), b, 'a')
  const config = { ...area, layout: 'mixed' as const, count: 3 }
  const updated = configure(p, config)!
  assert.deepEqual(
    updated.map((page) => page.slots.length),
    [3, 2, 3],
  )
  assert.equal(updated[1].slots[0].frame?.id, 'a')
  assert.equal(configure(p, { ...config, layout: 'four', width: 8 }), null)
})

test('turning one side rotates four slots within the same sheet and keeps photos upright', () => {
  const album = place(example(), a, 'a')
  const page = { ...album.pages[0], turned: true }
  const view = viewPage(area, page)
  assert.deepEqual([view.width, view.height], [13, 10])
  assert.deepEqual(
    view.slots.map((s) => [s.x, s.y, s.w, s.h]),
    [
      [6.625, 0.875, 6, 4],
      [6.625, 5.125, 6, 4],
      [0.375, 0.875, 6, 4],
      [0.375, 5.125, 6, 4],
    ],
  )
  assert.deepEqual(view.slots[2].frame, frame('a'))
  assert.deepEqual(
    view.slots.map((s) => toPhysicalSlot(area, page, s)),
    album.pages[0].slots,
  )
  const turned = { ...album, pages: [page, album.pages[1]] }
  const print = manifest(turned)[0]
  assert.deepEqual([print.slot.w, print.slot.h, print.size], [6, 4, '6 × 4'])
  assert.equal(viewPage(turned, turned.pages[1]).width, 10)
})

test('rotation follows the selected crop and keeps the controls relative to the viewer', () => {
  const initial = { ...frame('a'), panX: 30, panY: 65, zoom: 1.6, flipX: true }
  const right = turnPhoto(initial, 90)
  assert.equal(right.rotation, 90)
  assert.equal(right.flipY, true)
  assert.deepEqual(panAxes(right), [
    ['panY', true],
    ['panX', true],
  ])
  assert.equal(right.zoom, 1.6)
  const left = turnPhoto(right, -90)
  assert.equal(left.rotation, 0)
  assert.equal(left.flipX, true)
  assert.equal(left.panX, 30)
  assert.equal(left.panY, 65)
  assert.equal(turnPhoto(frame('b'), -90).rotation, 270)
  assert.equal(turnPhoto({ ...right, rotation: 270 }, 90).rotation, 0)
})

test('manual edits on a turned page still fit the physical sheet after changing the album size', () => {
  const p = example()
  const page = { ...p.pages[0], turned: true, manual: true }
  const moved = { x: 6.75, y: 1, w: 6, h: 4, frame: frame('b') }
  const physical = toPhysicalSlot(area, page, moved)
  assert.deepEqual(physical, { x: 1, y: 0.25, w: 4, h: 6, frame: frame('b') })
  p.pages[0] = { ...page, slots: [physical] }
  assert.equal(
    configure(p, { width: 10, height: 6, layout: { w: 2, h: 2, rows: 1, cols: 1 }, count: 1 }),
    null,
  )
  const resized = configure(p, { width: 10, height: 14, layout: 'four', count: 1 })![0]
  assert.equal(resized.turned, true)
  assert.deepEqual(viewPage({ width: 10, height: 14 }, resized).slots[0], { ...moved, x: 7.75 })
})
