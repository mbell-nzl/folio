import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { memo } from 'preact/compat'
import {
  Check,
  Heart,
  ImagePlus,
  Maximize2,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  MousePointerClick,
  LoaderCircle,
} from 'lucide-preact'
import { type Photo, type Project } from './model'
import { Picture } from './Picture'
import { IconButton, Modal } from './ui'

export type LibraryProps = {
  album: Project
  edit: (p: Project) => void
  progress?: { total: number; done: number }
  remove: (id: string) => void
  choose: () => void
}
type TileActions = {
  favourite: (photo: Photo) => void
  view: (id: string) => void
  pick: (id: string) => void
  startDrag: (e: DragEvent, id: string) => void
}

// Keep unrelated photos out of a page turn or selection change.
const Tile = memo(function Tile({
  photo,
  used,
  selected,
  actions,
}: {
  photo: Photo
  used: boolean
  selected: boolean
  actions: { current: TileActions }
}) {
  return (
    <div class={'tile' + (selected ? ' selected' : '')}>
      <button
        draggable
        class="photo"
        title={photo.name + ' · Click to place or drag to a slot'}
        aria-label={'Select ' + photo.name}
        onDragStart={(e) => actions.current.startDrag(e, photo.id)}
        onClick={() => actions.current.pick(photo.id)}
      >
        <Picture id={photo.id} small />
        {used && (
          <span class="used" title="Placed in album">
            <Check />
          </span>
        )}
      </button>
      <button
        class={'heart' + (photo.favourite ? ' favourite' : '')}
        title={photo.favourite ? 'Remove from favourites' : 'Mark as must include'}
        aria-pressed={photo.favourite}
        aria-label={'Favourite ' + photo.name}
        onClick={() => actions.current.favourite(photo)}
      >
        <Heart />
      </button>
      <IconButton
        class="enlarge"
        label={'View ' + photo.name}
        onClick={() => actions.current.view(photo.id)}
      >
        <Maximize2 />
      </IconButton>
    </div>
  )
})

export function Library({
  album,
  edit,
  used,
  selected,
  pick,
  startDrag,
  choose,
  progress,
  remove,
}: LibraryProps & {
  used: Set<string>
  selected?: string
  pick: (id: string) => void
  startDrag: (e: DragEvent, id: string) => void
}) {
  const [filter, setFilter] = useState('All')
  const [view, setView] = useState<string>()
  const [deleting, setDeleting] = useState(false)
  const photos = album.photos.filter(
    (p) => filter === 'All' || (filter === 'Favourites' ? p.favourite : !used.has(p.id)),
  )
  const current = album.photos.find((p) => p.id === view)
  const index = album.photos.findIndex((p) => p.id === view)
  function favourite(photo: Photo) {
    edit({
      ...album,
      photos: album.photos.map((p) => (p.id === photo.id ? { ...p, favourite: !p.favourite } : p)),
    })
  }
  const close = () => {
    setView(undefined)
    setDeleting(false)
  }
  const actions = useRef({ favourite, view: setView, pick, startDrag })
  actions.current = { favourite, view: setView, pick, startDrag }
  useLayoutEffect(() => {
    if (!current || deleting) return
    function review(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || !current) return
      if (e.key === 'ArrowLeft' && index > 0) setView(album.photos[index - 1].id)
      if (e.key === 'ArrowRight' && index + 1 < album.photos.length) setView(album.photos[index + 1].id)
      if (e.key.toLowerCase() === 'f' && !e.repeat) favourite(current)
    }
    window.addEventListener('keydown', review)
    return () => window.removeEventListener('keydown', review)
  })
  return (
    <aside class="library" aria-label="Photo library">
      <div class="library-head">
        <div class="row">
          <h2>Photos</h2>
          <span class="count">{album.photos.length}</span>
          <div class="push" />
          <button
            class="primary import"
            disabled={!!progress}
            onClick={() => {
              setFilter('All')
              choose()
            }}
          >
            {progress ? (
              <>
                <LoaderCircle class="spin" />
                {progress.done} / {progress.total}
              </>
            ) : (
              <>
                <Plus /> Import
              </>
            )}
          </button>
        </div>
        <div class="filters">
          {['All', 'Favourites', 'Unused'].map((f) => (
            <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f === 'Favourites' && <Heart />}
              {f}
            </button>
          ))}
        </div>
      </div>
      {photos.length ? (
        <div class="photos" key={filter}>
          {photos.map((photo) => (
            <Tile
              key={photo.id}
              photo={photo}
              used={used.has(photo.id)}
              selected={selected === photo.id}
              actions={actions}
            />
          ))}
        </div>
      ) : (
        <div class="empty">
          {!album.photos.length ? (
            <>
              <ImagePlus />
              <b>Drop your photos here</b>
              <span>or use Import to choose files</span>
            </>
          ) : filter === 'Favourites' ? (
            <>
              <Heart />
              <b>No favourites yet</b>
              <span>Heart your must-include photos.</span>
            </>
          ) : (
            <>
              <Check />
              <b>All photos placed</b>
            </>
          )}
        </div>
      )}
      <div class="library-foot">
        <span class="used">
          <Check />
        </span>
        {used.size} of {album.photos.length} placed
        <progress max={album.photos.length || 1} value={used.size} />
      </div>
      {current && (
        <Modal title={deleting ? 'Remove photo?' : current.name} close={close} wide={!deleting}>
          {deleting ? (
            <>
              <p>
                Remove {current.name} from this library and every page? This clears the undo history.
                Your original is safe.
              </p>
              <footer>
                <button class="secondary" onClick={() => setDeleting(false)}>
                  Cancel
                </button>
                <button
                  class="danger"
                  onClick={() => {
                    remove(current.id)
                    close()
                  }}
                >
                  Remove photo
                </button>
              </footer>
            </>
          ) : (
            <>
              <div class="lightbox">
                <IconButton
                  label="Previous photo"
                  disabled={!index}
                  onClick={() => setView(album.photos[index - 1].id)}
                >
                  <ChevronLeft />
                </IconButton>
                <div class="light-image">
                  <Picture id={current.id} />
                </div>
                <IconButton
                  label="Next photo"
                  disabled={index === album.photos.length - 1}
                  onClick={() => setView(album.photos[index + 1].id)}
                >
                  <ChevronRight />
                </IconButton>
              </div>
              <footer>
                <IconButton label="Remove from library" onClick={() => setDeleting(true)}>
                  <Trash2 />
                </IconButton>
                <div class="push" />
                <button
                  class="secondary"
                  aria-pressed={current.favourite}
                  aria-keyshortcuts="f"
                  onClick={() => favourite(current)}
                >
                  <Heart class={current.favourite ? 'red' : ''} /> Favourite <kbd>F</kbd>
                </button>
                <button
                  class="primary"
                  onClick={() => {
                    pick(current.id)
                    close()
                  }}
                >
                  <MousePointerClick />
                  Place
                </button>
              </footer>
            </>
          )}
        </Modal>
      )}
    </aside>
  )
}
