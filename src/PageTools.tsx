import { useState } from 'preact/hooks'
import {
  ArrowLeftRight,
  Check,
  RotateCcw,
  RotateCw,
  FlipHorizontal2,
  FlipVertical2,
  RectangleHorizontal,
  RectangleVertical,
} from 'lucide-preact'
import {
  arrange,
  changeLayout,
  clamp,
  fits,
  frame,
  round,
  setPage,
  setSlot,
  sizeOf,
  toPhysicalSlot,
  turnPhoto,
  viewPage,
  panAxes,
  type Layout,
  type Position,
  type Project,
  type Slot,
} from './model'
import { Picture } from './Picture'
import { LayoutOptions } from './Settings'
import { IconButton, Modal, NumberField, bounds } from './ui'

type ToolProps = { album: Project; edit: (p: Project) => void; close: () => void }
export function LayoutDialog({
  album,
  edit,
  initial,
  numbers,
  close,
}: ToolProps & { initial: number; numbers: number[] }) {
  const [page, setPageNo] = useState(initial)
  const old = album.pages[page - 1]
  const [choice, select] = useState<Layout>()
  const layout = choice ?? old.layout
  const [turned, turn] = useState(!!old.turned)
  const square = album.width === album.height
  const originalLandscape = album.width > album.height
  const landscape = turned !== originalLandscape
  const slots = arrange(album, layout)
  const placed = old.slots.filter((s) => s.frame).length
  const over = placed - (slots?.length ?? 0)
  return (
    <Modal title="Page layout" close={close}>
      <div class="seg pages">
        {numbers.map((n) => (
          <button
            aria-pressed={page === n}
            onClick={() => {
              setPageNo(n)
              select(undefined)
              turn(!!album.pages[n - 1].turned)
            }}
          >
            Page {n}
          </button>
        ))}
      </div>
      <div class="subhead orientation">
        <b>Orientation</b>
        <div class="seg">
          <button aria-pressed={!landscape} onClick={() => turn(originalLandscape)}>
            <RectangleVertical />
            {square ? 'Original' : 'Portrait'}
          </button>
          <button aria-pressed={landscape} onClick={() => turn(!originalLandscape)}>
            <RectangleHorizontal />
            {square ? '90° turn' : 'Landscape'}
          </button>
        </div>
      </div>
      <LayoutOptions area={album} layout={layout} select={select} turned={turned} />
      {!slots ? (
        <p class="warning">These prints won’t fit this page.</p>
      ) : over > 0 ? (
        <p class="warning">
          {over} extra {over === 1 ? 'photo returns' : 'photos return'} to the library. You can undo
          this.
        </p>
      ) : (
        <p class="hint">
          {slots.length} {slots.length === 1 ? 'slot' : 'slots'} · Prints are centred on the page. Sizes
          are in inches.
        </p>
      )}
      <footer>
        <button
          class="plain"
          disabled={!placed}
          onClick={() => {
            edit(
              setPage(album, page, {
                ...old,
                slots: old.slots.map((s) => ({ ...s, frame: undefined })),
              }),
            )
            close()
          }}
        >
          Clear page
        </button>
        <div class="push" />
        <button
          class="primary"
          disabled={!slots}
          onClick={() => {
            const updated = choice ? changeLayout(album, layout, old) : old
            edit(setPage(album, page, { ...updated, turned }))
            close()
          }}
        >
          <Check /> Apply layout
        </button>
      </footer>
    </Modal>
  )
}

export function PrintDialog({ album, edit, position, close }: ToolProps & { position: Position }) {
  const page = album.pages[position.page - 1]
  const view = viewPage(album, page)
  const initial = view.slots[position.index]
  const [s, set] = useState<Slot>(initial)
  const others = view.slots.filter((o) => o !== initial)
  const valid = fits(view, s, others)
  const crop = s.frame
  const geometry = ['x', 'y', 'w', 'h'] as const
  const changed = geometry.some((k) => initial[k] !== s[k])
  function resize(w: number, h: number) {
    set({
      ...s,
      w,
      h,
      x: round(clamp(initial.x + (initial.w - w) / 2, 0, Math.max(0, view.width - w))),
      y: round(clamp(initial.y + (initial.h - h) / 2, 0, Math.max(0, view.height - h))),
    })
  }
  return (
    <Modal title={'Edit print · Page ' + position.page} close={close} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) {
            edit(setSlot(album, position, toPhysicalSlot(album, page, s), changed))
            close()
          }
        }}
      >
        <div class="edit-print">
          <div class="arrange-box">
            <div
              class="mini"
              style={{
                aspectRatio: String(view.width / view.height),
                width: 'min(100%, ' + (270 * view.width) / view.height + 'px)',
              }}
            >
              {others.map((o) => (
                <div style={bounds(view, o)}>
                  {o.frame && <Picture id={o.frame.id} small crop={o.frame} />}
                </div>
              ))}
              <div
                class={'movable' + (valid ? '' : ' invalid')}
                style={bounds(view, s)}
                onPointerDown={(e) => {
                  const node = e.currentTarget
                  const rect = node.parentElement!.getBoundingClientRect()
                  const startX = e.clientX,
                    startY = e.clientY
                  node.setPointerCapture(e.pointerId)
                  node.onpointermove = (event) => {
                    if (!node.hasPointerCapture(event.pointerId)) return
                    const x = clamp(
                      s.x + ((event.clientX - startX) * view.width) / rect.width,
                      0,
                      Math.max(0, view.width - s.w),
                    )
                    const y = clamp(
                      s.y + ((event.clientY - startY) * view.height) / rect.height,
                      0,
                      Math.max(0, view.height - s.h),
                    )
                    set({ ...s, x: round(x), y: round(y) })
                  }
                }}
              >
                {crop && <Picture id={crop.id} crop={crop} />}
              </div>
            </div>
            <p class="hint">Drag to move the print.</p>
          </div>
          <div class="stack">
            <label>
              Print size
              <select
                value={sizeOf(s)}
                onChange={(e) => {
                  const [a, b] = e.currentTarget.value
                    .split(' × ')
                    .map(Number)
                    .sort((v, w) => v - w)
                  if (a && b) s.w > s.h ? resize(b, a) : resize(a, b)
                }}
              >
                {['6 × 4', '5 × 7', '6 × 9', '8 × 10', '8 × 12'].map((size) => (
                  <option value={size}>{size}″</option>
                ))}
                <option
                  value={
                    ['6 × 4', '5 × 7', '6 × 9', '8 × 10', '8 × 12'].includes(sizeOf(s)) ? '' : sizeOf(s)
                  }
                  disabled
                >
                  Custom
                </option>
              </select>
            </label>
            <div class="fields">
              <NumberField label="Width (in)" value={s.w} set={(v) => resize(v, s.h)} />
              <NumberField label="Height (in)" value={s.h} set={(v) => resize(s.w, v)} />
              <button
                type="button"
                class="secondary swap"
                aria-label="Swap print width and height"
                title="Swap print width and height"
                onClick={() => resize(s.h, s.w)}
              >
                <ArrowLeftRight />
              </button>
            </div>
            <div class="fields">
              <NumberField label="Left (in)" value={s.x} min={0} set={(v) => set({ ...s, x: v })} />
              <NumberField label="Top (in)" value={s.y} min={0} set={(v) => set({ ...s, y: v })} />
            </div>
            {crop && (
              <section>
                <div class="subhead photo-tools">
                  <b>Photo</b>
                  <div class="row">
                    <IconButton
                      label="Rotate photo anticlockwise"
                      onClick={() => set({ ...s, frame: turnPhoto(crop, -90) })}
                    >
                      <RotateCcw />
                    </IconButton>
                    <IconButton
                      label="Rotate photo clockwise"
                      onClick={() => set({ ...s, frame: turnPhoto(crop, 90) })}
                    >
                      <RotateCw />
                    </IconButton>
                    <IconButton
                      label="Flip horizontally"
                      aria-pressed={!!crop.flipX}
                      onClick={() => set({ ...s, frame: { ...crop, flipX: !crop.flipX } })}
                    >
                      <FlipHorizontal2 />
                    </IconButton>
                    <IconButton
                      label="Flip vertically"
                      aria-pressed={!!crop.flipY}
                      onClick={() => set({ ...s, frame: { ...crop, flipY: !crop.flipY } })}
                    >
                      <FlipVertical2 />
                    </IconButton>
                  </div>
                </div>
                {([['zoom', false], ...panAxes(crop)] as const).map(([key, reverse], i) => (
                  <label class="slider">
                    {['Zoom', 'Horizontal', 'Vertical'][i]}
                    <input
                      type="range"
                      min={i ? 0 : 1}
                      max={i ? 100 : 3}
                      step={i ? 1 : 0.01}
                      value={reverse ? 100 - crop[key] : crop[key]}
                      onInput={(e) =>
                        set({
                          ...s,
                          frame: {
                            ...crop,
                            [key]: reverse
                              ? 100 - e.currentTarget.valueAsNumber
                              : e.currentTarget.valueAsNumber,
                          },
                        })
                      }
                    />
                  </label>
                ))}
              </section>
            )}
          </div>
        </div>
        {!valid && (
          <p class="warning">
            Keep the print inside the page without overlapping another slot. Switch layouts for more
            room.
          </p>
        )}
        <footer>
          <button
            type="button"
            class="plain"
            onClick={() => set({ ...initial, frame: crop ? frame(crop.id) : undefined })}
          >
            <RotateCcw />
            Reset
          </button>
          <div class="push" />
          <button class="primary" disabled={!valid}>
            <Check />
            Apply changes
          </button>
        </footer>
      </form>
    </Modal>
  )
}
