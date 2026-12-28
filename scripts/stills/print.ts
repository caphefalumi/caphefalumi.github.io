// Draws stills with the real graphics chip: print(name, shot) -> PNG bytes.
import puppeteer from "puppeteer-core";
import type { Shot } from "./page";

const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

export async function printer() {
  const built = await Bun.build({ entrypoints: ["scripts/stills/page.ts"], target: "browser" });
  if (!built.success) throw new Error(built.logs.join("\n"));
  const code = await built.outputs[0].text();
  const server = Bun.serve({
    port: 0,
    fetch(req) {
      const path = new URL(req.url).pathname;
      if (path === "/") return new Response("<!doctype html><meta charset=utf-8><script type=module src=/page.js></script>", { headers: { "content-type": "text/html" } });
      if (path === "/page.js") return new Response(code, { headers: { "content-type": "text/javascript" } });
      return new Response(Bun.file(`public${path}`));
    },
  });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu"] });
  return {
    async print(shot: Shot) {
      const page = await browser.newPage();
      try {
        const failed = new Promise<never>((_, no) => page.on("pageerror", (e) => no(e)));
        page.on("console", (m) => { if (["error", "warn"].includes(m.type()) && !m.text().includes("404")) console.log(m.type(), m.text().slice(0, 500)); });
        await page.goto(`http://localhost:${server.port}/`);
        await page.waitForFunction("window.shoot", { timeout: 10_000 });
        const url = (await Promise.race([page.evaluate((s) => (window as unknown as { shoot(s: unknown): Promise<string> }).shoot(s), shot as never), failed])) as string;
        return Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
      } finally { await page.close(); }
    },
    async close() { await browser.close(); server.stop(true); },
  };
}
