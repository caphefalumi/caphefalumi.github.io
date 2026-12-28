/* Toan's 2024 Ruby engine (github.com/caphefalumi/Chess, chess_engine.rb and eval_table.rb)
   rebuilt in JavaScript: same piece values, same position tables, same depth, same alpha-beta.
   Different here: legal moves come from chess.js, the score is always seen from the engine's
   side, and a checkmate beats everything else. */
const Engine = (() => {
  const VALUE = { k: 20000, q: 900, r: 500, b: 350, n: 320, p: 100 };
  const TABLE = {
    p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
  };
  const DEPTH = 2, MATE = 1e6;
  const evaluate = (game, side) => {
    let score = 0;
    game.board().forEach((row, r) => row.forEach((p, f) => {
      if (!p) return;
      const i = r * 8 + f, s = VALUE[p.type] + TABLE[p.type][p.color === 'w' ? i : 63 - i];
      score += p.color === side ? s : -s;
    }));
    return score;
  };
  function best(game) {
    const side = game.turn();
    let looked = 0, pick = null;
    const search = (depth, max, alpha, beta) => {
      if (game.isCheckmate()) return max ? -MATE - depth : MATE + depth;
      if (game.isDraw()) return 0;
      if (depth === 0) return evaluate(game, side);
      let top = max ? -Infinity : Infinity;
      for (const move of game.moves()) {
        looked++;
        game.move(move);
        const score = search(depth - 1, !max, alpha, beta);
        game.undo();
        if (max ? score > top : score < top) { top = score; if (depth === DEPTH) pick = move; }
        if (max) alpha = Math.max(alpha, top); else beta = Math.min(beta, top);
        if (alpha >= beta) break;
      }
      return top;
    };
    const score = search(DEPTH, true, -Infinity, Infinity);
    return { move: pick, score, looked };
  }
  return { best, evaluate };
})();
if (typeof module !== 'undefined') module.exports = Engine;

if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const board = $('board'), game = new exports.Chess();
  const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const SHAPES = {
    p: '<path d="M10 34h20c0-6-5-8-6-14h2v-3h-3a6 6 0 1 0-6 0h-3v3h2c-1 6-6 8-6 14z"/>',
    r: '<path d="M9 34h22v-4l-3-3V16l3-3V6h-5v3h-4V6h-4v3h-4V6H9v7l3 3v11l-3 3z"/><path d="M12 16h16M12 27h16"/>',
    n: '<path d="M10 34h21c1-13-1-24-13-27l-2-3-2 4c-3 2-5 6-7 11l3 4c4-1 5-3 8-3 0 5-8 7-8 14z"/><circle cx="16.5" cy="13" r="1" />',
    b: '<path d="M9 34h22v-3c-4-1-6-2-6-4 5-6 3-13-4-18a2.6 2.6 0 1 0-2 0c-7 5-9 12-4 18 0 2-2 3-6 4z"/><path d="M20 14v8M16.500 18h7M15 27h10"/>',
    q: '<path d="M10 34h20l-1-7 5-16-7 8-1-12-6 11-6-11-1 12-7-8 5 16z"/><path d="M11 27h18"/><circle cx="6" cy="10" r="2"/><circle cx="14" cy="6" r="2"/><circle cx="26" cy="6" r="2"/><circle cx="34" cy="10" r="2"/>',
    k: '<path d="M10 34h20l-1-6c7-5 7-14-1-14-4 0-7 2-8 5-1-3-4-5-8-5-8 0-8 9-1 14z"/><path d="M11 28h18M20 18V4M16 8h8"/>',
  };
  const squares = {};
  let from = null, targets = [], busy = false, token = 0;

  for (let r = 8; r >= 1; r--) for (const f of 'abcdefgh') {
    const b = document.createElement('button'), name = f + r;
    b.type = 'button'; b.dataset.sq = name;
    b.tabIndex = name === 'e2' ? 0 : -1;
    if (('abcdefgh'.indexOf(f) + r) % 2) b.classList.add('d');
    squares[name] = b; board.append(b);
  }

  function render() {
    const last = game.history({ verbose: true }).at(-1);
    for (const [name, b] of Object.entries(squares)) {
      const p = game.get(name), can = targets.includes(name);
      b.innerHTML = p ? `<svg viewBox="0 0 40 38" class="${p.color}" aria-hidden="true">${SHAPES[p.type]}</svg>` : '';
      b.setAttribute('aria-label', `${name}, ${p ? (p.color === 'w' ? 'white ' : 'black ') + NAMES[p.type] : 'empty'}${can ? ', you can move here' : ''}`);
      b.setAttribute('aria-pressed', name === from);
      b.classList.toggle('sel', name === from);
      b.classList.toggle('can', can);
      b.classList.toggle('full', can && !!p);
      b.classList.toggle('last', !!last && (name === last.from || name === last.to));
    }
    $('undo').disabled = game.history().length === 0;
  }
  const status = () => {
    if (game.isCheckmate()) return game.turn() === 'b' ? 'Checkmate. You beat it.' : 'Checkmate. It got you.';
    if (game.isDraw()) return 'A draw.';
    if (game.turn() === 'b') return 'Thinking.';
    return game.inCheck() ? 'You’re in check.' : 'Your move.';
  };
  function reply() {
    busy = true;
    const mine = ++token;
    setTimeout(() => {
      if (mine !== token) return;
      const { move, score, looked } = Engine.best(game);
      if (move) {
        game.move(move);
        const pawns = Math.abs(score) / 100;
        const view = Math.abs(score) > 9e5 ? (score > 0 ? 'and it sees a checkmate' : 'and it knows it is lost')
          : pawns < 0.5 ? 'and thinks the game is even'
          : `and thinks it is ${score > 0 ? 'ahead' : 'behind'} by about ${pawns.toFixed(1)} pawns`;
        $('thought').textContent = `It played ${move} after trying ${looked.toLocaleString('en')} moves, ${view}.`;
      }
      busy = false; $('turn').textContent = status(); render();
    }, 350);
  }
  function choose(name) {
    if (busy || game.isGameOver()) return;
    if (from && targets.includes(name)) {
      game.move({ from, to: name, promotion: 'q' });
      from = null; targets = [];
      $('turn').textContent = status(); render();
      if (!game.isGameOver()) reply(); else $('thought').textContent = ' ';
      return;
    }
    const p = game.get(name);
    if (p && p.color === 'w' && name !== from) { from = name; targets = game.moves({ square: name, verbose: true }).map(m => m.to); }
    else { from = null; targets = []; }
    render();
  }
  board.addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(b.dataset.sq); });
  board.addEventListener('keydown', e => {
    const d = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key], here = e.target.dataset?.sq;
    if (!d || !here) return;
    e.preventDefault();
    const next = squares[String.fromCharCode(here.charCodeAt(0) + d[0]) + (Number(here[1]) + d[1])];
    if (next) { e.target.tabIndex = -1; next.tabIndex = 0; next.focus(); }
  });
  const clear = text => { token++; busy = false; from = null; targets = []; $('thought').textContent = ' '; $('turn').textContent = text; render(); };
  $('undo').addEventListener('click', () => { game.undo(); if (game.turn() === 'b') game.undo(); clear(status()); });
  $('fresh').addEventListener('click', () => { game.reset(); clear('You’re white. Your move.'); });
  render();
}
