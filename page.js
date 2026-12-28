/* Everything on the page that is a list. Add a project or a job here. */
{
  const $ = id => document.getElementById(id);
  const link = (text, href) => href ? `<a href="${href}">${text}</a>` : text;

  const projects = [
    { name: 'Canvas-CLI', href: 'https://www.npmjs.com/package/canvaslms-cli', stack: 'TypeScript, Bun',
      what: 'Canvas is where my university keeps courses, grades and deadlines. This brings it into the terminal: submit work, download every course file, and work out what you need on the final. It has been downloaded more than 8,300 times.',
      catch: 'npm counts every install, including the automated ones. That is not 8,300 people.' },
    { name: 'typst-mcp', href: 'https://github.com/caphefalumi/typst-web-mcp', stack: 'TypeScript, Yjs',
      what: 'Lets an AI assistant write in your Typst documents: open a project, edit it live, compile it and read the errors.',
      catch: 'it’s unofficial, and it signs in to typst.app with your own account.' },
    { name: 'Chess.NET', href: 'https://apps.microsoft.com/detail/9nsgrllh9k7z', stack: 'C#, SplashKit',
      what: 'A chess game in the Microsoft Store. Play a friend on the same Wi-Fi, set up your own position, or face the computer.',
      catch: 'the computer opponent there is a chess service, with Stockfish as backup. The one I wrote myself is further down, and much easier to beat.' },
    { name: 'Smart home', href: 'https://github.com/caphefalumi/smart-home', stack: 'Arduino C++, Go, Vue, InfluxDB',
      what: 'Five sensors, a handful of lights, fans and buzzers, and rules you write yourself, such as “turn on the fan when gas goes above 100”.',
      catch: 'it needs an Arduino plugged in, so the best way to see it is <a href="https://youtu.be/VcMubtFll-w">the video</a>.' },
    { name: 'Team manager', href: 'https://tm-project.id.vn', stack: 'Vue, Redis, Tauri, Grafana',
      what: 'Teams, tasks and fine-grained permissions, on the web and as a desktop app, with monitoring that follows each request through the system.',
      catch: 'only half of the credit is mine. Two of us built it.' },
    { name: 'Discord server for AI agents', stack: 'Java, Spring Boot, OpenTelemetry',
      what: 'More than 140 tools that let coding agents work in Discord, with access rules for each channel. It also groups build failures that keep coming back and writes them up for developers.',
      catch: 'it’s company work, so I can’t show you the code.' },
    { name: 'Matchsticks', href: 'https://github.com/caphefalumi/Matchsticks-ARMLite', stack: 'ARM assembly',
      what: 'The game where you take turns removing matchsticks, drawn pixel by pixel in assembly.',
      catch: 'you need the ARMlite simulator to run it.' },
  ];
  $('list').innerHTML = projects.map(p => `<li><div><h3>${link(p.name, p.href)}</h3><p class="stack">${p.stack}</p></div><p>${p.what}</p><p class="catch"><mark>The catch:</mark> ${p.catch}</p></li>`).join('');

  const jobs = [
    ['From January 2027', 'Junior Developer, Endava', ''],
    ['December 2026', 'AWS Certified Solutions Architect, Associate', ''],
    ['April to November 2026', 'Backend intern, AutoMATE Solutions', 'Worked on the booking platform behind 3,000 sales representatives in Germany. Stopped its API crashing in traffic spikes, and built email that retries when it fails.'],
    ['2025', 'Fourth place, Solana Swinburne Hackathon', ''],
    ['2024 to 2027', 'Computer Science, Swinburne University of Technology', 'High Distinctions in IoT, cloud architecture, object-oriented programming, deployment, testing and concurrency.'],
  ];
  $('jobs').innerHTML = jobs.map(([when, what, more]) => `<div><dt>${when}</dt><dd><b>${what}</b>${more ? `<br>${more}` : ''}</dd></div>`).join('');

  // huawei-fitwear/docs/watch/rep-counting.md, "Sets off by more than one rep", rows Before and Now
  const paces = [['Normal pace', 0.5, 1.0], ['3 seconds', 3.1, 1.3], ['4 seconds', 24.6, 4.3], ['5 seconds', 52.7, 11.1], ['6 seconds', 63.8, 16.4]];
  const bar = (v, cls) => `<i class="${cls}" style="width:calc((100% - 4.2rem) * ${v / 63.8})"></i>${v.toFixed(1)}%`;
  document.querySelector('#paces tbody').innerHTML = paces.map(([p, a, b]) => `<tr><th scope="row">${p}</th><td>${bar(a, 'old')}</td><td class="now">${bar(b, 'new')}</td></tr>`).join('');

  $('ticks').innerHTML = '<i></i>'.repeat(15);

  $('copy').addEventListener('click', async e => {
    try { await navigator.clipboard.writeText('dangduytoan13l@gmail.com'); e.target.textContent = 'Email copied'; }
    catch { e.target.textContent = 'Select it to copy'; }
    setTimeout(() => { e.target.textContent = 'Copy email'; }, 2500);
  });
}
