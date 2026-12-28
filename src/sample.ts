import { changeLayout, frame, type Layout, type Project } from './model'

export function sample(): Project {
  const ids = [
    7, 18, 34, 8, 45, 31, 61, 40, 19, 62, 5, 2, 0, 11, 56, 41, 23, 22, 16, 60, 48, 3, 47, 14, 4, 21, 59,
    42, 1, 17, 20, 13, 65, 12, 6, 67,
  ]
  const photos = ids.map((sample, i) => ({
    id: String(sample),
    sample,
    name: 'Italy_' + String(i + 1).padStart(3, '0') + '.jpg',
    favourite: [7, 34, 45, 61, 5, 2, 56, 23, 60, 1].includes(sample),
  }))
  const area = { width: 10, height: 13 }
  const sheet = (layout: Layout, ...images: number[]) => {
    const page = changeLayout(area, layout)
    images.forEach((id, i) => (page.slots[i].frame = frame(String(id))))
    return page
  }
  const pages = [
    sheet('large', 23),
    sheet('pair', 0, 19),
    sheet('four', 3, 62, 5, 40),
    sheet('large', 7),
    sheet('mixed', 18, 34, 8),
    sheet('pair', 41, 47),
    sheet('large', 45),
    sheet('four', 11, 60, 17, 20),
    sheet('pair', 21, 2),
    sheet('mixed', 16, 14),
    ...Array.from({ length: 40 }, () => sheet('four')),
  ]
  return { ...area, id: 'sample', name: 'Italian Summer', unit: 'in', layout: 'four', pages, photos }
}
