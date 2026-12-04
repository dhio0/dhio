"use client";

import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ease } from "./motion";

/*
 * "SOC console" for the SIEM lab: one tab per scenario with the attack steps,
 * the real SPL, a redrawn result (all numbers come from the lab write-ups and
 * Splunk captures), the verdict, and a toggle to the raw Splunk screenshot.
 */

type Scenario = {
  id: string;
  title: string;
  short: string;
  /** Label for narrow screens. */
  tiny: string;
  attck: { id: string; name: string }[];
  source: string;
  attack: string[];
  spl: string;
  Viz: () => React.ReactNode;
  verdict: string;
  capture: { src: string; width: number; height: number; alt: string };
};

const SCENARIOS: Scenario[] = [
  {
    id: "ssh",
    title: "SSH brute force",
    short: "SSH brute force",
    tiny: "SSH",
    attck: [
      { id: "T1110", name: "Brute Force" },
      { id: "T1078", name: "Valid Accounts" },
    ],
    source: "Linux auth.log · sourcetype linux_secure",
    attack: [
      "Built a 200-password list from rockyou.txt, appended the real one and shuffled it",
      "Ran Hydra from Kali (192.168.233.128) against a weak test account on the Ubuntu target",
      "Hydra found the password after ~97 attempts",
    ],
    spl: `index=main sourcetype=linux_secure (Failed OR Accepted) password
| rex "(Failed|Accepted) password for (invalid user )?(?<user>\\w+) from (?<src_ip>\\d+\\.\\d+\\.\\d+\\.\\d+)"
| eval outcome=if(searchmatch("Accepted"),"success","fail")
| stats count(eval(outcome="fail")) as failures
        count(eval(outcome="success")) as successes by src_ip
| where failures > 10 AND successes > 0`,
    Viz: BruteForceViz,
    verdict:
      "Confirmed compromise of testuser from 192.168.233.128: a constant automated failure rate, then a success from the same IP. The signal is the failed-then-succeeded correlation, not the failures alone.",
    capture: { src: "/cases/siem-1-timechart.webp", width: 1897, height: 866, alt: "Splunk timechart of failed SSH logins per minute" },
  },
  {
    id: "ps",
    title: "Encoded PowerShell download",
    short: "Encoded PowerShell",
    tiny: "PowerShell",
    attck: [
      { id: "T1059.001", name: "PowerShell" },
      { id: "T1027.010", name: "Command Obfuscation" },
      { id: "T1105", name: "Ingress Tool Transfer" },
    ],
    source: "Sysmon 1 · 3 · 11 and PowerShell 4104 via Universal Forwarder",
    attack: [
      "Assumed access on the Windows 11 endpoint; Kali served a harmless update.ps1 over HTTP",
      "A child powershell.exe ran -EncodedCommand (UTF-16LE Base64) to download it into %TEMP%",
      "The script was only downloaded, never executed",
    ],
    spl: `index=main source="XmlWinEventLog:Microsoft-Windows-Sysmon/Operational"
  EventCode IN (1,3,11)
  ProcessGuid="{078c9744-1a00-6b0d-d805-000000000600}"
| eval Detail=case(EventCode=1,"Encoded PowerShell process",
    EventCode=3,"Connection to ".DestinationIp.":".DestinationPort,
    EventCode=11,TargetFilename)
| sort _time
| table _time, EventCode, Detail, ProcessGuid`,
    Viz: PowerShellViz,
    verdict:
      "One encoded process, followed through its ProcessGuid to a file written in TEMP and a connection to the attacker. Script Block Logging exposed the decoded Invoke-WebRequest that the Base64 was hiding.",
    capture: { src: "/cases/siem-2-timeline.webp", width: 1877, height: 912, alt: "Splunk table of Sysmon events sharing one ProcessGuid" },
  },
  {
    id: "hfs",
    title: "HFS RCE to persistence",
    short: "HFS RCE → persistence",
    tiny: "HFS RCE",
    attck: [
      { id: "T1190", name: "Exploit Public-Facing App" },
      { id: "T1059", name: "Command Interpreter" },
      { id: "T1547.001", name: "Registry Run Keys" },
    ],
    source: "Sysmon 1 and 13 · Windows 11 endpoint running HFS 2.3m",
    attack: [
      "Exploited Rejetto HFS 2.3m (CVE-2024-23692, unauthenticated SSTI) from Metasploit",
      "Defender blocked the staged meterpreter, so execution was proven with single commands",
      "Wrote an HKCU Run key, then logged off and on to prove it actually fires",
    ],
    spl: `index=* source="*Sysmon*"
  ((EventCode=1 ParentImage="*hfs.exe*")
   OR (EventCode=13 TargetObject="*CurrentVersion\\\\Run*"
       NOT Image="*msedge.exe*" NOT Image="*sihost.exe*"))
| eval signal=case(EventCode==1,"hfs_spawned_shell", EventCode==13,"runkey_write")
| stats count(eval(signal="hfs_spawned_shell")) as hfs_shells
        count(eval(signal="runkey_write")) as runkey_writes by host, User
| where hfs_shells > 0 AND runkey_writes > 0`,
    Viz: HfsViz,
    verdict:
      "A file server spawning shells, correlated with a Run-key write by the same user. Tuning out Edge and sihost took the correlation from 5 Run-key writes to the single malicious one.",
    capture: { src: "/cases/siem-3-timeline.webp", width: 1897, height: 877, alt: "Splunk timeline of the HFS intrusion chain" },
  },
];

const AUTO_MS = 9000;

export function SiemShowcase() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-20% 0px" });
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [touched, setTouched] = useState(false);
  const [raw, setRaw] = useState(false);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 25%"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 24, mass: 0.4 });
  const rotateX = useTransform(smooth, [0, 1], [reduce ? 0 : 18, 0]);
  const y = useTransform(smooth, [0, 1], [reduce ? 0 : 70, 0]);

  useEffect(() => {
    if (touched || reduce || !inView) return;
    const id = setTimeout(() => setActive((a) => (a + 1) % SCENARIOS.length), AUTO_MS);
    return () => clearTimeout(id);
  }, [active, touched, reduce, inView]);

  const s = SCENARIOS[active];
  const pick = (i: number) => {
    setTouched(true);
    setActive(i);
    setRaw(false);
  };

  return (
    <div ref={ref} className="relative mt-10 md:mt-14" style={{ perspective: "1600px" }}>
      <div aria-hidden className="pointer-events-none absolute inset-x-[5%] top-0 bottom-0 -z-10 bg-[radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--accent)_18%,transparent),transparent_65%)]" />

      <motion.div
        style={{ rotateX, y, transformOrigin: "50% 0%" }}
        className="overflow-hidden rounded-xl border border-white/10 bg-[#0c0e12] text-white/85 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.6)]"
      >
        {/* Window bar */}
        <div className="flex items-center gap-3 border-b border-white/10 bg-[#07080b] px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          </span>
          <span className="mx-auto truncate font-mono text-[0.7rem] text-white/45">
            splunk enterprise · index=main · lab 192.168.233.0/24
          </span>
          <span className="flex items-center gap-1.5 font-mono text-[0.62rem] tracking-[0.08em] text-emerald-400/80 uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            ingesting
          </span>
        </div>

        {/* Scenario tabs */}
        <div role="tablist" className="grid grid-cols-3 border-b border-white/10">
          {SCENARIOS.map((sc, i) => (
            <button
              key={sc.id}
              role="tab"
              aria-selected={i === active}
              onClick={() => pick(i)}
              className={`hx relative px-3 py-3 text-left transition-colors sm:px-5 ${i === active ? "bg-white/[0.04] text-white" : "text-white/45 hover:text-white/80"}`}
            >
              {i === active && (
                <motion.span
                  key={`bar-${active}-${touched}`}
                  className="absolute bottom-0 left-0 h-[2px] bg-accent"
                  initial={{ width: touched || reduce ? "100%" : "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: touched || reduce ? 0 : AUTO_MS / 1000, ease: "linear" }}
                />
              )}
              <span className="block font-mono text-[0.65rem] text-white/40">SCENARIO 0{i + 1}</span>
              <span className="mt-0.5 block truncate text-[0.82rem] font-medium sm:text-[0.92rem]">
                <span className="sm:hidden">{sc.tiny}</span>
                <span className="hidden sm:inline">{sc.short}</span>
              </span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={s.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease }}
            className="grid gap-px bg-white/10 lg:grid-cols-12"
          >
            {/* Attack side */}
            <div className="min-w-0 bg-[#0c0e12] p-5 sm:p-6 lg:col-span-5">
              <p className="font-mono text-[0.65rem] tracking-[0.1em] text-accent uppercase">Attack · red side</p>
              <h4 className="mt-2 text-xl font-semibold tracking-[-0.01em] text-white">{s.title}</h4>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {s.attck.map((t) => (
                  <a
                    key={t.id}
                    href={`https://attack.mitre.org/techniques/${t.id.replace(".", "/")}/`}
                    target="_blank"
                    rel="noreferrer"
                    className="hx rounded border border-white/15 px-1.5 py-0.5 font-mono text-[0.65rem] text-white/70 hover:border-accent hover:text-white"
                  >
                    {t.id} <span className="text-white/40">{t.name}</span>
                  </a>
                ))}
              </div>
              <ol className="mt-5 grid gap-3">
                {s.attack.map((a, i) => (
                  <motion.li
                    key={a}
                    className="grid grid-cols-[1.5rem_1fr] gap-2 text-[0.88rem] leading-snug text-white/75"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, ease, delay: 0.1 + i * 0.08 }}
                  >
                    <span className="font-mono text-[0.7rem] text-accent">{String(i + 1).padStart(2, "0")}</span>
                    {a}
                  </motion.li>
                ))}
              </ol>
              <p className="mt-6 font-mono text-[0.65rem] tracking-[0.1em] text-white/40 uppercase">Telemetry</p>
              <p className="mt-1 text-[0.82rem] text-white/60">{s.source}</p>
            </div>

            {/* Detection side */}
            <div className="min-w-0 bg-[#0f1217] p-5 sm:p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-[0.65rem] tracking-[0.1em] text-sky-300/80 uppercase">Detection · blue side</p>
                <button
                  type="button"
                  onClick={() => {
                    setTouched(true);
                    setRaw((r) => !r);
                  }}
                  className="hx rounded-full border border-white/15 px-2.5 py-1 font-mono text-[0.62rem] tracking-[0.06em] text-white/70 uppercase hover:border-white/40 hover:text-white"
                >
                  {raw ? "Redrawn result" : "Raw Splunk capture"}
                </button>
              </div>

              <Spl code={s.spl} />

              <div className="mt-4 min-h-[13rem]">
                <AnimatePresence mode="wait">
                  {raw ? (
                    <motion.figure
                      key="raw"
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3, ease }}
                      className="overflow-hidden rounded-lg border border-white/10"
                    >
                      <Image src={s.capture.src} alt={s.capture.alt} width={s.capture.width} height={s.capture.height} sizes="(min-width: 1024px) 50vw, 100vw" className="w-full" />
                      <figcaption className="border-t border-white/10 px-3 py-1.5 font-mono text-[0.62rem] text-white/45">
                        Captured from my own Splunk instance during the lab run
                      </figcaption>
                    </motion.figure>
                  ) : (
                    <motion.div key="viz" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                      <s.Viz />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Verdict */}
        <div className="flex gap-3 border-t border-white/10 bg-[#07080b] px-5 py-4 sm:px-6">
          <span className="mt-0.5 shrink-0 rounded bg-accent px-1.5 py-0.5 font-mono text-[0.6rem] tracking-[0.08em] text-white uppercase">Verdict</span>
          <AnimatePresence mode="wait">
            <motion.p
              key={s.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="text-[0.88rem] leading-relaxed text-white/80"
            >
              {s.verdict}
            </motion.p>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}

/** SPL with the piped commands highlighted. */
function Spl({ code }: { code: string }) {
  return (
    <pre
      className="mt-3 max-h-56 overflow-auto rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-[0.7rem] leading-[1.7] text-white/75 [scrollbar-color:rgb(255_255_255/0.2)_transparent] [scrollbar-width:thin] sm:text-[0.74rem]"
      data-lenis-prevent
    >
      {code.split("\n").map((line, i) => {
        const m = /^(\s*\|\s*)(\w+)(.*)$/.exec(line);
        return (
          <span key={i} className="block whitespace-pre">
            {m ? (
              <>
                <span className="text-white/35">{m[1]}</span>
                <span className="text-sky-300">{m[2]}</span>
                {m[3]}
              </>
            ) : (
              line
            )}
          </span>
        );
      })}
    </pre>
  );
}

// ---------- redrawn results (numbers from the write-ups and captures) ----------

// Failed SSH logins per minute, 25 Nov 2026 (Splunk timechart span=1m, 148 events).
const PER_MIN = [
  { t: "12:58", n: 5 },
  { t: "12:59", n: 20 },
  { t: "13:00", n: 0 },
  { t: "13:01", n: 0 },
  { t: "13:02", n: 13 },
  { t: "13:03", n: 13 },
  { t: "13:04", n: 15 },
  { t: "13:05", n: 13 },
  { t: "13:06", n: 15 },
  { t: "13:07", n: 16 },
  { t: "13:08", n: 15 },
  { t: "13:09", n: 14 },
  { t: "13:10", n: 9 },
  { t: "13:11", n: 0 },
];

function BruteForceViz() {
  const max = 20;
  return (
    <div className="grid gap-4 sm:grid-cols-[1.3fr_1fr] [&>*]:min-w-0">
      <div>
        <p className="mb-2 font-mono text-[0.62rem] text-white/45">Failed password / minute</p>
        <div className="relative flex h-32 items-end gap-[3px] border-b border-white/15">
          {PER_MIN.map((b, i) => (
            <div key={b.t} className="group relative flex h-full flex-1 items-end">
              <motion.div
                className={`w-full rounded-t-[2px] ${b.t === "13:10" ? "bg-accent" : "bg-violet-400/70"}`}
                initial={{ height: 0 }}
                animate={{ height: `${(b.n / max) * 100}%` }}
                transition={{ duration: 0.6, ease, delay: 0.15 + i * 0.04 }}
              />
              <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 font-mono text-[0.58rem] text-white opacity-0 transition-opacity group-hover:opacity-100">
                {b.n}
              </span>
            </div>
          ))}
          <span className="absolute -top-1 right-0 rounded bg-accent/90 px-1 font-mono text-[0.55rem] text-white">13:10 password found</span>
        </div>
        <div className="mt-1 flex justify-between font-mono text-[0.55rem] text-white/35">
          <span>12:58</span>
          <span>13:11</span>
        </div>
      </div>
      <div className="grid content-start gap-2 font-mono text-[0.68rem]">
        <p className="text-white/45">stats count by src_ip, user</p>
        <div className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 rounded-md border border-white/10 p-2.5">
          <span className="text-white">192.168.233.128 · testuser</span>
          <span className="text-accent">152</span>
          <span className="text-white/50">normal host</span>
          <span className="text-white/50">2</span>
        </div>
        <div className="rounded-md border border-accent/50 bg-accent/10 p-2.5 text-white/85">
          <span className="text-accent">Accepted password</span> 13:10:29
          <br />
          testuser ← 192.168.233.128
        </div>
      </div>
    </div>
  );
}

const PS_EVENTS = [
  { t: "06:38:58.736", code: "1", d: "powershell.exe -EncodedCommand (child of powershell.exe)" },
  { t: "06:38:58.803", code: "11", d: "__PSScriptPolicyTest_*.ps1, PowerShell housekeeping" },
  { t: "06:38:58.897", code: "4104", d: 'Decoded: Invoke-WebRequest ".../update.ps1" -OutFile "$env:TEMP\\update.ps1"', side: true },
  { t: "06:38:59.025", code: "11", d: "%TEMP%\\update.ps1 created" },
  { t: "06:39:00.943", code: "3", d: "Connection to 192.168.233.128:8080" },
];

function PowerShellViz() {
  return (
    <div>
      <p className="mb-2 font-mono text-[0.62rem] text-white/45">
        Same ProcessGuid <span className="text-white/70">{"{078c9744-1a00-6b0d-d805-000000000600}"}</span>
      </p>
      <ol className="relative grid gap-2 border-l border-white/15 pl-4">
        {PS_EVENTS.map((e, i) => (
          <motion.li
            key={e.t}
            className="relative"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, ease, delay: 0.1 + i * 0.09 }}
          >
            <span className={`absolute top-1.5 -left-[1.31rem] h-2 w-2 rounded-full ${e.side ? "border border-sky-300 bg-[#0f1217]" : "bg-accent"}`} />
            <div className="flex flex-wrap items-baseline gap-x-2 font-mono text-[0.66rem]">
              <span className="text-white/40">{e.t}</span>
              <span className={`rounded px-1 ${e.side ? "bg-sky-300/15 text-sky-300" : "bg-white/10 text-white/80"}`}>
                {e.side ? "PS 4104" : `Sysmon ${e.code}`}
              </span>
            </div>
            <p className="mt-0.5 font-mono text-[0.7rem] break-all text-white/80">{e.d}</p>
          </motion.li>
        ))}
      </ol>
      <p className="mt-3 font-mono text-[0.6rem] text-white/40">4104 has no ProcessGuid; tied in by host, time, URL and output path</p>
    </div>
  );
}

const HFS_CHAIN = [
  { t: "22:46", d: "HFS.exe → cmd.exe · FTP fetch of stager (blocked by Defender)" },
  { t: "22:50", d: "HFS.exe → cmd.exe /c whoami · user dhio" },
  { t: "22:51", d: "HFS.exe → cmd.exe /c notepad → notepad.exe" },
  { t: "22:56", d: "HFS.exe → cmd.exe /c reg add …\\Run\\LabPersistence" },
  { t: "22:56", d: "Sysmon 13 · Run\\LabPersistence = notepad.exe" },
  { t: "22:58", d: "explorer.exe → notepad.exe on re-logon · autorun proven" },
];

function HfsViz() {
  return (
    <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
      <ol className="grid gap-1.5">
        {HFS_CHAIN.map((c, i) => (
          <motion.li
            key={c.t + c.d}
            className="grid grid-cols-[2.6rem_1fr] gap-2 font-mono text-[0.66rem]"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, ease, delay: 0.1 + i * 0.08 }}
          >
            <span className="text-white/40">{c.t}</span>
            <span className={i === HFS_CHAIN.length - 1 ? "text-accent" : "text-white/80"}>{c.d}</span>
          </motion.li>
        ))}
      </ol>
      <div className="grid content-start gap-2 font-mono text-[0.68rem]">
        <p className="text-white/45">correlation, after tuning</p>
        <div className="grid grid-cols-2 gap-2">
          <Metric label="hfs_shells" value={5} />
          <Metric label="runkey_writes" value={1} was={5} />
        </div>
        <p className="text-[0.62rem] leading-snug text-white/45">host DESKTOP-EIH0DSP · user dhio. Edge AutoLaunch and sihost were the 4 noisy writes.</p>
      </div>
    </div>
  );
}

function Metric({ label, value, was }: { label: string; value: number; was?: number }) {
  return (
    <div className="rounded-md border border-white/10 p-2.5">
      <p className="text-[0.58rem] text-white/45">{label}</p>
      <p className="mt-1 text-2xl text-white">
        {value}
        {was !== undefined && <span className="ml-2 text-[0.7rem] text-white/35 line-through">{was}</span>}
      </p>
    </div>
  );
}
