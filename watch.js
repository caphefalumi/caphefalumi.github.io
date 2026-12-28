/* The rep counter in the hero.
   Position goes from 0 (down) to 1 (up). A clean rep goes above HIGH and back below LOW.
   A half rep or a very slow one is not thrown away and not trusted either: it only raises
   the upper end of the count, so the watch shows a range such as "3 or 4". */
class RepCounter {
  constructor() { this.reset(); }
  reset() { Object.assign(this, { low: 0, high: 0, peak: 0, start: null, unsure: false, say: 'Ready' }); }
  push(y, t) {
    const DOWN = 0.18, HALF = 0.35, FULL = 0.8, SLOW = 5000;
    if (this.start === null) {
      if (y > DOWN) { this.start = t; this.peak = y; }
      return;
    }
    this.peak = Math.max(this.peak, y);
    const took = t - this.start;
    if (y > DOWN) {
      if (took > SLOW) { this.unsure = true; this.say = 'Still the same rep?'; }
      return;
    }
    const secs = Math.round(took / 1000);
    this.start = null;
    if (this.peak < HALF) { this.settle('Too small to count'); return; }
    this.high++;
    if (this.peak < FULL) { this.unsure = true; this.say = 'Was that a whole rep?'; }
    else if (took > SLOW) { this.unsure = true; this.say = `${secs} seconds? I’m less sure about slow ones`; }
    else { this.low++; this.settle('Got it'); }
  }
  settle(text) { this.unsure = this.high > this.low; this.say = this.unsure ? 'Not sure about one of these' : text;
    if (this.high - this.low > 1) this.say = `Not sure about ${this.high - this.low} of these`; }
  get text() { return this.high === this.low ? String(this.low) : `${this.low}–${this.high}`; }
}

{
  const $ = id => document.getElementById(id);
  const rail = $('weight'), plate = $('plate'), canvas = $('trace'), ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const counter = new RepCounter();
  const SPAN = 9000; // ms of movement across the screen
  let y = 0, target = 0, demo = true, untouched = true, demoStart = null, trail = [], last = null, dragOffset = 0, visible = true;

  // Three clean reps and a half one, then it is the visitor's turn.
  const lift = (t, from, len, top) => t < from || t > from + len ? 0 : top * (1 - Math.cos((t - from) / len * 2 * Math.PI)) / 2;
  const script = t => lift(t, 500, 1500, 1) + lift(t, 2150, 1450, .97) + lift(t, 3750, 1550, 1) + lift(t, 5600, 1500, .56);
  const SCRIPT_END = 7600;

  function show() {
    $('count').textContent = counter.text;
    $('count').classList.toggle('pair', counter.high !== counter.low);
    $('unit').textContent = counter.text === '1' ? 'rep' : 'reps';
    if ($('say').textContent !== counter.say) $('say').textContent = counter.say;
    $('watch').classList.toggle('unsure', counter.unsure);
    plate.style.transform = `translateY(${-y * (rail.clientHeight - plate.offsetHeight)}px)`;
    rail.setAttribute('aria-valuenow', Math.round(y * 100));
  }

  function draw(now) {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const right = w - Math.max(20, (w - 1200) / 2) - 9, bottom = h - 10, height = h - 20;
    ctx.lineWidth = 5; ctx.lineJoin = ctx.lineCap = 'round';
    let prev = null;
    for (const p of trail) {
      const x = right - (now - p.t) / SPAN * Math.max(w, 700), py = bottom - p.y * height;
      if (prev) { ctx.strokeStyle = p.unsure ? '#ffa8cb' : '#8fc3a1'; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(x, py); ctx.stroke(); }
      prev = { x, y: py };
    }
    if (prev) { ctx.fillStyle = counter.unsure ? '#ffa8cb' : '#fff'; ctx.beginPath(); ctx.arc(prev.x, prev.y, 8, 0, 7); ctx.fill(); }
  }

  function step(t) {
    counter.push(y, t);
    trail.push({ t, y, unsure: counter.unsure });
    while (trail.length && t - trail[0].t > SPAN) trail.shift();
  }

  function frame(now) {
    if (visible) {
      if (last === null || now - last > 250) last = now - 16; // back from a hidden tab
      const dt = now - last; last = now;
      if (demo) {
        demoStart ??= now;
        y = script(now - demoStart);
        if (now - demoStart > SCRIPT_END) { demo = false; y = target = 0; counter.say = 'Your turn'; }
      } else y += (target - y) * Math.min(1, dt / 45);
      step(now); show(); draw(now);
    }
    requestAnimationFrame(frame);
  }

  function takeOver() {
    if (!untouched) return; // the visitor starts from zero, not from the intro's count
    startOver();
  }
  function startOver() { untouched = demo = false; target = 0; y = 0; counter.reset(); trail = []; }
  const at = e => { const r = rail.getBoundingClientRect(), p = plate.offsetHeight; return 1 - (e.clientY - r.top - p / 2) / (r.height - p); };
  const clamp = v => Math.max(0, Math.min(1, v));

  rail.addEventListener('pointerdown', e => { takeOver(); rail.setPointerCapture(e.pointerId); dragOffset = Math.abs(at(e) - target) < .2 ? at(e) - target : 0; target = clamp(at(e) - dragOffset); });
  rail.addEventListener('pointermove', e => { if (rail.hasPointerCapture(e.pointerId)) target = clamp(at(e) - dragOffset); });
  const drop = () => { target = 0; };
  rail.addEventListener('pointerup', drop);
  rail.addEventListener('pointercancel', drop);
  rail.addEventListener('keydown', e => {
    const to = { ArrowUp: target + .5, ArrowRight: target + .5, ArrowDown: target - .5, ArrowLeft: target - .5, Home: 0, End: 1, PageUp: 1, PageDown: 0 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); takeOver(); target = clamp(to);
  });
  $('again').addEventListener('click', startOver);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(rail);

  if (calm) { // no moving intro: show how it ends
    const now = performance.now();
    for (let t = 0; t <= SCRIPT_END; t += 16) { y = script(t); step(now - SCRIPT_END + t); }
    demo = false; y = 0; counter.say = 'Your turn';
  }
  requestAnimationFrame(frame);
}
