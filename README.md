# caphefalumi.github.io

My portfolio. Next.js (static export), React, Tailwind CSS and Motion.

```bash
bun install
bun dev        # http://localhost:3000
bun test       # rep counter and chess engine
bun run build  # static files in out/
```

Every push to `main` is linted, tested, built and deployed by GitHub Actions.

- `lib/content.ts`: jobs, smaller projects, skills and the intro text
- `app/page.tsx`: the four large projects
- `lib/engine.ts`: my 2024 Ruby chess engine in TypeScript
- `lib/rep-counter.ts`: the counter behind the watch demo
