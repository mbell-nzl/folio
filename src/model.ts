export interface Area {
  width: number
  height: number
}
export interface Grid {
  cols: number
  rows: number
  w: number
  h: number
}
export const presets = {
  four: 'Four 6 × 4',
  pair: 'Two 6 × 9',
  mixed: '6 × 9 + two 6 × 4',
  large: 'One 8 × 12',
} as const
export type Layout = keyof typeof presets | Grid
export interface Frame {
  id: string
  panX: number
  panY: number
  zoom: number
  rotation?: number
  flipX?: boolean
  flipY?: boolean
}
export interface Slot {
  x: number
  y: number
  w: number
  h: number
  frame?: Frame
}
export interface Page {
  layout: Layout
  slots: Slot[]
  manual?: boolean
  turned?: boolean
}
export interface Photo {
  id: string
  name: string
  favourite: boolean
  sample?: number
}
export interface Project extends Area {
  id: string
  name: string
  unit: 'in' | 'cm'
  layout: Layout
  pages: Page[]
  photos: Photo[]
}
export interface Position {
  page: number
  index: number
}
export const round = (value: number) => Math.round(value * 10000) / 10000
export const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v))
export const frame = (id: string): Frame => ({ id, panX: 50, panY: 50, zoom: 1 })

export function turnPhoto(photo: Frame, degrees: 90 | -90): Frame {
  return {
    ...photo,
    rotation: ((photo.rotation ?? 0) + degrees + 360) % 360,
    flipX: photo.flipY,
    flipY: photo.flipX,
  }
}

// Crop percentages stay attached to the original image. Each slider needs
// the source axis and whether its direction is reversed on screen.
export function panAxes({
  rotation = 0,
  flipX = false,
  flipY = false,
}: Frame): ['panX' | 'panY', boolean][] {
  switch (rotation) {
    case 90:
      return [
        ['panY', !flipX],
        ['panX', flipY],
      ]
    case 180:
      return [
        ['panX', !flipX],
        ['panY', !flipY],
      ]
    case 270:
      return [
        ['panY', flipX],
        ['panX', !flipY],
      ]
    default:
      return [
        ['panX', flipX],
        ['panY', flipY],
      ]
  }
}

// Pages are numbered from 1 on the outside. Slots are zero-indexed.
export function spread(page: number, count: number) {
  const left = page - (page % 2)
  return [left, left + 1].filter((n) => n > 0 && n <= count)
}

// Store slots in the album's original coordinates. Turn the sheet clockwise
// for viewing, keeping each photo upright and each slot's index stable.
export function viewPage({ width, height }: Area, { slots, turned }: Pick<Page, 'turned' | 'slots'>) {
  if (!turned) return { width, height, slots }
  return {
    width: height,
    height: width,
    slots: slots.map((s) => ({
      ...s,
      x: round(height - s.y - s.h),
      y: s.x,
      w: s.h,
      h: s.w,
    })),
  }
}

export function toPhysicalSlot({ height }: Area, page: Page, s: Slot): Slot {
  if (!page.turned) return s
  return { ...s, x: s.y, y: round(height - s.x - s.w), w: s.h, h: s.w }
}

const grids = {
  four: { cols: 2, rows: 2, w: 4, h: 6 },
  pair: { cols: 1, rows: 2, w: 9, h: 6 },
  large: { cols: 1, rows: 1, w: 8, h: 12 },
}

// Reduce the gap before rejecting a print. Never reduce the print itself.
export function arrange({ width, height }: Area, layout: Layout): Slot[] | null {
  const mixed = layout === 'mixed'
  const { cols, rows, w, h } =
    typeof layout === 'object' ? layout : layout === 'mixed' ? grids.four : grids[layout]
  if (
    ![width, height, w, h].every((n) => Number.isFinite(n) && n > 0) ||
    ![cols, rows].every((n) => Number.isInteger(n) && n > 0 && n <= 10) ||
    round(cols * w) > width ||
    round(rows * h) > height ||
    (mixed && width < 9)
  )
    return null

  const dx = Math.min(0.25, (width - cols * w) / Math.max(1, cols - 1))
  const dy = Math.min(0.25, (height - rows * h) / Math.max(1, rows - 1))
  const left = (width - cols * w - (cols - 1) * dx) / 2
  const top = (height - rows * h - (rows - 1) * dy) / 2
  const slots: Slot[] = []
  for (let r = 0; r < rows; r++) {
    const y = round(top + r * (h + dy))
    if (mixed && !r) slots.push({ x: round((width - 9) / 2), y, w: 9, h })
    else for (let c = 0; c < cols; c++) slots.push({ x: round(left + c * (w + dx)), y, w, h })
  }
  return slots
}

export function fits(area: Area, s: Slot, others: Slot[]) {
  return (
    s.w > 0 &&
    s.h > 0 &&
    s.x >= 0 &&
    s.y >= 0 &&
    round(s.x + s.w) <= area.width &&
    round(s.y + s.h) <= area.height &&
    others.every(
      (o) =>
        round(s.x + s.w) <= o.x ||
        round(o.x + o.w) <= s.x ||
        round(s.y + s.h) <= o.y ||
        round(o.y + o.h) <= s.y,
    )
  )
}

export function changeLayout(area: Area, layout: Layout, old?: Page): Page {
  const slots = arrange(area, layout)
  if (!slots) throw Error('Prints do not fit this page')
  const placed = old?.slots.flatMap((s) => (s.frame ? [s.frame] : [])) ?? []
  slots.forEach((s, i) => (s.frame = placed[i]))
  return { layout, slots, turned: old?.turned }
}

export type Config = Area & { layout: Layout; count: number }
export function configure(p: Project | undefined, settings: Config): Page[] | null {
  const { layout, count } = settings
  if (!Number.isInteger(count) || count < 1 || count > 500 || !arrange(settings, layout)) return null
  const pages: Page[] = []
  for (let i = 0; i < count; i++) {
    const old = p?.pages[i]
    if (
      !old ||
      (!old.slots.some((s) => s.frame) && JSON.stringify(p?.layout) !== JSON.stringify(layout))
    ) {
      pages.push(changeLayout(settings, layout, old))
    } else if (p?.width === settings.width && p.height === settings.height) {
      pages.push(old)
    } else if (old.manual) {
      if (!old.slots.every((s) => fits(settings, s, []))) return null
      pages.push(old)
    } else {
      if (!arrange(settings, old.layout)) return null
      const next = changeLayout(settings, old.layout, old)
      next.slots.forEach((s, i) => (s.frame = old.slots[i].frame))
      pages.push(next)
    }
  }
  return pages
}

export function setPage(p: Project, n: number, page: Page) {
  return { ...p, pages: p.pages.with(n - 1, page) }
}

// Both numbers refer to the page's position, before and after the move.
export function movePage(p: Project, from: number, to: number) {
  if (from === to || !p.pages[from - 1] || !p.pages[to - 1]) return p
  const pages = p.pages.slice()
  const [page] = pages.splice(from - 1, 1)
  pages.splice(to - 1, 0, page)
  return { ...p, pages }
}

export const slotAt = (p: Project, pos: Position) => p.pages[pos.page - 1].slots[pos.index]
export function setSlot(p: Project, pos: Position, slot: Slot, manual = false) {
  const page = p.pages[pos.page - 1]
  return setPage(p, pos.page, {
    ...page,
    manual: manual || page.manual,
    slots: page.slots.with(pos.index, slot),
  })
}

export function place(p: Project, to: Position, source: Position | string | null) {
  const target = slotAt(p, to)
  if (source && typeof source === 'object') {
    const from = slotAt(p, source)
    const swapped = setSlot(p, source, { ...from, frame: target.frame })
    return setSlot(swapped, to, { ...target, frame: from.frame })
  }
  return setSlot(p, to, { ...target, frame: source ? frame(source) : undefined })
}

export function sizeOf({ w, h }: Slot) {
  const [small, large] = [Math.min(w, h), Math.max(w, h)]
  return small === 4 && large === 6 ? '6 × 4' : small + ' × ' + large
}
export function manifest(p: Project) {
  const photos = new Map(p.photos.map((photo) => [photo.id, photo]))
  return p.pages.flatMap((page, i) =>
    viewPage(p, page).slots.flatMap((s, index) => {
      if (!s.frame) return []
      const photo = photos.get(s.frame.id)!
      return [{ ...photo, page: i + 1, index, size: sizeOf(s), slot: s }]
    }),
  )
}

export function fill(p: Project, pages: number[]) {
  const used = new Set(manifest(p).map((item) => item.id))
  const photos = p.photos
    .filter((photo) => !used.has(photo.id))
    .sort((a, b) => Number(b.favourite) - Number(a.favourite))
  let i = 0
  for (const n of pages) {
    const page = p.pages[n - 1]
    const slots = page.slots.map((s) =>
      s.frame || i >= photos.length ? s : { ...s, frame: frame(photos[i++].id) },
    )
    p = setPage(p, n, { ...page, slots })
  }
  return p
}
