/* Makes public/board/chess.glb from Poly Haven's "Chess Set" by Riley Queen (CC0).
   One mesh for each kind of piece, a lighter copy of each for flights, shadows and reflections, web-sized
   textures, and meshopt compression.

   The tools are only needed for this, so package.json leaves them out:
     bun add --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp
     node scripts/model.mjs <folder with chess_set.gltf> public/board/chess.glb */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compactPrimitive, dedup, meshopt, prune, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { statSync } from "node:fs";

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const [from, to, slack = "0.01", shade = "0.25"] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(`${from}/chess_set.gltf`), root = doc.getRoot(), scene = root.listScenes()[0];

const NAMES = {
  board: "board",
  piece_pawn_white_04: "wp", piece_rook_white_01: "wr", piece_knight_white_01: "wn", piece_bishop_white_01: "wb", piece_queen_white: "wq", piece_king_white: "wk",
  piece_pawn_black_04: "bp", piece_rook_black_01: "br", piece_knight_black_01: "bn", piece_bishop_black_01: "bb", piece_queen_black: "bq", piece_king_black: "bk",
};
for (const node of root.listNodes()) {
  const name = NAMES[node.getName()];
  if (!name) { node.dispose(); continue; }
  node.setName(name).setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]);
  for (const p of node.getMesh().listPrimitives()) if (p.getAttribute("TEXCOORD_1")) p.setAttribute("TEXCOORD_1", null);
}
await doc.transform(prune(), dedup(), weld());

const triangles = (mesh) => mesh.listPrimitives().reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
for (const node of root.listNodes()) {
  if (node.getName() === "board") continue;
  const light = doc.createMesh(`${node.getName()}-light`);
  for (const p of node.getMesh().listPrimitives()) {
    const copy = p.clone();
    for (const key of p.listSemantics()) copy.setAttribute(key, p.getAttribute(key).clone());
    // As few triangles as the outline allows (`slack`, as a part of the piece's size), with the normals
    // weighed in (`shade`), so the polish keeps its shape too.
    const [index] = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(p.getIndices().getArray()), p.getAttribute("POSITION").getArray(), 3,
      p.getAttribute("NORMAL").getArray(), 3, Array(3).fill(Number(shade)), null, 0, Number(slack),
    );
    copy.setIndices(p.getIndices().clone().setArray(index));
    compactPrimitive(copy);
    light.addPrimitive(copy);
  }
  scene.addChild(doc.createNode(`${node.getName()}-light`).setMesh(light));
  console.log(node.getName(), triangles(node.getMesh()), "->", triangles(light), "triangles");
}

// Colour carries the marble, so it keeps its size. Relief and gloss are fine at half.
const web = (slots, size, quality) => textureCompress({ encoder: sharp, targetFormat: "webp", slots, resize: [size, size], quality });
await doc.transform(
  prune(),
  web(/baseColor/, 1024, 80), web(/normal/, 512, 86), web(/(occlusion|metallicRoughness)/, 512, 78),
  meshopt({ encoder: MeshoptEncoder, level: "medium" }),
);
await io.write(to, doc);
console.log(to, Math.round(statSync(to).size / 1024), "KB");
