import { sample } from './sample'
import type { Project, Photo } from './model'

let db: IDBDatabase
const projects = 'projects',
  images = 'images'

function complete(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? Error('Storage transaction cancelled'))
    // All writes are queued now. Start committing before a fast reload can
    // discard the event loop that would otherwise auto-commit the transaction.
    if (tx.mode === 'readwrite') tx.commit()
  })
}

export async function openLibrary(): Promise<Project[]> {
  db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('folio', 1)
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(projects, { keyPath: 'id' })
      req.result.createObjectStore(images)
      store.add(sample())
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  const tx = db.transaction(projects)
  const req = tx.objectStore(projects).getAll()
  await complete(tx)
  return req.result
}

export interface ImportItem {
  photo: Photo
  thumb: Blob
  preview: Blob
}
export function save(project: Project, added: ImportItem[] = [], removed?: string) {
  const tx = db.transaction([projects, images], 'readwrite')
  tx.objectStore(projects).put(project)
  const store = tx.objectStore(images)
  for (const item of added) {
    store.put(item.thumb, [project.id, item.photo.id, 'thumb'])
    store.put(item.preview, [project.id, item.photo.id, 'preview'])
  }
  if (removed) store.delete(IDBKeyRange.bound([project.id, removed], [project.id, removed, []]))
  return complete(tx)
}

export function removeProject(id: string) {
  const tx = db.transaction([projects, images], 'readwrite')
  tx.objectStore(projects).delete(id)
  tx.objectStore(images).delete(IDBKeyRange.bound([id], [id, []]))
  return complete(tx)
}

export async function loadImage(project: string, id: string, small: boolean) {
  const tx = db.transaction(images)
  const req = tx.objectStore(images).get([project, id, small ? 'thumb' : 'preview'])
  await complete(tx)
  if (!req.result) throw Error('Preview missing')
  return URL.createObjectURL(req.result)
}
