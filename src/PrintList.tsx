import { Download, Heart, Printer } from 'lucide-preact'
import { manifest, panAxes, type Project } from './model'
import { Picture } from './Picture'
import { Modal } from './ui'

export function PrintList({ album, close }: { album: Project; close: () => void }) {
  const prints = manifest(album)
  const placed = new Set(prints.map((p) => p.id))
  const missed = album.photos.filter((p) => p.favourite && !placed.has(p.id))
  const totals = new Map<string, number>()
  for (const p of prints) totals.set(p.size, (totals.get(p.size) ?? 0) + 1)
  function download() {
    const rows = [
      [
        'Page',
        'Slot',
        'Original filename',
        'Width (in)',
        'Height (in)',
        'Left (in)',
        'Top (in)',
        'Zoom',
        'Horizontal (%)',
        'Vertical (%)',
        'Favourite',
        'Page clockwise (degrees)',
        'Photo clockwise (degrees)',
        'Flip horizontally',
        'Flip vertically',
      ],
      ...prints.map(({ page, index, name, slot: s, favourite }) => [
        page,
        index + 1,
        /^\s*[=+@-]/.test(name) ? "'" + name : name,
        s.w,
        s.h,
        s.x,
        s.y,
        s.frame!.zoom,
        ...panAxes(s.frame!).map(([key, reverse]) => (reverse ? 100 - s.frame![key] : s.frame![key])),
        favourite ? 'Yes' : 'No',
        album.pages[page - 1].turned ? 90 : 0,
        s.frame!.rotation ?? 0,
        s.frame!.flipX ? 'Yes' : 'No',
        s.frame!.flipY ? 'Yes' : 'No',
      ]),
    ]
    const csv = rows
      .map((row) => row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(','))
      .join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }))
    link.download = album.name + ' - prints.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <Modal title="Print list" close={close} wide>
      <div class="print-summary">
        <b>
          {album.name} · {prints.length} {prints.length === 1 ? 'print' : 'prints'}
        </b>
        <p class="hint">
          One copy per placement. Use the original files and match the crops at the lab. Check your
          usable page dimensions before ordering.
        </p>
        <div class="row">
          {Array.from(totals, ([size, count]) => (
            <span class="tag">
              {size}″ <b>{count}</b>
            </span>
          ))}
        </div>
        {missed.length > 0 && (
          <p class="warning">
            <Heart /> {missed.length} unplaced {missed.length === 1 ? 'favourite' : 'favourites'} —{' '}
            {missed.map((p) => p.name).join(', ')}
          </p>
        )}
      </div>
      {prints.length ? (
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Page</th>
                <th>Photo</th>
                <th>Print size</th>
                <th>Orientation</th>
              </tr>
            </thead>
            <tbody>
              {prints.map((p) => (
                <tr>
                  <td>
                    {p.page}
                    {album.pages[p.page - 1].turned ? ' ↻ 90°' : ''}
                  </td>
                  <td>
                    <div class="row">
                      <span class="list-image" style={{ aspectRatio: String(p.slot.w / p.slot.h) }}>
                        <Picture id={p.id} small crop={p.slot.frame} />
                      </span>
                      {p.name}
                      {p.favourite && <Heart class="red" />}
                    </div>
                  </td>
                  <td>{p.size}″</td>
                  <td>
                    {p.slot.w > p.slot.h ? 'Landscape' : p.slot.w === p.slot.h ? 'Square' : 'Portrait'}
                    {p.slot.frame?.rotation ? <div>Rotate {p.slot.frame.rotation}° CW</div> : null}
                    {p.slot.frame?.flipX && <div>Flip horizontally</div>}
                    {p.slot.frame?.flipY && <div>Flip vertically</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div class="empty">
          <Printer />
          <b>No prints yet</b>
          <span>Place a photo on a page to add it to the list.</span>
        </div>
      )}
      <footer>
        <button class="secondary" disabled={!prints.length} onClick={() => window.print()}>
          <Printer />
          Print
        </button>
        <button class="primary" disabled={!prints.length} onClick={download}>
          <Download />
          Download CSV
        </button>
      </footer>
    </Modal>
  )
}
