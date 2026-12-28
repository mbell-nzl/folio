import { useEffect, useRef } from 'preact/hooks'
import { Grid2X2, Plus } from 'lucide-preact'
import { memo } from 'preact/compat'
import { Picture } from './Picture'
import { IconButton, bounds } from './ui'
import type { Area, Page, Project } from './model'

const PageThumbnail = memo(function Thumbnail({ page, width, height }: { page: Page } & Area) {
  return (
    <div class="mini" style={{ aspectRatio: String(width / height) }}>
      {page.slots.map((s) => (
        <div style={bounds({ width, height }, s)}>
          {s.frame && <Picture small id={s.frame.id} crop={s.frame} />}
        </div>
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
  useEffect(() => {
    const selected = ref.current?.querySelector<HTMLButtonElement>('[aria-current=true]')
    if (selected && overview) {
      const wrap = ref.current!
      const x = selected.offsetLeft - wrap.scrollLeft
      if (x < 0 || x + selected.offsetWidth * visible.length > wrap.clientWidth) {
        wrap.scrollLeft = selected.offsetLeft - wrap.clientWidth / 2 + selected.offsetWidth
      }
    }
  }, [visible[0], visible.length, !!overview])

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
