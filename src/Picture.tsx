import { createContext } from 'preact'
import { useContext, useEffect, useMemo, useState } from 'preact/hooks'
import type { Frame, Photo, Project } from './model'
import { loadImage } from './storage'
import { ImageOff } from 'lucide-preact'

const Photos = createContext<{ project: string; photos: Map<string, Photo> }>(null!)
export function PhotoProvider({
  album,
  children,
}: {
  album: Project
  children: preact.ComponentChildren
}) {
  const value = useMemo(
    () => ({ project: album.id, photos: new Map(album.photos.map((p) => [p.id, p])) }),
    [album.id, album.photos],
  )
  return <Photos.Provider value={value}>{children}</Photos.Provider>
}

function BlobImage({
  project,
  id,
  small,
  style,
}: {
  project: string
  id: string
  small: boolean
  style: preact.JSX.CSSProperties
}) {
  const [url, set] = useState<string>()
  useEffect(() => {
    let disposed = false,
      src: string
    loadImage(project, id, small)
      .then((result) => {
        src = result
        if (disposed) URL.revokeObjectURL(src)
        else set(src)
      })
      .catch(() => set(''))
    return () => {
      disposed = true
      if (src) URL.revokeObjectURL(src)
    }
  }, [project, id, small])
  if (url === '') return <ImageOff aria-label="Preview missing" />
  return url ? <img draggable={false} alt="" style={style} src={url} /> : null
}

export function Picture({ id, small = false, crop }: { id: string; small?: boolean; crop?: Frame }) {
  const { project, photos } = useContext(Photos)
  const photo = photos.get(id)
  const pos = crop ? crop.panX + '% ' + crop.panY + '%' : 'center'
  const style = {
    objectPosition: pos,
    transformOrigin: pos,
    transform: crop && crop.zoom !== 1 ? 'scale(' + crop.zoom + ')' : undefined,
  }
  const image =
    photo?.sample != null ? (
      <img
        draggable={false}
        alt=""
        style={style}
        src={small ? '/demo/thumb/' + photo.sample + '.jpg' : '/demo/' + photo.sample + '.webp'}
      />
    ) : (
      <BlobImage key={id} project={project} id={id} small={small} style={style} />
    )
  if (!crop) return image
  const { rotation = 0, flipX, flipY } = crop
  // Fit before rotating so an odd quarter-turn still covers the full print.
  return (
    <span class="photo-frame">
      <span
        class="photo-orientation"
        style={{
          width: rotation % 180 ? '100cqh' : '100%',
          height: rotation % 180 ? '100cqw' : '100%',
          transform:
            'scale(' + (flipX ? -1 : 1) + ',' + (flipY ? -1 : 1) + ') rotate(' + rotation + 'deg)',
        }}
      >
        {image}
      </span>
    </span>
  )
}
