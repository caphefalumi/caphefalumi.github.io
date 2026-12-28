// bun run stills: draws the pictures of the board again, after a change to the scene. Needs Chrome.
import sharp from "sharp";
import { VIEWS, type Light, type View } from "../../components/board/scene";
import { OPENING } from "../../components/board/table";
import { printer } from "./print";

const DUSK: Partial<Light> = {
  sun: "#ffa25a", sunPower: 8.5, sunFrom: [-18, 6.6, 6.5], pane: "#ffb77c",
  sky: "#566376", ambient: 0.4, table: "#a5a4a5", wall: "#4d5664", exposure: 1.05,
};
// White has opened with e4 and the visitor sits behind the black pieces.
const REPLY = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR";
const across: View = { eye: [4.6, 4.3, -8.8], look: [0.45, 0.3, 0.3], fov: 27, shift: [0.2, 0.17], aperture: 0.4 };
const acrossTall: View = { eye: [3.6, 5.6, -9.2], look: [0.45, 0.2, 0.2], fov: 42, shift: [0, 0.17], aperture: 0.3 };

const p = await printer();
const save = async (png: Buffer, name: string, quality: number) => {
  const file = `public/board/${name}.webp`;
  const { size } = await sharp(png).webp({ quality, effort: 6, smartSubsample: true }).toFile(file);
  console.log(file, Math.round(size / 1024), "KB");
};
try {
  await save(await p.print({ width: 1440, height: 900, view: VIEWS.wide, fen: OPENING }), "day-wide", 82);
  await save(await p.print({ width: 2560, height: 1600, view: VIEWS.wide, fen: OPENING }), "day-wide-2x", 76);
  await save(await p.print({ width: 1180, height: 1698, view: VIEWS.mid, fen: OPENING }), "day-mid", 78);
  await save(await p.print({ width: 1080, height: 2160, view: VIEWS.tall, fen: OPENING }), "day-tall", 78);
  await save(await p.print({ width: 2400, height: 1440, view: across, fen: REPLY, light: DUSK, samples: 160 }), "dusk-wide", 74);
  await save(await p.print({ width: 1080, height: 2000, view: acrossTall, fen: REPLY, light: DUSK, samples: 160 }), "dusk-tall", 74);
  const card = await p.print({ width: 1200, height: 630, view: { ...VIEWS.wide, shift: [0.2, 0.12], frame: undefined }, fen: OPENING, samples: 48 });
  await sharp(card).jpeg({ quality: 86 }).toFile("public/og.jpg");
} finally { await p.close(); }
