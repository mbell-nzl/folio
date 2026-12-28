import test from 'node:test'
import assert from 'node:assert/strict'
import { arrange, spread } from '../src/model.ts'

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

import { changeLayout, place, frame, manifest, fits, fill, configure } from '../src/model.ts'
import type { Project } from '../src/model.ts'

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
