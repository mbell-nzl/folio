import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crop,
  Ellipsis,
  ImagePlus,
  LayoutTemplate,
  Maximize,
  Minus,
  Plus,
  Ruler,
  RotateCw,
  RotateCcw,
  Trash2,
  WandSparkles,
  X,
} from 'lucide-preact'
import {
  changeLayout,
  clamp,
  fill,
  manifest,
  movePage,
  place,
  sizeOf,
  slotAt,
  spread,
  setPage,
  setSlot,
  turnPhoto,
  viewPage,
  type Position,
  type Project,
} from './model'
import { Library, type LibraryProps } from './Library'
import { LayoutDialog, PrintDialog } from './PageTools'
import { Filmstrip } from './Filmstrip'
import { Picture } from './Picture'
import { IconButton, Modal, bounds } from './ui'

type Selection = Position | string
type EditorProps = LibraryProps & {
  preview: boolean
  add: (files: File[]) => void
  notify: (message: string) => void
}
const same = (a: Position, b: Position) => a.page === b.page && a.index === b.index

export function Editor({ album, edit, preview, add, notify, ...library }: EditorProps) {
  const count = album.pages.length
  const [cursor, setCursor] = useState(() => {
    const saved = Number(localStorage.getItem('page:' + album.id))
    const n = clamp(saved || (album.id === 'sample' ? 4 : 1), 1, count)
    return { n, pages: album.pages }
  })
  // Undo and redo reuse whole pages when changing their order. An edit
  // that replaces a page instead keeps its number.
  function currentNumber(n: number) {
    if (cursor.pages === album.pages) return n
    return album.pages.indexOf(cursor.pages[n - 1]) + 1 || n
  }
  const active = Math.min(currentNumber(cursor.n), count)
  const visible = spread(active, count)
  const [sizes, toggle] = useState(false)
  const [scale, setScale] = useState(100)
  const [layout, showLayout] = useState<number>()
  const [overview, showOverview] = useState(false)
  const [editing, setEditing] = useState<Position>()
  const [selection, select] = useState<Selection>()
  const [dragOver, setOver] = useState<Position>()
  const [dropping, setDropping] = useState(false)
  const dragging = useRef<Selection>()
  const placed = manifest(album)
  const used = new Set(placed.map((p) => p.id))
  const picked = typeof selection === 'string' ? album.photos.find((p) => p.id === selection) : undefined
  const selected =
    typeof selection === 'object' && album.pages[selection.page - 1]?.slots[selection.index]
      ? selection
      : undefined
  const slot = selected && slotAt(album, selected)
  const sheets = visible.map((n) => viewPage(album, album.pages[n - 1]))
  const height = Math.max(...sheets.map((s) => s.height))
  const ratio = sheets.reduce((sum, s) => sum + s.width, 0) / height
  const separate = sheets.some((s) => s.height !== height)
  const prev = visible[0] - 1,
    next = visible.at(-1)! + 1
  const busy = !!library.progress

  function go(n: number, project = album) {
    setCursor({ n, pages: project.pages })
  }
  function navigate(n: number) {
    go(clamp(n, 1, count))
    showOverview(false)
    if (selected && !slot?.frame) select(undefined)
  }
  function apply(p: Project) {
    edit(p)
    select(undefined)
  }
  function move(from: number, to: number) {
    const next = movePage(album, from, to)
    if (next === album) return
    apply(next)
    go(to, next)
  }
  function rotatePage(n: number) {
    const page = album.pages[n - 1]
    edit(setPage(album, n, { ...page, turned: !page.turned }))
    go(n)
  }
  function rotateSelectedPhoto() {
    if (!selected || !slot?.frame) return
    edit(setSlot(album, selected, { ...slot, frame: turnPhoto(slot.frame, 90) }))
  }
  function assign(to: Position, src: Selection) {
    const swapping = typeof src === 'object'
    if (swapping && same(to, src)) {
      select(undefined)
      return
    }
    const replacing = !swapping && slotAt(album, to).frame
    apply(place(album, to, src))
    if (replacing) notify('Photo replaced · Undo to restore')
  }
  function pick(id: string) {
    if (selected) assign(selected, id)
    else select(picked?.id === id ? undefined : id)
  }
  function chooseSlot(pos: Position) {
    if (picked) assign(pos, picked.id)
    else if (selected && slot?.frame) assign(pos, selected)
    else if (selected && same(selected, pos)) select(undefined)
    else {
      select(pos)
      go(pos.page)
      if (!album.photos.length && !busy) library.choose()
    }
  }
  function autoFill() {
    const p = fill(album, visible)
    const added = manifest(p).length - placed.length
    if (!added) {
      const empty = visible.some((n) => album.pages[n - 1].slots.some((s) => !s.frame))
      notify(empty ? 'Import more photos to fill empty slots.' : 'All slots on this spread are filled.')
    } else {
      apply(p)
      notify(added + ' ' + (added === 1 ? 'photo' : 'photos') + ' placed · Favourites first')
    }
  }
  function startDrag(e: DragEvent, source: Selection) {
    dragging.current = source
    e.dataTransfer!.effectAllowed = typeof source === 'string' ? 'copy' : 'move'
    e.dataTransfer!.setData('text/plain', 'Folio photo')
  }
  function endDrag() {
    dragging.current = undefined
    setOver(undefined)
    setDropping(false)
  }
  useLayoutEffect(() => {
    if (cursor.pages === album.pages) return
    if (typeof selection === 'object' && currentNumber(selection.page) !== selection.page) {
      select(undefined)
    }
    go(active)
  }, [album.pages])
  useEffect(() => {
    localStorage.setItem('page:' + album.id, String(active))
  }, [active])
  useEffect(() => {
    select(undefined)
    setScale(100)
  }, [preview])
  useLayoutEffect(() => {
    function keys(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft' && prev > 0) navigate(prev)
      if (e.key === 'ArrowRight' && next <= count) navigate(next)
      if (e.key === 'Escape') select(undefined)
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected && slot?.frame)
        apply(place(album, selected, null))
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  const film = { album, active, visible, navigate, move }
  return (
    <main
      class="editor"
      onDragEnd={endDrag}
      onDragOver={(e) => {
        if (!e.dataTransfer?.types.includes('Files')) return
        e.preventDefault()
        if (!preview && !busy) setDropping(true)
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget || !e.currentTarget.contains(e.relatedTarget as Node)) setDropping(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        if (!preview && e.dataTransfer?.files.length) add(Array.from(e.dataTransfer.files))
        endDrag()
      }}
    >
      {!preview && (
        <Library
          album={album}
          edit={edit}
          used={used}
          selected={picked?.id}
          pick={pick}
          startDrag={startDrag}
          {...library}
        />
      )}
      <section class="desk">
        {!preview && (
          <div class="toolbar">
            {picked || selected ? (
              <div class="selection-tools">
                <IconButton label="Cancel selection" onClick={() => select(undefined)}>
                  <X />
                </IconButton>
                {picked ? (
                  <>
                    <b class="chosen-name">{picked.name}</b>
                    <span>Choose a slot to place it</span>
                  </>
                ) : (
                  selected &&
                  slot && (
                    <>
                      <span class="selected-size">
                        Page {selected.page} · {sizeOf(slot)}″
                      </span>
                      <button onClick={() => setEditing(selected)}>
                        <Crop />
                        {slot.frame ? 'Edit print' : 'Size & position'}
                      </button>
                      {slot.frame && (
                        <>
                          <IconButton label="Rotate photo clockwise" onClick={rotateSelectedPhoto}>
                            <RotateCw />
                          </IconButton>
                          <IconButton
                            label="Remove from page"
                            onClick={() => apply(place(album, selected, null))}
                          >
                            <Trash2 />
                          </IconButton>
                        </>
                      )}
                      <span class="guidance">
                        {slot.frame
                          ? 'Choose another photo to swap or replace'
                          : 'Choose a photo from the library'}
                      </span>
                    </>
                  )
                )}
              </div>
            ) : (
              <>
                <button class="layout-btn" onClick={() => showLayout(active)}>
                  <LayoutTemplate /> Layout <ChevronDown />
                </button>
                <button title="Fill empty slots on this spread, favourites first" onClick={autoFill}>
                  <WandSparkles /> Auto-fill
                </button>
                <span class="divider" />
                <button class="sizes" aria-pressed={sizes} onClick={() => toggle(!sizes)}>
                  <Ruler /> Show sizes <span class="switch" />
                </button>
              </>
            )}
            <div class="push" />
            <div class="zoom">
              <IconButton label="Zoom out" disabled={scale <= 50} onClick={() => setScale(scale - 10)}>
                <Minus />
              </IconButton>
              <button class="percent" title="Reset zoom" onClick={() => setScale(100)}>
                {scale}%
              </button>
              <IconButton label="Zoom in" disabled={scale >= 200} onClick={() => setScale(scale + 10)}>
                <Plus />
              </IconButton>
              <span class="divider" />
              <IconButton label="Fit to screen" onClick={() => setScale(100)}>
                <Maximize />
              </IconButton>
            </div>
          </div>
        )}
        <div class="stage">
          <IconButton
            class="turn prev"
            label="Previous spread"
            disabled={!prev}
            onClick={() => navigate(prev)}
          >
            <ChevronLeft />
          </IconButton>
          <div
            class="viewport"
            onClick={(e) => {
              if (e.currentTarget === e.target) select(undefined)
            }}
          >
            <div class="book-wrap" style={{ '--aspect': ratio, '--zoom': scale / 100 }}>
              <div class={'book' + (separate ? ' separate' : '')} style={{ aspectRatio: String(ratio) }}>
                {visible.map((n, index) => {
                  const page = sheets[index]
                  return (
                    <div
                      class={
                        'paper ' +
                        (visible.length === 1 || separate ? 'single' : n % 2 ? 'right' : 'left')
                      }
                      style={{ flexGrow: page.width, height: (100 * page.height) / height + '%' }}
                      key={n}
                      aria-label={'Page ' + n}
                      onClick={(e) => {
                        if (e.target === e.currentTarget) {
                          select(undefined)
                          go(n)
                        }
                      }}
                    >
                      {page.slots.map((s, i) => {
                        const pos = { page: n, index: i }
                        const activeSlot = selected && same(selected, pos)
                        return (
                          <button
                            key={i}
                            disabled={preview}
                            aria-label={
                              'Page ' +
                              n +
                              ', slot ' +
                              (i + 1) +
                              ', ' +
                              (s.frame ? 'placed' : 'empty') +
                              ', ' +
                              sizeOf(s) +
                              ' inches'
                            }
                            class={
                              'slot' +
                              (activeSlot ? ' selected' : '') +
                              (dragOver && same(dragOver, pos) ? ' drop' : '') +
                              (s.frame ? ' filled' : '')
                            }
                            style={bounds(page, s)}
                            draggable={!preview && !!s.frame}
                            onClick={() => chooseSlot(pos)}
                            onDragStart={(e) => startDrag(e, pos)}
                            onDragOver={(e) => {
                              if (dragging.current) {
                                e.preventDefault()
                                if (!dragOver || !same(dragOver, pos)) setOver(pos)
                              }
                            }}
                            onDragLeave={(e) => {
                              if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(undefined)
                            }}
                            onDrop={(e) => {
                              e.preventDefault()
                              if (dragging.current) assign(pos, dragging.current)
                              endDrag()
                            }}
                          >
                            {s.frame ? (
                              <Picture id={s.frame.id} crop={s.frame} />
                            ) : (
                              !preview && (
                                <>
                                  <ImagePlus />
                                  <span>{sizeOf(s)}″</span>
                                </>
                              )
                            )}
                            {sizes && s.frame && !preview && <span class="inch">{sizeOf(s)}″</span>}
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
              <div class="page-labels">
                {visible.map((n, index) => (
                  <div key={n} style={{ flexGrow: sheets[index].width }}>
                    {preview ? (
                      <span>Page {n}</span>
                    ) : (
                      <>
                        <button aria-label={'Page ' + n + ' layout'} onClick={() => showLayout(n)}>
                          Page {n}
                          <Ellipsis />
                        </button>
                        <IconButton label={'Rotate page ' + n} onClick={() => rotatePage(n)}>
                          {album.pages[n - 1].turned ? <RotateCcw /> : <RotateCw />}
                        </IconButton>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <IconButton
            class="turn next"
            label="Next spread"
            disabled={next > count}
            onClick={() => navigate(next)}
          >
            <ChevronRight />
          </IconButton>
        </div>
        {!preview && (
          <Filmstrip
            {...film}
            overview={() => showOverview(true)}
            append={() => {
              const next = { ...album, pages: [...album.pages, changeLayout(album, album.layout)] }
              apply(next)
              go(count + 1, next)
            }}
          />
        )}
      </section>
      {dropping && (
        <div class="drop-target">
          <ImagePlus />
          Drop photos to import
        </div>
      )}
      {overview && (
        <Modal title={'All pages · ' + count} close={() => showOverview(false)} wide>
          <Filmstrip {...film} />
        </Modal>
      )}
      {layout != null && (
        <LayoutDialog
          album={album}
          initial={layout}
          numbers={visible}
          edit={apply}
          close={() => showLayout(undefined)}
        />
      )}
      {editing && (
        <PrintDialog album={album} position={editing} edit={apply} close={() => setEditing(undefined)} />
      )}
    </main>
  )
}
