/** Counts reps from a position between 0 (down) and 1 (up).
 *  A half rep or a very slow one only raises the top of the range, so the watch shows "3–4". */
export class RepCounter {
  low = 0;
  high = 0;
  private peak = 0;
  private start: number | null = null;

  push(y: number, t: number) {
    const DOWN = 0.18, HALF = 0.35, FULL = 0.8, SLOW = 5000;
    if (this.start === null) {
      if (y > DOWN) { this.start = t; this.peak = y; }
      return;
    }
    this.peak = Math.max(this.peak, y);
    if (y > DOWN) return;
    const took = t - this.start;
    this.start = null;
    if (this.peak < HALF) return;
    this.high++;
    if (this.peak >= FULL && took <= SLOW) this.low++;
  }
  get unsure() { return this.high > this.low; }
  get text() { return this.unsure ? `${this.low}–${this.high}` : String(this.low); }
}
