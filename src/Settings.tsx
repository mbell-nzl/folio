import { useState } from 'preact/hooks'
import { Grid3X3, Plus, Trash2, Check, BookOpen, Settings2 } from 'lucide-preact'
import {
  arrange,
  configure,
  presets,
  viewPage,
  round,
  type Area,
  type Grid,
  type Layout,
  type Project,
} from './model'
import { Diagram, IconButton, Modal, NumberField } from './ui'

type Close = { close: () => void }
export function ProjectList({
  projects,
  current,
  open,
  create,
  edit,
  remove,
  busy,
  deletingProject,
  close,
}: Close & {
  projects: Project[]
  current?: string
  open: (p: Project) => void
  create: () => void
  edit: () => void
  remove: (id: string) => void
  busy: boolean
  deletingProject: boolean
}) {
  const [deleting, setDeleting] = useState<Project>()
  if (deleting)
    return (
      <Modal title="Delete project?" close={deletingProject ? undefined : () => setDeleting(undefined)}>
        <p>
          Delete <b>{deleting.name}</b>, its layouts and its local previews? Your original photos will
          stay on your device. This cannot be undone.
        </p>
        <footer>
          <button class="secondary" disabled={deletingProject} onClick={() => setDeleting(undefined)}>
            Cancel
          </button>
          <button class="danger" disabled={deletingProject} onClick={() => remove(deleting.id)}>
            Delete project
          </button>
        </footer>
      </Modal>
    )
  return (
    <Modal title="Projects" close={close}>
      <div class="stack">
        {projects.map((p) => (
          <div key={p.id} class={'project-row ' + (p.id === current ? 'current' : '')}>
            <button class="project-name" disabled={busy && p.id !== current} onClick={() => open(p)}>
              <BookOpen />
              <span>
                <b>{p.name}</b>
                <small>
                  {p.pages.length} {p.pages.length === 1 ? 'page' : 'pages'} · {p.photos.length} photos
                  {p.id === 'sample' ? ' · Sample' : ''}
                </small>
              </span>
            </button>
            {current === p.id && (
              <IconButton label="Project settings" onClick={edit}>
                <Settings2 />
              </IconButton>
            )}
            <IconButton disabled={busy} label={'Delete ' + p.name} onClick={() => setDeleting(p)}>
              <Trash2 />
            </IconButton>
          </div>
        ))}
      </div>
      <p class="hint">
        {busy
          ? 'Finish importing before switching projects.'
          : 'Projects and previews are saved in this browser on this device. Keep the originals for printing.'}
      </p>
      <footer>
        <button class="primary" disabled={busy} onClick={create}>
          <Plus /> New project
        </button>
      </footer>
    </Modal>
  )
}

export function LayoutOptions({
  area,
  layout,
  select,
  turned = false,
}: {
  area: Area
  layout: Layout
  select: (value: Layout) => void
  turned?: boolean
}) {
  const transpose = ({ cols, rows, w, h }: Grid) => ({ cols: rows, rows: cols, w: h, h: w })
  const custom = typeof layout === 'object' ? (turned ? transpose(layout) : layout) : null
  function update(key: keyof Grid, n: number) {
    if (!custom) return
    const grid = { ...custom, [key]: n }
    select(turned ? transpose(grid) : grid)
  }
  return (
    <>
      <div class="layouts">
        {(Object.keys(presets) as (keyof typeof presets)[]).map((key) => {
          const slots = arrange(area, key)
          const example = slots ? area : { width: 10, height: 13 }
          const diagram = viewPage(example, { turned, slots: slots ?? arrange(example, key)! })
          return (
            <button
              key={key}
              type="button"
              aria-pressed={layout === key}
              disabled={!slots}
              title={!slots ? 'Prints do not fit this area' : presets[key]}
              onClick={() => select(key)}
            >
              <Diagram area={diagram} slots={diagram.slots} />
              <span>{presets[key]}″</span>
            </button>
          )
        })}
        <button
          type="button"
          aria-pressed={!!custom}
          onClick={() => select({ cols: 1, rows: 1, w: turned ? 4 : 6, h: turned ? 6 : 4 })}
        >
          <Grid3X3 />
          <span>Custom grid</span>
        </button>
      </div>
      {custom && (
        <div class="fields">
          <NumberField
            label="Columns"
            integer
            min={1}
            max={10}
            value={custom.cols}
            set={(v) => update('cols', v)}
          />
          <NumberField
            label="Rows"
            integer
            min={1}
            max={10}
            value={custom.rows}
            set={(v) => update('rows', v)}
          />
          <NumberField label="Print W (in)" value={custom.w} set={(v) => update('w', v)} />
          <NumberField label="Print H (in)" value={custom.h} set={(v) => update('h', v)} />
        </div>
      )}
    </>
  )
}

export function Settings({
  album,
  submit,
  close,
}: Close & { album?: Project; submit: (p: Project) => void }) {
  const [name, setName] = useState(album?.name ?? '')
  const [unit, setUnit] = useState(album?.unit ?? 'in')
  const [count, setCount] = useState(album?.pages.length ?? 50)
  const [area, setArea] = useState<Area>(album ?? { width: 10, height: 13 })
  const [layout, select] = useState<Layout>(album?.layout ?? 'four')
  const [whsmith, setPreset] = useState(
    !album || (count === 50 && area.width === 10 && area.height === 13),
  )
  const [confirm, setConfirm] = useState(false)
  const factor = unit === 'in' ? 1 : 2.54
  const settings = { width: area.width, height: area.height, count, layout }
  const pages = configure(album, settings)
  const valid = arrange(area, layout)
  const dropped =
    album?.pages.slice(count).reduce((n, p) => n + p.slots.filter((s) => s.frame).length, 0) ?? 0
  const action = album ? 'Save changes' : 'Create project'
  return (
    <Modal title={album ? 'Project settings' : 'New project'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!pages || !name.trim()) return
          if (dropped && !confirm) {
            setConfirm(true)
            return
          }
          submit({
            id: album?.id ?? crypto.randomUUID(),
            photos: album?.photos ?? [],
            name: name.trim(),
            unit,
            width: area.width,
            height: area.height,
            layout,
            pages,
          })
        }}
      >
        <div class="stack">
          <label>
            Project name
            <input
              autoFocus
              required
              placeholder="e.g. South Island road trip"
              maxLength={70}
              value={name}
              onInput={(e) => setName(e.currentTarget.value)}
            />
          </label>
          <label>
            Album preset
            <select
              value={whsmith ? 'whsmith' : 'custom'}
              onChange={(e) => {
                const preset = e.currentTarget.value === 'whsmith'
                setPreset(preset)
                if (preset) {
                  setCount(50)
                  setArea({ width: 10, height: 13 })
                  select('four')
                  setConfirm(false)
                }
              }}
            >
              <option value="whsmith">WHSmith · 25 leaves / 50 sides</option>
              <option value="custom">Custom album, book or board</option>
            </select>
          </label>
          <section>
            <div class="subhead">
              <b>Usable space per side</b>
              <div class="seg">
                {(['in', 'cm'] as const).map((u) => (
                  <button type="button" aria-pressed={u === unit} onClick={() => setUnit(u)}>
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <div class="fields">
              {(['width', 'height'] as const).map((k) => (
                <NumberField
                  label={k === 'width' ? 'Width' : 'Height'}
                  value={round(area[k] * factor)}
                  min={factor}
                  max={120 * factor}
                  set={(v) => {
                    setArea({ ...area, [k]: round(v / factor) })
                    setPreset(false)
                  }}
                />
              ))}
              <NumberField
                integer
                min={1}
                max={500}
                label="Pages"
                value={count}
                set={(v) => {
                  setCount(v)
                  setPreset(false)
                  setConfirm(false)
                }}
              />
            </div>
            <p class="hint">
              {whsmith
                ? 'Estimated dimensions. Measure the adhesive area, excluding the binding, before ordering prints.'
                : 'Count each usable side as a page. Use one page for a board.'}
            </p>
          </section>
          <section>
            <b>{album ? 'Default layout for empty pages' : 'Starting layout'}</b>
            <LayoutOptions area={area} layout={layout} select={select} />
            {pages ? (
              <p class="hint">
                {valid!.length} slots per new page · {pages.reduce((n, p) => n + p.slots.length, 0)}{' '}
                slots total
              </p>
            ) : (
              <p class="warning">
                {!valid
                  ? 'Select smaller prints or increase the usable area.'
                  : count >= 1 && count <= 500
                    ? 'An existing layout won’t fit. Adjust it before reducing the page size.'
                    : 'Choose 1 to 500 pages.'}
              </p>
            )}
            {!!dropped && (
              <p class="warning">Shortening this project returns {dropped} prints to the library.</p>
            )}
          </section>
        </div>
        <footer>
          <button class="secondary" type="button" onClick={close}>
            Cancel
          </button>
          <button class="primary" disabled={!pages || !name.trim()}>
            <Check />
            {confirm && dropped ? 'Confirm shorter album' : action}
          </button>
        </footer>
      </form>
    </Modal>
  )
}
