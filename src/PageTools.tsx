import { useState } from 'preact/hooks'
import { ArrowLeftRight, Check, RotateCcw } from 'lucide-preact'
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
  slotAt,
  type Layout,
  type Position,
  type Project,
  type Slot,
} from './model'
import { Picture } from './Picture'
import { LayoutOptions } from './Settings'
import { Modal, NumberField, bounds } from './ui'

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
  const [layout, select] = useState<Layout>(old.layout)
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
              select(album.pages[n - 1].layout)
            }}
          >
            Page {n}
          </button>
        ))}
      </div>
      <LayoutOptions area={album} layout={layout} select={select} />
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
            edit(setPage(album, page, changeLayout(album, layout, old)))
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
  const initial = slotAt(album, position)
  const [s, set] = useState<Slot>(initial)
  const others = album.pages[position.page - 1].slots.filter((o) => o !== initial)
  const valid = fits(album, s, others)
  const crop = s.frame
  const geometry = ['x', 'y', 'w', 'h'] as const
  const changed = geometry.some((k) => initial[k] !== s[k])
  function resize(w: number, h: number) {
    set({
      ...s,
      w,
      h,
      x: round(clamp(initial.x + (initial.w - w) / 2, 0, Math.max(0, album.width - w))),
      y: round(clamp(initial.y + (initial.h - h) / 2, 0, Math.max(0, album.height - h))),
    })
  }
  return (
    <Modal title={'Edit print · Page ' + position.page} close={close} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) {
            edit(setSlot(album, position, s, changed))
            close()
          }
        }}
      >
        <div class="edit-print">
          <div class="arrange-box">
            <div
              class="mini"
              style={{
                aspectRatio: String(album.width / album.height),
                width: 'min(100%, ' + (270 * album.width) / album.height + 'px)',
              }}
            >
              {others.map((o) => (
                <div style={bounds(album, o)}>
                  {o.frame && <Picture id={o.frame.id} small crop={o.frame} />}
                </div>
              ))}
              <div
                class={'movable' + (valid ? '' : ' invalid')}
                style={bounds(album, s)}
                onPointerDown={(e) => {
                  const node = e.currentTarget
                  const rect = node.parentElement!.getBoundingClientRect()
                  const startX = e.clientX,
                    startY = e.clientY
                  node.setPointerCapture(e.pointerId)
                  node.onpointermove = (event) => {
                    if (!node.hasPointerCapture(event.pointerId)) return
                    const x = clamp(
                      s.x + ((event.clientX - startX) * album.width) / rect.width,
                      0,
                      Math.max(0, album.width - s.w),
                    )
                    const y = clamp(
                      s.y + ((event.clientY - startY) * album.height) / rect.height,
                      0,
                      Math.max(0, album.height - s.h),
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
                title="Swap width and height"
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
                <b>Photo crop</b>
                {(['zoom', 'panX', 'panY'] as const).map((key, i) => (
                  <label class="slider">
                    {['Zoom', 'Horizontal', 'Vertical'][i]}
                    <input
                      type="range"
                      min={i ? 0 : 1}
                      max={i ? 100 : 3}
                      step={i ? 1 : 0.01}
                      value={crop[key]}
                      onInput={(e) =>
                        set({ ...s, frame: { ...crop, [key]: e.currentTarget.valueAsNumber } })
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
