import { ChessTile } from "@/components/chess-tile";
import { Footer } from "@/components/footer";
import { Hero } from "@/components/hero";
import { Statement } from "@/components/statement";
import { TerminalTile } from "@/components/terminal-tile";
import { Tile } from "@/components/tile";
import { VoocTile } from "@/components/vooc-tile";
import { jobs, more, statement, tools } from "@/lib/content";

export default function Page() {
  return (
    <>
      <Hero />
      <main>
        <Statement text={statement} />

        <section id="work" className="shell grid scroll-mt-10 grid-cols-1 gap-x-6 gap-y-16 lg:grid-cols-12 lg:gap-y-24">
          <h2 className="sr-only">Selected work</h2>

          <Tile className="lg:col-span-12" name="VoocHealth" year="2026" href="https://github.com/caphefalumi/huawei-fitwear" media={<VoocTile />}>
            A fitness app for HarmonyOS watches and phones, built by a team of five. I trained the neural network that
            counts your reps from the wrist. Slow sets used to fool it: at five seconds a rep, it miscounted 53% of them by
            more than one. After I retuned it, 11%, measured on workouts slowed down by computer.
          </Tile>

          <Tile className="lg:col-span-7" name="Canvas-CLI" year="2025" href="https://www.npmjs.com/package/canvaslms-cli" fluid media={<TerminalTile />}>
            My university’s course site, from the terminal. Check grades, download every file, submit work. Installed more
            than 8,300 times from npm.
          </Tile>

          <Tile
            className="lg:col-span-5"
            name="Smart home"
            year="2025"
            href="https://github.com/caphefalumi/smart-home"
            media={
              <a href="https://youtu.be/VcMubtFll-w" className="group block h-full overflow-hidden bg-[#c9d6e8] pt-[14%] pl-[10%]" aria-label="Watch the smart home demo on YouTube">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/smart-home.webp" width={930} height={690} alt="Dashboard showing light, gas, soil moisture, water and infrared readings" loading="lazy" className="h-full w-full rounded-tl-xl object-cover object-left-top shadow-2xl shadow-[#5b7190]/50 transition-transform duration-500 ease-out-strong group-hover:-translate-x-1.5 group-hover:-translate-y-1.5" />
              </a>
            }
          >
            Five sensors, lights, fans and buzzers on an Arduino, with a Go server and automation rules you write yourself.
          </Tile>

          <Tile id="chess" className="lg:col-span-12" name="A chess engine" year="2024" href="https://github.com/caphefalumi/Chess" media={<ChessTile />}>
            I wrote this in Ruby in my first semester. Here it runs in your browser, rebuilt with the same piece values,
            position tables and search depth. It thinks two half-moves ahead, so you can set traps.
          </Tile>
        </section>

        <section className="shell mt-28 lg:mt-44">
          <h2 className="text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">More things I’ve built</h2>
          <ul className="mt-10 border-t border-line">
            {more.map((p) => (
              <li key={p.name} className="grid gap-x-6 gap-y-1 border-b border-line py-6 lg:grid-cols-12 lg:items-baseline">
                <h3 className="text-xl font-semibold tracking-[-0.02em] lg:col-span-4">
                  {p.href ? <a className="link" href={p.href}>{p.name}</a> : p.name}
                </h3>
                <p className="text-ink/85 lg:col-span-5">{p.what}</p>
                <p className="text-soft lg:col-span-3 lg:text-right">{p.with}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="about" className="shell mt-28 grid scroll-mt-10 gap-x-6 gap-y-10 pb-28 lg:mt-44 lg:grid-cols-12 lg:pb-44">
          <h2 className="text-4xl font-semibold tracking-[-0.035em] sm:text-5xl lg:col-span-4">Experience</h2>
          <div className="lg:col-span-8">
            <ol className="border-t border-line">
              {jobs.map((j) => (
                <li key={j.what} className="grid gap-x-6 gap-y-1 border-b border-line py-6 sm:grid-cols-[1fr_auto]">
                  <h3 className="text-xl font-semibold tracking-[-0.02em]">{j.what}</h3>
                  <p className="row-start-1 text-soft sm:row-auto sm:text-right">{j.when}</p>
                  <p className="max-w-[60ch] text-ink/85 sm:col-span-2">{j.more}</p>
                </li>
              ))}
            </ol>
            <dl className="mt-14 grid gap-8 sm:grid-cols-3">
              {tools.map((t) => (
                <div key={t.name}>
                  <dt className="font-semibold">{t.name}</dt>
                  <dd className="mt-2 text-ink/85">{t.list}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
