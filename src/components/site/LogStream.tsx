/*
 * Faint access-log lines drifting up behind the hero. Generated from a fixed
 * seed so server and client render the same text. Lines that look like an
 * attack are tinted with the accent and tagged, as a SIEM would flag them.
 * The columns move with a CSS transform only, so they cost almost nothing.
 */

const PATHS = [
  "/", "/index.php", "/product.php?id=12", "/assets/app.js", "/login", "/api/v1/items",
  "/uploads/logo.png", "/search?q=laptop", "/robots.txt", "/contact", "/blog/2026/10/", "/cart", "/favicon.ico",
];
const BAD: [string, string][] = [
  ["/admin/login.php?user=admin'%20OR%201=1--", "SQLi"],
  ["/uploads/x.php?cmd=id", "RCE"],
  ["/.env", "RECON"],
  ["/wp-login.php", "BRUTE"],
  ["/index.php?page=../../../../etc/passwd", "LFI"],
  ["/admin/upload.php", "T1505"],
];
const AGENTS = ["Mozilla/5.0", "curl/8.5", "Googlebot/2.1", "sqlmap/1.8", "python-requests/2.31"];

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function lines(seed: number, n: number) {
  const r = rng(seed);
  const out: { text: string; tag: string | null }[] = [];
  let sec = Math.floor(r() * 3600);
  for (let i = 0; i < n; i++) {
    const bad = r() < 0.1;
    const ip = `${10 + Math.floor(r() * 200)}.${Math.floor(r() * 255)}.${Math.floor(r() * 255)}.${1 + Math.floor(r() * 254)}`;
    sec += 1 + Math.floor(r() * 9);
    const hh = String(2 + Math.floor(sec / 3600)).padStart(2, "0");
    const mm = String(Math.floor(sec / 60) % 60).padStart(2, "0");
    const ss = String(sec % 60).padStart(2, "0");
    const [path, tag] = bad ? BAD[Math.floor(r() * BAD.length)] : [PATHS[Math.floor(r() * PATHS.length)], null];
    const method = bad && r() < 0.4 ? "POST" : "GET";
    const status = bad ? [200, 302, 403, 404][Math.floor(r() * 4)] : r() < 0.88 ? 200 : 304;
    const agent = bad ? AGENTS[3 + Math.floor(r() * 2)] : AGENTS[Math.floor(r() * 3)];
    out.push({ text: `${ip} [${hh}:${mm}:${ss}] "${method} ${path}" ${status} "${agent}"`, tag });
  }
  return out;
}

const COLUMNS = [
  { seed: 7, dur: "80s", cls: "" },
  { seed: 21, dur: "105s", cls: "hidden md:block" },
  { seed: 42, dur: "92s", cls: "hidden xl:block" },
];

export function LogStream() {
  return (
    <div aria-hidden className="log-stream pointer-events-none absolute inset-0 overflow-hidden select-none">
      <div className="shell flex h-full justify-end gap-10 opacity-45 md:opacity-100">
        {COLUMNS.map((c) => {
          const ls = lines(c.seed, 36);
          return (
            <div key={c.seed} className={`h-full overflow-hidden ${c.cls}`}>
              <div className="log-stream-col" style={{ ["--dur" as string]: c.dur }}>
                {[...ls, ...ls].map((l, i) => (
                  <p key={i} className={`font-mono text-[0.64rem] leading-[1.95] whitespace-nowrap ${l.tag ? "text-accent/60" : "text-ink/[0.11]"}`}>
                    {l.tag && <span className="mr-2 rounded-[2px] bg-accent/12 px-1 text-[0.58rem] tracking-[0.08em] text-accent">▲ {l.tag}</span>}
                    {l.text}
                  </p>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
