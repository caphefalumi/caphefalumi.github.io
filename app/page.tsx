import { Hero } from "@/components/board/hero";
import { Closing } from "@/components/closing";
import { GasRule } from "@/components/gas-rule";
import { PaceChart } from "@/components/pace-chart";
import { Pool } from "@/components/pool";
import { Squats } from "@/components/squats";
import { Terminal } from "@/components/terminal";
import { path, smaller, tools } from "@/lib/content";

const SCREENS = [
  { file: "history", alt: "Workout history: three of three planned sessions this week, and sets by muscle group" },
  { file: "rest", alt: "Rest timer at two minutes, with the next barbell squat set below" },
  { file: "coach", alt: "The AI coach suggests a light mobility session, with a button to use it" },
  { file: "noodles", alt: "A scanned pack of Hảo Hảo instant noodles with its nutrition facts" },
];

export default function Page() {
  return (
    <>
      <Hero />
      <main>
        <section id="work" className="vooc">
          <div className="wrap grid12">
            <h2 className="title">VoocHealth counts your reps from the wrist</h2>
            <div className="text">
              <p className="lead">It’s a fitness app for your phone and a Huawei watch. It also plans your workouts, times your rests and reads the barcode on your instant noodles.</p>
              <p className="lead">Five of us are building it.</p>
              <p><a className="link" href="https://github.com/caphefalumi/huawei-fitwear">See the app’s code</a></p>
            </div>
          </div>
          <ul className="screens" tabIndex={0} aria-label="Four screens of the app">
            {SCREENS.map((s) => <li key={s.file}><img src={`/vooc/${s.file}.webp`} width={660} height={1467} alt={s.alt} loading="lazy" decoding="async" /></li>)}
          </ul>
        </section>

        <Squats />

        <section className="wrap grid12 slow">
          <div className="text">
            <h2 className="title">Slow reps fooled it</h2>
            <p className="lead">At five seconds a rep, it used to miscount more than half of the sets. I trained it again on slowed-down recordings, and now it’s one in nine.</p>
            <p className="lead">At normal pace it got slightly worse: 1% of sets instead of 0.5%.</p>
            <p><a className="link" href="https://github.com/caphefalumi/imu-repnet">See the network’s code</a></p>
          </div>
          <PaceChart />
        </section>

        <section className="cli">
          <Terminal />
          <div className="text">
            <h2 className="title">My university in a terminal</h2>
            <p className="lead">Canvas is the site where Swinburne keeps its courses. Canvas-CLI downloads a whole one with a single command, lists what’s due and adds up your marks. It’s been downloaded more than 8,300 times.</p>
            <p className="links"><a className="link" href="https://github.com/caphefalumi/Canvas-CLI">See the code</a><a className="link" href="https://www.npmjs.com/package/canvaslms-cli">See it on npm</a></p>
            <p className="note">Real output, sample student.</p>
          </div>
        </section>

        <section className="home">
          <div className="wrap">
            <GasRule />
            <div className="below">
              <p className="lead">That’s a rule from the smart home I built: five sensors on an Arduino, a Go server and a dashboard where you write rules like this one.</p>
              <p className="links"><a className="link" href="https://youtu.be/VcMubtFll-w">Watch the demo</a><a className="link" href="https://github.com/caphefalumi/smart-home">See the code</a></p>
            </div>
          </div>
        </section>

        <section className="wrap grid12 work-pool">
          <div className="text">
            <h2 className="title">The database ran out of connections</h2>
            <p className="lead">As an intern at AutoMATE, I worked on a booking system for 3,000 sales reps in Germany. In a traffic spike, every new server opened its own connections until PostgreSQL refused them and the API crashed.</p>
            <p className="lead">I put PgBouncer in between, so all the servers share a few. Try it both ways.</p>
          </div>
          <Pool />
        </section>

        <section className="wrap smaller">
          <h2 className="title">Smaller things I’ve built</h2>
          <ul>
            {smaller.map((p) => (
              <li key={p.name}>
                <h3>{p.href ? <a href={p.href}>{p.name}</a> : p.name}</h3>
                <p>{p.what}{p.repo && <> <a href={p.repo}>See the code</a></>}</p>
                <p className="note">{p.made}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="experience" className="wrap grid12 path">
          <h2 className="title">Experience</h2>
          <ol>
            {path.map((j) => <li key={j.what}><p className="note">{j.when}</p><div><h3>{j.href ? <a href={j.href}>{j.what}</a> : j.what}</h3>{j.more && <p>{j.more}</p>}</div></li>)}
          </ol>
          <dl>{tools.map((t) => <div key={t.name}><dt>{t.name}</dt><dd>{t.list}</dd></div>)}</dl>
        </section>
      </main>
      <Closing />
    </>
  );
}
