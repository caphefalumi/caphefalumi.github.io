# caphefalumi.github.io

My portfolio. Next.js (static export), React, Tailwind CSS and three.js.

```bash
bun install
bun dev        # http://localhost:3000
bun test
bun run build  # static files in out/
```

Every push to `main` is linted, tested, built and deployed by GitHub Actions.

## Where things are

- `lib/content.ts`: jobs, smaller projects, tools and my email address
- `app/page.tsx`: the larger projects, in order
- `app/globals.css`: colours, type and layout
- `components/board/`: the chessboard in the opening
  - `scene.ts` draws it, `table.ts` runs the game, `hero.tsx` is the page around it, `flat-board.tsx` is the board for keyboards, screen readers and devices without 3D
- `lib/chess/engine.ts`: my 2024 Ruby engine in TypeScript. It uses the insides of chess.js to be quick, so that version is pinned, and `tests/engine.test.ts` holds it to the answers of a plain copy
- `app/icon.svg`: the knight in the browser tab. `favicon.ico` and `apple-icon.png` are the same drawing

## The pictures of the board

Visitors see a still first, then the live board fades in on top of it. The stills are drawn by the same code. After a change to `scene.ts`, draw them again (this needs Chrome and a graphics chip):

```bash
bun run stills
```

`scripts/model.mjs` makes `public/board/chess.glb` from the original chess set. It says at the top what it needs.

## Where the data comes from

- `lib/squats.json`: one squat set from the [MM-Fit](https://mmfit.github.io/) recordings (Strömbäck, Huang, Radu), with the counts IMU-RepNet showed. Made from `model/stream_vectors.json` in [imu-repnet](https://github.com/caphefalumi/imu-repnet).
- `components/pace-chart.tsx`: `docs/watch/rep-counting.md` in [huawei-fitwear](https://github.com/caphefalumi/huawei-fitwear).
- `lib/canvas-cli.json`: what canvaslms-cli 1.13.0 printed for a made-up student.

## Credits

The chess set is by Riley Queen, from [Poly Haven](https://polyhaven.com/a/chess_set) (CC0). Chess rules by [chess.js](https://github.com/jhlywa/chess.js) (BSD-2). The design follows [Taste Skill](https://github.com/leonxlnx/taste-skill) (MIT). Typefaces: Figtree and Geist Mono (OFL).
