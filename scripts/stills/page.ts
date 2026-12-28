// Runs in the browser. Draws one still with the same code the page uses.
import { BoardScene, DAY, type Light, type Marks, type View } from "../../components/board/scene";

export interface Shot { width: number; height: number; view: View; light?: Partial<Light>; fen: string; marks?: Marks; samples?: number; quality?: number }

const canvas = document.createElement("canvas");
document.body.append(canvas);
const drawn = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

async function shoot({ width, height, view, light, fen, marks, samples = 1, quality = 0.9 }: Shot) {
  const scene = await BoardScene.create(canvas, "/board/chess.glb", { ...DAY, ...light });
  scene.grain = 0;
  scene.resize(width, height, 1, 1e9);
  scene.setUp(fen);
  if (marks) scene.setMarks(marks);
  await scene.open(view);
  await drawn();
  if (samples === 1) return canvas.toDataURL("image/png");

  // A slower, truer print: many exposures with the sun and the lens moved a little each time.
  const inner = scene as unknown as { sun: { position: { set(...p: number[]): void } }; draw(parts: null): void; pose: { eye: { set(...p: number[]): void }; ap: number; sx: number; sy: number } };
  const gl = canvas.getContext("webgl2")!, px = new Uint8Array(width * height * 4), sum = new Float32Array(width * height * 3);
  const from = { ...DAY, ...light }.sunFrom, lens = view.aperture * 0.42;
  const linear = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
  for (let n = 0; n < samples; n++) {
    const a = n * 2.39996, r = Math.sqrt((n + 0.5) / samples), b = n * 1.61803 * 6.28318;
    inner.sun.position.set(from[0] + Math.cos(a) * r * 0.75, from[1] + Math.sin(b) * r * 0.75, from[2] + Math.sin(a) * r * 0.75);
    inner.pose.eye.set(view.eye[0] + Math.cos(b) * r * lens, view.eye[1] + Math.sin(b) * r * lens, view.eye[2]);
    inner.pose.sx = view.shift[0] + (((n * 0.754877) % 1) - 0.5) / width;
    inner.pose.sy = view.shift[1] + (((n * 0.56984) % 1) - 0.5) / height;
    inner.pose.ap = 0;
    inner.draw(null);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let i = 0, j = 0; i < px.length; i += 4) { sum[j++] += linear[px[i]]; sum[j++] += linear[px[i + 1]]; sum[j++] += linear[px[i + 2]]; }
  }
  const flat = document.createElement("canvas");
  flat.width = width; flat.height = height;
  const g = flat.getContext("2d")!, img = g.createImageData(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const s = ((height - 1 - y) * width + x) * 3, d = (y * width + x) * 4;
    for (let c = 0; c < 3; c++) img.data[d + c] = 255 * (sum[s + c] / samples) ** (1 / 2.2) + Math.random() - 0.25;
    img.data[d + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  void quality;
  return flat.toDataURL("image/png");
}
Object.assign(window, { shoot });
