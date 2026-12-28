// Decode one original at a time so large camera files never accumulate in memory.
async function resize(bitmap: ImageBitmap, edge: number, quality: number) {
  const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height))
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(bitmap.width * scale)),
    Math.max(1, Math.round(bitmap.height * scale)),
  )
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.convertToBlob({ type: 'image/jpeg', quality })
}

self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  let bitmap: ImageBitmap | undefined
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const preview = await resize(bitmap, 1500, 0.86)
    const thumb = await resize(bitmap, 240, 0.8)
    self.postMessage({ preview, thumb })
  } catch {
    self.postMessage(null)
  } finally {
    bitmap?.close()
  }
}
