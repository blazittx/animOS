# animOS

Web simulator for a circular animation display. Run `npm ci` and `npm run dev`
from the repository root with a current Node.js LTS release.

- `/` — studio, library, playback controls and display settings.
- `/display` — circular output on black using the same player. Press Escape
  or tap the display and use the close button to return.
- Space toggles playback, Left/Right change clips, F toggles fullscreen.

Built-in settings and favorites stay in this browser. Imported videos and GIFs
fill the circle by default and are available until reload. Videos are muted.
For GIFs, use **Inspector → GIF size** to zoom, **Fit inside** to show the entire
frame, or **Fill** to restore the default crop. Each GIF keeps its own size.
GIFs use the studio's loop setting and support seeking and speed changes.
No upload service or hardware connection is required. FPS measures browser render callbacks;
brightness simulates dimming rather than controlling a physical backlight.

## Development

`packages/engine` contains the framework-independent Canvas 2D player. To add an
effect, register a draw function in `packages/engine/src/effects.ts`. Coordinates
are centered on a 480-unit square, and phase runs from 0 to 2π per loop.
`apps/simulator` contains the React studio and display route.

`npm run build` type-checks the workspaces and produces `apps/simulator/dist`.
Use `npm run preview` to test the bundle locally. A static server must fall
back to `index.html` for `/display`.
