/* huawei-fitwear, docs/watch/rep-counting.md: "Sets off by more than one rep", rows "Before" and "Now". */
const PACES = [
  { name: "Normal pace", before: 0.5, after: 1.0 },
  { name: "3 seconds", before: 3.1, after: 1.3 },
  { name: "4 seconds", before: 24.6, after: 4.3 },
  { name: "5 seconds", before: 52.7, after: 11.1 },
  { name: "6 seconds", before: 63.8, after: 16.4 },
];
const TOP = 70;
const x = (i: number) => (i + 0.5) * 20;
const y = (v: number) => TOP - v;
const points = (key: "before" | "after") => PACES.map((p, i) => `${x(i)},${y(p[key])}`);

export function PaceChart() {
  return (
    <figure className="paces">
      <div className="plot" aria-hidden="true">
        {[20, 40, 60].map((v) => <span key={v} className="rule" style={{ top: `${(y(v) / TOP) * 100}%` }}>{v}%</span>)}
        <svg viewBox={`0 0 100 ${TOP}`} preserveAspectRatio="none">
          <polygon points={[...points("before"), ...points("after").reverse()].join(" ")} />
          <polyline points={points("before").join(" ")} className="before" />
          <polyline points={points("after").join(" ")} className="after" />
        </svg>
        {PACES.map((p, i) => (["before", "after"] as const).map((k) => <i key={k + i} className={k} style={{ left: `${x(i)}%`, top: `${(y(p[k]) / TOP) * 100}%` }} />))}
        <b className="before" style={{ left: `${x(4)}%`, top: `${(y(63.8) / TOP) * 100}%` }}>Before</b>
        <b className="after" style={{ left: `${x(4)}%`, top: `${(y(16.4) / TOP) * 100}%` }}>After</b>
      </div>
      <table>
        <caption className="sr-only">Sets miscounted by more than one rep, by time per rep, before and after retraining</caption>
        <thead><tr><th scope="col"><span className="sr-only">Version</span></th>{PACES.map((p) => <th key={p.name} scope="col">{p.name}</th>)}</tr></thead>
        <tbody>
          <tr className="before"><th scope="row">Before</th>{PACES.map((p) => <td key={p.name}>{p.before.toFixed(1)}%</td>)}</tr>
          <tr className="after"><th scope="row">After</th>{PACES.map((p) => <td key={p.name}>{p.after.toFixed(1)}%</td>)}</tr>
        </tbody>
      </table>
      <figcaption className="note">Sets miscounted by more than one rep, by time per rep. 414 recordings of workouts kept out of training, slowed down by computer.</figcaption>
    </figure>
  );
}
