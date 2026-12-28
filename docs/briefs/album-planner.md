# Plan a physical photo album

Draft for review, 29 December 2026. This repository starts locally with no remote or issue tracker.

## Goal

Pick a set of prints from a much larger collection. Try them at their physical proportions on facing pages. See which favourites would be missing, how each image would crop and exactly which originals to order in each size.

## Why

Buying prints commits you to a number of copies and sizes. A layout change should be as cheap as swapping two pictures. Private photos should stay on the device, and browsing the collection shouldn't involve opening full-resolution files every time.

## Decisions and assumptions

- Use a local browser app with small previews, separate thumbnails and asynchronous storage. Keep the originals in the user's existing folders. Keep all app assets local. A sample travel album opens on first use and can be deleted.
- The [WHSmith album](https://www.whitcoulls.co.nz/whsmith-photo-album-self-adhesive-25-white-leaves-200-photos-black-5940292) has 25 leaves. Start with 50 sides, first on the right. Treat 10 × 13 inches of usable area as an **estimate**. Measure the flat adhesive area excluding the binding before ordering. Allow measurements in cm or inches. A one-page project works as a board.
- Plan in inches. Centre fixed-size prints within the usable rectangle. Fit a gutter up to ¼ inch when available. Reject layouts that cannot fit at actual print size. Use an optional custom grid for other print formats. A layout change may return extra photos to the library. Undo restores the previous arrangement.
- A heart means must include. Unmarked photos are candidates. Prioritise unplaced favourites when filling empty slots. Each placement is one print, even if a photo is used twice.
- The editor and print list are planning aids. Keep original files for the lab and match any crop there. Browser profile and origin determine storage. Clearing site data removes projects.

## Slices, in order

1. **Geometry** (no blockers). Standard risk, local arithmetic in `src/model.ts` and `tests/model.test.ts`. Run `npm test`. Check four 6 × 4, two 6 × 9, a 6 × 9 plus two 6 × 4, and one 8 × 12. Check exact fits, undersized pages, custom grids, binding order, print counts, swaps and changes of layout.
2. **Projects and library** (depends on 1). Standard risk, local preview data in `src/storage.ts`, `src/App.tsx` and project dialogs. Create, edit, reopen, switch and confirm deletion. Import many files, isolate unreadable files, persist ranks, filter by use and favourite. Verify through the browser journey below.
3. **Compose and order** (depends on 2). Standard risk, reversible UI state in `src/`, demo assets in `public/`, browser tests in `tests/`. Drop or tap to place, remove and swap, change layouts and print sizes, frame images, undo and redo, navigate spreads, preview and export a list. Check print sizes, filenames, duplicates and missing favourites against visible placements.

## How we'll know it worked

The builder runs these checks on the local checkout after implementation. Keep results in the delivery report. Browser checks use a fresh profile.

1. Run `npm test` and `npm run build`. All examples must fit without clipping, overlap or stretching, and impossible layouts must be unavailable.
2. Run `npm run test:e2e`. Create an album, change its settings, import files, rank, arrange, undo, reload and export. Check the planned prints against the selected originals. Check a narrow viewport and open the sample again after deleting the new project.
3. Exercise a 200-photo import in Chromium. Confirm the editor can still respond during import, the photo count reaches 200, and a saved album reopens with images. Record local observations without promising a particular speed on other machines.

## Out of scope

Cloud accounts, original-file backup, ordering prints, retouching, and generating press-ready book files. Confirm the actual adhesive area on the user's own album before relying on the estimated preset.
