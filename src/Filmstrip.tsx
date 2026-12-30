import { useEffect, useRef, useState } from 'preact/hooks'
import { Grid2X2, Plus } from 'lucide-preact'
import { memo } from 'preact/compat'
import { Picture } from './Picture'
import { IconButton, bounds } from './ui'
import { viewPage, type Area, type Page, type Project } from './model'

const PageThumbnail = memo(function Thumbnail({ page, width, height }: { page: Page } & Area) {
  const view = viewPage({ width, height }, page)
  return (
    <div class="mini" style={{ aspectRatio: String(view.width / view.height) }}>
      {view.slots.map((s) => (
        <div style={bounds(view, s)}>{s.frame && <Picture small id={s.frame.id} crop={s.frame} />}</div>
      ))}
    </div>
  )
})

type Move = (from: number, to: number) => void

function MoveForm({ active, count, move }: { active: number; count: number; move: Move }) {
  const limits = { min: 1, max: count, required: true }
  return (
    <form
      class="move-page row"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        move(Number(data.get('from')), Number(data.get('to')))
        e.currentTarget.reset()
      }}
    >
      <span class="hint">Drag pages to reorder</span>
      <label>
        Move page
        <input type="number" name="from" defaultValue={active} {...limits} />
      </label>
      <label>
        to
        <input type="number" name="to" aria-label="Destination page" {...limits} />
      </label>
      <button class="secondary">Move</button>
    </form>
  )
}

export function Filmstrip({
  album,
  active,
  visible,
  navigate,
  move,
  overview,
  append,
}: {
  album: Project
  active: number
  visible: number[]
  navigate: (n: number) => void
  move: Move
  overview?: () => void
  append?: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const count = album.pages.length
  const [source, setSource] = useState<number>()
  const [marker, setMarker] = useState<{ page: number; after: boolean }>()
  function endDrag() {
    setSource(undefined)
    setMarker(undefined)
  }
  useEffect(() => {
    const wrap = ref.current
    if (!wrap) return
    if (!overview) {
      wrap.children[active - 1].scrollIntoView({ block: 'nearest' })
      return
    }
    const selection = wrap.querySelectorAll<HTMLButtonElement>('[aria-current=true]')
    if (!selection.length) return
    const start = selection[0].offsetLeft
    const last = selection[selection.length - 1]
    const end = last.offsetLeft + last.offsetWidth
    if (start < wrap.scrollLeft || end > wrap.scrollLeft + wrap.clientWidth) {
      wrap.scrollLeft = (start + end - wrap.clientWidth) / 2
    }
  }, [active, album.pages, !!overview, album.width, album.height])

  return (
    <div class={overview ? 'filmstrip' : 'overview'}>
      {overview && (
        <button class="all-pages" onClick={overview}>
          <Grid2X2 />
          All pages
        </button>
      )}
      {!overview && count > 1 && <MoveForm key={active} active={active} count={count} move={move} />}
      <div
        class="thumbs"
        ref={ref}
        onWheel={(e) => {
          if (overview && Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY
        }}
      >
        {album.pages.map((page, i) => {
          const n = i + 1
          function markDrop(e: preact.JSX.TargetedDragEvent<HTMLButtonElement>) {
            if (!source) return
            e.preventDefault()
            const { left, width } = e.currentTarget.getBoundingClientRect()
            // Dropping in the middle moves the page to this number. The
            // outer thirds let you insert on either side of the thumbnail.
            const after = e.clientX - left > width * (source < n ? 1 / 3 : 2 / 3)
            if (marker?.page !== n || marker.after !== after) setMarker({ page: n, after })
          }
          return (
            <button
              key={i}
              aria-label={'Go to page ' + n}
              aria-current={visible.includes(n)}
              title={count > 1 ? 'Drag to reorder pages' : undefined}
              draggable={count > 1}
              class={source === n ? 'moving' : ''}
              data-insert={marker?.page === n ? (marker.after ? 'after' : 'before') : undefined}
              onClick={() => navigate(n)}
              onDragStart={(e) => {
                e.dataTransfer!.effectAllowed = 'move'
                e.dataTransfer!.setData('application/x-folio-page', String(n))
                setSource(n)
              }}
              onDragEnter={markDrop}
              onDragOver={markDrop}
              onDragLeave={() => {
                if (marker?.page === n) setMarker(undefined)
              }}
              onDragEnd={endDrag}
              onDrop={(e) => {
                if (!source || marker?.page !== n) return
                e.preventDefault()
                const gap = marker.after ? n : n - 1
                move(source, gap < source ? gap + 1 : gap)
                endDrag()
              }}
            >
              <PageThumbnail page={page} width={album.width} height={album.height} />
              {n}
            </button>
          )
        })}
      </div>
      {append && (
        <IconButton label="Add page" disabled={album.pages.length >= 500} onClick={append}>
          <Plus />
        </IconButton>
      )}
    </div>
  )
}
