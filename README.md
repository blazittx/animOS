# animOS

Mobile animation player for a circular display, packaged with Capacitor for
Android and iOS and as an installable web app. Use Node.js 24+ and run
`npm ci` and `npm run dev` from the repository root.

- Home contains **animOS**, **Import**, the player, **Quick switch** for immediate
  playback, and separate **Library** and **Settings** buttons. All are grid panels.
- Pick an animation in **Library** to open its design editor. Changes save
  automatically for that clip. **Done** returns Home with the design playing.
  **Settings** controls brightness and resolution across all designs.
- Tap **Import** to add and edit a GIF or muted video. The app keeps files in IndexedDB
  and saves favorites, adjustments and the last selection locally. Clearing app
  data removes these copies. No media is uploaded or sent to hardware.
- In **Design settings**, use **GIF size** to zoom,
  **Fit inside** to see every corner, or **Fill** to cover the circle.
- Tap expand in **Settings → Display settings** for circular output on black (`/display`). Tap the circle
  to exit. Keyboard: Space plays/pauses, arrows change clips, F toggles output.

## Layout

The Finance page template lives in `apps/mobile/src/grid`. The 8-column phone
board and 34-column desktop board save their layouts separately for each page.

- Mobile: taps and swipes operate controls and scroll without moving, swapping or resizing panels.
- Desktop: drag a heading (the clip name for the player) to move, or an edge or corner to resize.
  With a mouse, hold Ctrl while dragging and right-click for the menu. Drop over a compatible panel to swap positions.
- Pin preserves a panel's position during auto-sort. Lock prevents dragging,
  resizing and swapping.
- Tap **animOS** to open the menu for board settings, adding/restoring panels, notes, auto-sort,
  undo/redo, export/import and reset. Ctrl+Z/Y also undo/redo. F2 outlines the board.
  Exports contain layout data only, not media.

## Development

`packages/engine` contains the framework-independent Canvas 2D player. To add an
effect, register a draw function in `packages/engine/src/effects.ts`. Coordinates
are centered on a 480-unit square, and phase runs from 0 to 2π per loop.

- `npm test` runs the grid tests.
- `npm run build` produces `apps/mobile/dist`. Use `npm run preview` locally.
  Serve over HTTPS with an `index.html` fallback for `/library`, `/library/:id`,
  `/settings` and `/display` to support deep links and offline installation.
- `npm run android` builds the embedded web bundle and syncs it to
  `apps/mobile/android`. Open that folder in Android Studio to run or sign it.
- On macOS, run `npm run ios` to sync Swift packages and the embedded bundle,
  then open `apps/mobile/ios/App/App.xcodeproj` in Xcode and select a signing team.
