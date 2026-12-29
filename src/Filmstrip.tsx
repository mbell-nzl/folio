import { useEffect, useRef } from 'preact/hooks'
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

export function Filmstrip({
  album,
  visible,
  navigate,
  overview,
  append,
}: {
  album: Project
  visible: number[]
  navigate: (n: number) => void
  overview?: () => void
  append?: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const orientations = visible.map((n) => Number(!!album.pages[n - 1].turned)).join('')
  useEffect(() => {
    const wrap = ref.current
    if (!wrap || !overview) return
    const selection = wrap.querySelectorAll<HTMLButtonElement>('[aria-current=true]')
    if (!selection.length) return
    const start = selection[0].offsetLeft
    const last = selection[selection.length - 1]
    const end = last.offsetLeft + last.offsetWidth
    if (start < wrap.scrollLeft || end > wrap.scrollLeft + wrap.clientWidth) {
      wrap.scrollLeft = (start + end - wrap.clientWidth) / 2
    }
  }, [visible[0], orientations, !!overview, album.width, album.height])

  return (
    <div class={overview ? 'filmstrip' : 'overview'}>
      {overview && (
        <button class="all-pages" onClick={overview}>
          <Grid2X2 />
          All pages
        </button>
      )}
      <div
        class="thumbs"
        ref={ref}
        onWheel={(e) => {
          if (overview && Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY
        }}
      >
        {album.pages.map((page, i) => (
          <button
            key={i}
            aria-label={'Go to page ' + (i + 1)}
            aria-current={visible.includes(i + 1)}
            onClick={() => navigate(i + 1)}
          >
            <PageThumbnail page={page} width={album.width} height={album.height} />
            {i + 1}
          </button>
        ))}
      </div>
      {append && (
        <IconButton label="Add page" disabled={album.pages.length >= 500} onClick={append}>
          <Plus />
        </IconButton>
      )}
    </div>
  )
}
