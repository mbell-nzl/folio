import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import {
  BookOpen,
  Check,
  ChevronDown,
  Eye,
  FolderOpen,
  LoaderCircle,
  Plus,
  Printer,
  Redo2,
  Undo2,
  X,
} from 'lucide-preact'
import { type Project } from './model'
import { save, removeProject, type ImportItem } from './storage'
import { importFiles } from './import'
import { PhotoProvider } from './Picture'
import { Settings, ProjectList } from './Settings'
import { Editor } from './Editor'
import { PrintList } from './PrintList'
import { IconButton, Modal } from './ui'

type Panel = 'projects' | 'settings' | 'new' | 'prints'
type Progress = { total: number; done: number }

export function App({ initial }: { initial: Project[] }) {
  const [projects, setProjects] = useState(initial)
  const [active, setActive] = useState<string | undefined>(
    initial.find((p) => p.id === localStorage.getItem('active'))?.id ?? initial[0]?.id,
  )
  const current = projects.find((p) => p.id === active)
  const latest = useRef(current)
  const undo = useRef<Project[]>([]),
    redo = useRef<Project[]>([])
  const [panel, show] = useState<Panel>()
  const [preview, setPreview] = useState(false)
  const [saving, setSaving] = useState(0)
  const [failure, setFailure] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [progress, setProgress] = useState<Progress>()
  const [notice, setNotice] = useState('')
  const timer = useRef<number>()
  const input = useRef<HTMLInputElement>(null)
  const close = () => show(undefined)
  function notify(text: string) {
    window.clearTimeout(timer.current)
    setNotice(text)
    timer.current = window.setTimeout(() => setNotice(''), 4000)
  }

  function switchTo(p?: Project) {
    latest.current = p
    setActive(p?.id)
    undo.current = []
    redo.current = []
    setPreview(false)
    setNotice('')
    close()
    if (p) localStorage.setItem('active', p.id)
  }
  async function write(operation: Promise<void>) {
    setSaving((n) => n + 1)
    try {
      await operation
      return true
    } catch {
      setFailure(true)
      return false
    } finally {
      setSaving((n) => n - 1)
    }
  }
  function replace(next: Project, added?: ImportItem[], removed?: string) {
    latest.current = next
    setProjects((prev) => [next, ...prev.filter((p) => p.id !== next.id)])
    return write(save(next, added, removed))
  }
  function edit(next: Project) {
    if (latest.current === next) return
    if (latest.current) undo.current = [...undo.current.slice(-49), latest.current]
    redo.current = []
    void replace(next)
  }
  function goBack(forward = false) {
    const p = (forward ? redo : undo).current.pop()
    if (!p || !current) return
    ;(forward ? undo : redo).current.push(current)
    void replace(p)
  }
  function deletePhoto(id: string) {
    if (!current) return
    const photos = current.photos.filter((photo) => photo.id !== id)
    const pages = current.pages.map((page) => ({
      ...page,
      slots: page.slots.map((s) => (s.frame?.id === id ? { ...s, frame: undefined } : s)),
    }))
    undo.current = []
    redo.current = []
    void replace({ ...current, pages, photos }, [], id)
  }
  async function add(files: File[]) {
    if (!files.length || progress || !current) return
    setProgress({ done: 0, total: files.length })
    try {
      const missed = await importFiles(files, async (batch, done) => {
        if (batch.length) {
          const append = (p: Project) => ({ ...p, photos: [...p.photos, ...batch.map((i) => i.photo)] })
          undo.current = undo.current.map(append)
          redo.current = redo.current.map(append)
          if (!(await replace(append(latest.current!), batch))) throw Error('Import stopped')
        }
        setProgress({ done, total: files.length })
      })
      const count = files.length - missed.length
      notify(
        'Imported ' +
          count +
          (count === 1 ? ' photo' : ' photos') +
          (missed.length ? ' · Could not read ' + missed.length + ' (' + missed[0] + ')' : ''),
      )
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Import failed')
    } finally {
      setProgress(undefined)
    }
  }
  useEffect(() => {
    if (failure || (!saving && !progress)) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [failure, !!saving, !!progress])
  useLayoutEffect(() => {
    function keys(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]') || e.target instanceof HTMLInputElement) return
      if (e.key === 'Escape') setPreview(false)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !preview) {
        e.preventDefault()
        goBack(e.shiftKey)
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })

  const mark = (
    <button class="brand" onClick={() => show('projects')} aria-label="Folio home">
      <img src="/folio.svg" alt="" />
      Folio
    </button>
  )
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void add(Array.from(e.currentTarget.files ?? []))
          e.currentTarget.value = ''
        }}
      />
      {current ? (
        <PhotoProvider album={current}>
          <div class={'workspace' + (preview ? ' preview' : '')}>
            <header class="topbar">
              {mark}
              <span class="divider" />
              <button class="projects-link" aria-label="Projects" onClick={() => show('projects')}>
                <FolderOpen />
                <span>Projects</span>
              </button>
              <span class="slash">/</span>
              <button class="title" title="Project settings" onClick={() => show('settings')}>
                <b>{current.name}</b>
                <ChevronDown />
              </button>
              <span class="saved">
                {saving ? (
                  <>
                    <LoaderCircle class="spin" /> Saving…
                  </>
                ) : failure ? (
                  'Save failed'
                ) : (
                  <>
                    <Check /> Saved locally
                  </>
                )}
              </span>
              <div class="push" />
              {preview ? (
                <button class="secondary" onClick={() => setPreview(false)}>
                  <X /> Exit preview
                </button>
              ) : (
                <>
                  <div class="history">
                    <IconButton label="Undo" disabled={!undo.current.length} onClick={() => goBack()}>
                      <Undo2 />
                    </IconButton>
                    <IconButton
                      label="Redo"
                      disabled={!redo.current.length}
                      onClick={() => goBack(true)}
                    >
                      <Redo2 />
                    </IconButton>
                  </div>
                  <span class="divider" />
                  <button
                    class="secondary preview-btn"
                    aria-label="Preview"
                    onClick={() => setPreview(true)}
                  >
                    <Eye />
                    <span>Preview</span>
                  </button>
                </>
              )}
              <button class="primary print-btn" aria-label="Print list" onClick={() => show('prints')}>
                <Printer />
                <span>Print list</span>
              </button>
            </header>
            <Editor
              key={current.id}
              album={current}
              edit={edit}
              preview={preview}
              progress={progress}
              choose={() => input.current?.click()}
              add={add}
              remove={deletePhoto}
              notify={notify}
            />
          </div>
          {panel === 'prints' && <PrintList album={current} close={close} />}
        </PhotoProvider>
      ) : (
        <div class="empty home">
          {mark}
          <BookOpen />
          <h2>Plan your first album</h2>
          <button class="primary" onClick={() => show('new')}>
            <Plus />
            New project
          </button>
        </div>
      )}
      {panel === 'projects' && (
        <ProjectList
          current={current?.id}
          projects={projects}
          open={switchTo}
          create={() => show('new')}
          edit={() => show('settings')}
          busy={!!progress}
          deletingProject={deleting}
          close={close}
          remove={async (id) => {
            setDeleting(true)
            const remaining = projects.filter((p) => p.id !== id)
            const deleted = await write(removeProject(id))
            setDeleting(false)
            if (!deleted) return
            localStorage.removeItem('page:' + id)
            setProjects(remaining)
            if (id === active) switchTo(remaining[0])
            else close()
          }}
        />
      )}
      {(panel === 'new' || panel === 'settings') && (
        <Settings
          album={panel === 'new' ? undefined : current}
          close={close}
          submit={(p) => {
            if (panel === 'new') {
              switchTo(p)
              void replace(p)
            } else edit(p)
            close()
          }}
        />
      )}
      {notice && (
        <div role="status" class="toast">
          {notice}
        </div>
      )}
      {failure && (
        <Modal title="Couldn’t save this change">
          <p>
            The browser couldn’t write to local storage. Check free space and site permissions. Reloading
            restores the last successful save and discards unsaved changes.
          </p>
          <footer>
            <button class="secondary" onClick={() => location.reload()}>
              Reload saved version
            </button>
          </footer>
        </Modal>
      )}
    </>
  )
}
