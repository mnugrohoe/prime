// Lighthouse, mobile, with real DevTools throttling (slow 4G, 4x CPU), twice per page: docs/17-PERFORMANCE.md.
//   pnpm build && pnpm start -p 3005
//   pnpm perf http://localhost:3005 <file with a prime_session token, or -> /dashboard /transactions ...
// Prints LCP, CLS, TBT (the lab stand-in for INP), FCP and the bytes loaded. Never point it at production
// with a forged session (docs/06-AGENTS.md §5); the signed-out pages there are fine.
import lighthouse from "lighthouse";
import * as chromeLauncher from "chrome-launcher";
import { readFileSync } from "node:fs";

const [base, tokenFile, ...paths] = process.argv.slice(2);
if (!base || !tokenFile || paths.length === 0) {
  console.error("usage: pnpm perf <base url> <token file or -> <path> [path ...]");
  process.exit(1);
}
const extraHeaders = tokenFile === "-" ? undefined : { Cookie: `prime_session=${readFileSync(tokenFile, "utf8").trim()}` };
const chrome = await chromeLauncher.launch({
  chromePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  chromeFlags: ["--headless=new"],
});
try {
  for (const path of paths) {
    for (let run = 1; run <= 2; run++) {
      const result = await lighthouse(base + path, {
        port: chrome.port,
        output: "json",
        logLevel: "error",
        onlyCategories: ["performance"],
        throttlingMethod: "devtools",
        extraHeaders,
      });
      const audit = (id) => result.lhr.audits[id]?.numericValue ?? 0;
      console.log(
        [
          `${path} #${run}`,
          `LCP ${(audit("largest-contentful-paint") / 1000).toFixed(2)} s`,
          `CLS ${audit("cumulative-layout-shift").toFixed(3)}`,
          `TBT ${Math.round(audit("total-blocking-time"))} ms`,
          `FCP ${(audit("first-contentful-paint") / 1000).toFixed(2)} s`,
          `${Math.round(audit("total-byte-weight") / 1024)} KB`,
          `ended on ${result.lhr.finalDisplayedUrl.replace(base, "")}`,
        ].join(" | "),
      );
    }
  }
} finally {
  await chrome.kill();
}
