# Folio

Folio helps you decide which photos to print, how big to print them, and where to put them. It runs locally in a browser. See the [project brief](docs/briefs/album-planner.md) for assumptions and acceptance checks.

![Folio showing pages 4 and 5 of Italian Summer, with a photo library on the left and page thumbnails below the open album.](docs/italian-summer.jpg)

## Start

Use Node.js 24 and a recent browser. After checkout, run `npm ci` once. Run `npm run dev` and open [Folio on this computer](http://127.0.0.1:5173/). For the smaller production build run `npm run build` and then `npm run preview` instead. Both use the same local address. Stop the server with Ctrl+C.

Use the same address and browser profile each time. Projects, placements and compressed previews live in IndexedDB. Your last open page is stored locally. Use one editing tab at a time. Clearing site data, private browsing or browser storage eviction can remove your work. Keep original files elsewhere and save a CSV of important layouts. The CSV is a print checklist, with no restore function.

## Plan an album

1. Explore **Italian Summer**, the editable sample with [credited photos](docs/sample-photos.md). Choose **Projects → New project** to start your own. Click the project title to rename it or change settings. Delete a project from **Projects**.
2. Measure the usable rectangle on one side of a leaf. Exclude the binding and any edge you want to keep clear. Set the width, height, number of usable sides and default layout. Enter dimensions in inches or centimetres. Print sizes are in inches.
3. Click **Import** or drop multiple photos on the editor. JPEG, PNG and WebP work in Chromium. Other formats depend on browser support. The editor reports files it can't decode. You can keep working as photos arrive.
4. Heart the photos you must include. For a larger view, hover over a thumbnail or tap it, then choose the expand icon. Use the left and right arrow keys to review your collection and **F** to toggle a favourite. A blue tick means the photo is already placed.
5. Drag a photo onto a slot or select one and tap the other. Drop a new photo over a placed one to replace it. Select two placed photos to swap. Select a placed photo, turn a page, then choose a new slot to move it. **Auto-fill** fills empty slots on the visible spread with unused favourites first, followed by unused candidates in import order.
6. Choose the **Page …** control below either page to change its layout. Extra photos return to the library. Select a print and **Edit print** to change its size, orientation, position or crop. Drag it within the small page diagram for precise placement. **Show sizes** overlays the dimensions. Backspace or Delete removes a selected placement. Ctrl/Cmd+Z undoes an edit and Shift+Ctrl/Cmd+Z redoes it.
7. Drag a page thumbnail in the bottom strip or **All pages**. The blue line shows where the page will go. The whole layout moves with it and the pages in between shift along. To move a page by number, open **All pages**, enter the current and destination page numbers and choose **Move**.
8. Click a thumbnail to jump to a page, use the arrow keys to turn pages and choose **Preview** to check a spread. **Print list** groups totals by size and flags missed favourites. Print the checklist or download the CSV. Each placement is one copy. Match the crop on the original at the print lab.

For a single 10 × 12 inch photo, choose **Page … → Custom grid** on a page with enough usable space. Set one column, one row, a width of 10 and a height of 12. Place and crop the photo, then drag the page to try it beside different photos.

## Rotate pages and photos

- **Whole page** — Click the curved arrow beside a page number, or open **Page …** and choose **Portrait** or **Landscape**. A four-print page switches between four upright 4 × 6 slots and four horizontal 6 × 4 slots. Photos stay upright and the facing page keeps its own orientation.
- **One photo** — Select a placed photo and click the curved arrow in the toolbar to turn it 90° clockwise. **Edit print** also lets you turn it anticlockwise or flip it horizontally or vertically. The change affects only that copy. To change the paper shape, swap the width and height under **Print size**.
- **Before printing** — Check each crop after turning a page. The CSV gives measurements from the top left of the page as shown. Match the photo rotation first, then the flips and crop. Keep your original files for the lab.

## WHSmith preset

[Whitcoulls](https://www.whitcoulls.co.nz/whsmith-photo-album-self-adhesive-25-white-leaves-200-photos-black-5940292) lists 25 leaves and up to 200 prints measuring 6 × 4 inches. Folio counts both sides, with page 1 on its own and the first facing spread on pages 2 and 3. The initial **10 × 13 inch usable area is an estimate**. Measure your album before ordering.

| Layout | Minimum width × height with no gaps |
| --- | --- |
| Four 6 × 4 portraits | 8 × 12 in |
| Two 6 × 9 landscapes | 9 × 12 in |
| One 6 × 9 landscape above two 6 × 4 portraits | 9 × 12 in |
| One 8 × 12 portrait | 8 × 12 in |

Folio centres each layout and allows up to ¼ inch between prints. It reduces gaps to fit and disables layouts that would require smaller prints. Use **Custom grid** for other sizes or slots. For a single board set Pages to 1.

## Development

- `npm test` checks geometry, placement, ranking and print counts.
- `npm run build` type-checks and produces a static app in `dist/`.
- `npm run format:check` checks source formatting.
- `npx playwright install chromium` installs the test browser when needed. `npm run test:e2e` drives a temporary server on port 4173 in fresh browser profiles, including a batch of 200 copies of a sample WebP.

The main thread handles layout and selection. A worker decodes one original at a time and creates a 240 px thumbnail and a preview up to 1,500 px on the longest side. File names, layout data and previews stay in this browser. The app does not upload your photos. Undo history lasts for up to 50 edits in the current project session. Removing a library photo clears that history.
