// node tests/check.js
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const { Chess } = require('../vendor/chess.js'), Engine = require('../chess.js');
const RepCounter = vm.runInNewContext(fs.readFileSync(path.join(root, 'watch.js'), 'utf8').split('\n{\n')[0] + ';RepCounter');

const run = reps => { // [seconds, top, count]
  const c = new RepCounter(); let t = 0;
  for (const [secs, top, times = 1] of reps) for (let n = 0; n < times; n++) {
    const end = t + secs * 1000;
    for (const s = t; t < end; t += 16) c.push(top * (1 - Math.cos((t - s) / (end - s) * 2 * Math.PI)) / 2, t);
    c.push(0, t); t += 200; c.push(0, t);
  }
  return c;
};
assert.equal(run([[1.5, 1, 15]]).text, '15');
assert.equal(run([[1.5, 1, 15]]).unsure, false);
assert.equal(run([[1.5, 1, 3], [1.5, .56]]).text, '3–4');
assert.equal(run([[1.5, 1, 3], [9, 1]]).text, '3–4');
assert.equal(run([[1.5, 1, 3], [9, 1]]).unsure, true);
assert.equal(run([[1, .25, 5]]).text, '0');

const at = fen => Engine.best(new Chess(fen));
assert.equal(at('6k1/5ppp/8/8/8/8/8/K2r4 b - - 0 1').move !== null, true);
assert.match(at('r5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1').move, /^Ra1#$/, 'takes the back-rank mate');
assert.equal(at('3qk3/8/8/3Q4/8/8/8/4K3 b - - 0 1').move, 'Qxd5', 'takes a free queen');
let slowest = 0, games = 0, plies = 0;
for (; games < 6; games++) {
  const g = new Chess(); let seed = games + 1;
  for (let i = 0; i < 60 && !g.isGameOver(); i++) {
    const m = g.moves();
    if (g.turn() === 'w') { seed = seed * 48271 % 2147483647; g.move(m[seed % m.length]); }
    else { const t = performance.now(), before = g.fen(), b = Engine.best(g); slowest = Math.max(slowest, performance.now() - t); assert.equal(g.fen(), before); g.move(b.move); }
    plies++;
  }
}
console.log(`all good: ${games} games, ${plies} moves, slowest reply ${Math.round(slowest)} ms`);
