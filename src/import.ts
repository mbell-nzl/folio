import type { ImportItem } from './storage'

export async function importFiles(
  files: File[],
  publish: (items: ImportItem[], done: number) => Promise<void>,
) {
  if (!window.OffscreenCanvas || !window.createImageBitmap)
    throw Error('Use a recent browser to import photos.')
  const worker = new Worker(new URL('./import.worker.ts', import.meta.url), { type: 'module' })
  const failed: string[] = []
  let batch: ImportItem[] = []
  let last = 0
  try {
    for (const [i, file] of files.entries()) {
      const result = await new Promise<Omit<ImportItem, 'photo'> | null>((resolve, reject) => {
        worker.onmessage = (event) => resolve(event.data)
        worker.onerror = () => reject(Error('Could not start the image worker.'))
        worker.postMessage(file)
      })
      if (!result) failed.push(file.name)
      else
        batch.push({ ...result, photo: { id: crypto.randomUUID(), name: file.name, favourite: false } })
      if (!i || performance.now() - last > 150 || i === files.length - 1) {
        await publish(batch, i + 1)
        batch = []
        last = performance.now()
      }
    }
  } finally {
    worker.terminate()
  }
  return failed
}
