"use client";

import { useEffect, useState } from "react";

// ─── Theme Toggle ────────────────────────────────────────────────────────────

function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("ds-theme");
    if (stored === "dark") {
      document.documentElement.classList.add("dark");
      setDark(true);
    }
  }, []);

  function toggle() {
    const html = document.documentElement;
    const next = !dark;
    html.classList.toggle("dark", next);
    localStorage.setItem("ds-theme", next ? "dark" : "light");
    setDark(next);
  }

  return (
    <button
      onClick={toggle}
      aria-label="Toggle dark mode"
      className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:border-white/40 transition-all duration-300 text-sm"
    >
      {dark ? "☀" : "◑"}
    </button>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="py-16 border-b border-black/8 dark:border-white/8">
      <h2 className="text-xs font-semibold tracking-widest uppercase text-black/40 dark:text-white/40 mb-10">
        {title}
      </h2>
      {children}
    </section>
  );
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-sm font-semibold text-[#2E2926] dark:text-[#F5F3F2] mb-4">{children}</h3>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] text-black/40 dark:text-white/30 mt-2 font-mono">{children}</p>
  );
}

// ─── Color Swatches ──────────────────────────────────────────────────────────

const COLORS = [
  { name: "warm-sand", hex: "#F5F3F2", usage: "Hero, card sections bg" },
  { name: "white", hex: "#FFFFFF", usage: "Body / feature sections" },
  { name: "dark-brown", hex: "#2E2926", usage: "Security panel, CTAs, text" },
  { name: "scrim", hex: "rgba(46,41,38,0.18)", usage: "Mobile nav overlay" },
  { name: "card-blue", hex: "#D6E8F0", usage: "Careers card" },
  { name: "card-yellow", hex: "#F5EDD6", usage: "Careers card" },
  { name: "card-green", hex: "#D6EDD6", usage: "Careers card" },
  { name: "card-slate", hex: "#D6DFF0", usage: "Careers card" },
];

// ─── Typography Scale ─────────────────────────────────────────────────────────

const TYPE_SCALE = [
  { label: "Display / Hero", size: "clamp(2.5rem, 6vw, 5rem)", weight: "700", sample: "The work finds itself." },
  { label: "Heading XL", size: "clamp(1.75rem, 3.5vw, 3rem)", weight: "700", sample: "Meet Sym" },
  { label: "Heading L", size: "clamp(1.25rem, 2.5vw, 2rem)", weight: "600", sample: "Sym does the work" },
  { label: "Body", size: "1rem", weight: "400", sample: "Work comes at you from everywhere." },
  { label: "Small / Meta", size: "0.75rem", weight: "400", sample: "Engineering · Seattle HQ · Full time" },
  { label: "Label / Tag", size: "0.6875rem", weight: "500", sample: "CAREERS  ·  ON-SITE" },
];

// ─── Easing Demo ─────────────────────────────────────────────────────────────

function EasingDemo({ name, curve, uses }: { name: string; curve: string; uses: number }) {
  const [playing, setPlaying] = useState(false);

  function replay() {
    setPlaying(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setPlaying(true)));
  }

  return (
    <div className="border border-black/8 dark:border-white/8 rounded-2xl p-6 bg-white dark:bg-[#211E1B]">
      <div className="h-14 relative mb-4 overflow-hidden">
        <div
          key={playing ? "play" : "idle"}
          className="w-10 h-10 rounded-full bg-[#2E2926] dark:bg-[#F5F3F2] absolute top-2"
          style={{
            animation: playing ? `sym-slide 1200ms ${curve} forwards` : "none",
            left: playing ? undefined : "0px",
          }}
        />
      </div>
      <style>{`
        @keyframes sym-slide {
          from { left: 0px; }
          to   { left: calc(100% - 2.5rem); }
        }
      `}</style>
      <p className="font-semibold text-sm text-[#2E2926] dark:text-[#F5F3F2]">{name}</p>
      <p className="text-xs font-mono text-black/40 dark:text-white/40 mt-0.5 break-all">{curve}</p>
      <p className="text-xs text-black/30 dark:text-white/30 mt-0.5">{uses} uses on homepage</p>
      <button
        onClick={replay}
        className="mt-3 text-xs text-[#2E2926] dark:text-[#F5F3F2] border border-[#2E2926]/20 dark:border-white/20 rounded-full px-3 py-1 hover:bg-[#2E2926] dark:hover:bg-[#F5F3F2] hover:text-white dark:hover:text-[#2E2926] transition-colors duration-300"
      >
        Replay
      </button>
    </div>
  );
}

// ─── Components ───────────────────────────────────────────────────────────────

function SymButton({ variant = "primary", children }: { variant?: "primary" | "ghost"; children: React.ReactNode }) {
  const base = "inline-flex items-center justify-center rounded-full text-sm font-medium px-5 py-2.5 transition-all duration-300 cursor-pointer";
  const styles = {
    primary: `${base} bg-[#2E2926] dark:bg-[#F5F3F2] text-white dark:text-[#2E2926] hover:opacity-80`,
    ghost: `${base} border border-[#2E2926]/20 dark:border-[#F5F3F2]/20 text-[#2E2926] dark:text-[#F5F3F2] hover:bg-[#2E2926] dark:hover:bg-[#F5F3F2] hover:text-white dark:hover:text-[#2E2926]`,
  };
  return <button className={styles[variant]}>{children}</button>;
}

function TagPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#2E2926]/20 dark:border-[#F5F3F2]/20 text-[11px] font-medium text-[#2E2926] dark:text-[#F5F3F2] px-3 py-1 tracking-wide">
      {children}
    </span>
  );
}

function SectionCard({ bg, darkBg, children }: { bg: string; darkBg: string; children: React.ReactNode }) {
  return (
    <div
      className="rounded-2xl p-6 text-[#2E2926] dark:text-[#F5F3F2] transition-colors duration-300"
      style={{ backgroundColor: bg }}
    >
      <style>{`.dark .pastel-card-${bg.replace('#', '')} { background-color: ${darkBg}; }`}</style>
      {children}
    </div>
  );
}

function JobRow({ role, meta }: { role: string; meta: string }) {
  return (
    <div className="flex items-center justify-between py-4 border-b border-black/8 dark:border-white/8 group cursor-pointer">
      <div>
        <p className="font-semibold text-[#2E2926] dark:text-[#F5F3F2] text-sm">{role}</p>
        <p className="text-xs text-black/40 dark:text-white/40 mt-0.5">{meta}</p>
      </div>
      <span className="w-7 h-7 rounded-full border border-black/10 dark:border-white/10 flex items-center justify-center text-black/40 dark:text-white/40 text-xs group-hover:bg-[#2E2926] dark:group-hover:bg-[#F5F3F2] group-hover:text-white dark:group-hover:text-[#2E2926] group-hover:border-transparent transition-all duration-300">
        ↗
      </span>
    </div>
  );
}

function NavDemo() {
  return (
    <nav className="flex items-center justify-between px-6 py-4 bg-[#F5F3F2] dark:bg-[#1A1816] rounded-2xl border border-black/5 dark:border-white/5">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 grid grid-cols-2 gap-0.5">
            <div className="rounded-sm bg-blue-400" />
            <div className="rounded-sm bg-yellow-400" />
            <div className="rounded-sm bg-green-400" />
            <div className="rounded-sm bg-orange-400" />
          </div>
          <span className="font-semibold text-sm text-[#2E2926] dark:text-[#F5F3F2]">Symmetry</span>
        </div>
        <div className="flex items-center gap-5 text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60">
          <span className="hover:text-[#2E2926] dark:hover:text-[#F5F3F2] transition-colors cursor-pointer">Product</span>
          <span className="hover:text-[#2E2926] dark:hover:text-[#F5F3F2] transition-colors cursor-pointer">Integrations</span>
          <span className="hover:text-[#2E2926] dark:hover:text-[#F5F3F2] transition-colors cursor-pointer">Security</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <SymButton variant="ghost">Book a demo</SymButton>
        <SymButton variant="primary">Get early access</SymButton>
      </div>
    </nav>
  );
}

// ─── Stagger Demo ─────────────────────────────────────────────────────────────

function StaggerDemo() {
  const [key, setKey] = useState(0);
  const items = ["Applied AI Engineer", "Senior Full Stack", "Product Designer", "ML Engineer"];

  return (
    <div className="border border-black/8 dark:border-white/8 rounded-2xl p-6 bg-white dark:bg-[#211E1B]">
      <p className="text-sm font-semibold text-[#2E2926] dark:text-[#F5F3F2] mb-1">Stagger — 80ms delta</p>
      <p className="text-xs text-black/40 dark:text-white/40 mb-4 font-mono">delay: n × 80ms, ease: cubic-bezier(0.16, 1, 0.3, 1)</p>
      <div key={key} className="space-y-2">
        {items.map((item, i) => (
          <div
            key={item}
            className="rounded-lg bg-[#F5F3F2] dark:bg-[#2A2522] px-4 py-2.5 text-sm text-[#2E2926] dark:text-[#F5F3F2]"
            style={{ animation: `sym-enter 1050ms cubic-bezier(0.16, 1, 0.3, 1) ${i * 80}ms both` }}
          >
            {item}
          </div>
        ))}
      </div>
      <style>{`
        @keyframes sym-enter {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      <button
        onClick={() => setKey(k => k + 1)}
        className="mt-4 text-xs text-[#2E2926] dark:text-[#F5F3F2] border border-[#2E2926]/20 dark:border-white/20 rounded-full px-3 py-1 hover:bg-[#2E2926] dark:hover:bg-[#F5F3F2] hover:text-white dark:hover:text-[#2E2926] transition-colors duration-300"
      >
        Replay
      </button>
    </div>
  );
}

// ─── Section Rhythm ───────────────────────────────────────────────────────────

function SectionRhythm() {
  const bands = [
    { label: "Hero", bg: "#F5F3F2", dark: "#1A1816" },
    { label: "Spacer", bg: "#FFFFFF", dark: "#211E1B" },
    { label: "Meet Sym (card)", bg: "#F5F3F2", dark: "#1A1816" },
    { label: "Feature 1", bg: "#FFFFFF", dark: "#211E1B" },
    { label: "Feature 2", bg: "#FFFFFF", dark: "#211E1B" },
    { label: "Integrations (card)", bg: "#F5F3F2", dark: "#1A1816" },
    { label: "Testimonials", bg: "#FFFFFF", dark: "#211E1B" },
    { label: "Multiplayer (card)", bg: "#F5F3F2", dark: "#1A1816" },
    { label: "Security", bg: "#2E2926", dark: "#0F0D0C" },
    { label: "CTA + Footer", bg: "#FFFFFF", dark: "#211E1B" },
  ];

  return (
    <div className="border border-black/8 dark:border-white/8 rounded-2xl overflow-hidden">
      {bands.map((b) => (
        <div
          key={b.label}
          className="flex items-center gap-4 px-5 py-3 text-sm"
          style={{ backgroundColor: b.bg }}
        >
          <div className="w-3 h-3 rounded-sm border border-black/10 flex-shrink-0" style={{ backgroundColor: b.bg }} />
          <span style={{ color: b.bg === "#2E2926" ? "#F5F3F2" : "#2E2926" }}>{b.label}</span>
          <span className="ml-auto font-mono text-[11px]" style={{ color: b.bg === "#2E2926" ? "rgba(245,243,242,0.4)" : "rgba(46,41,38,0.3)" }}>
            {b.bg}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function DesignSystemPage() {
  return (
    <main className="min-h-screen bg-[#F5F3F2] dark:bg-[#1A1816] transition-colors duration-300">

      {/* Sticky header */}
      <div className="bg-[#2E2926] dark:bg-[#0F0D0C] px-8 py-16 relative transition-colors duration-300">
        <div className="absolute top-5 right-6">
          <ThemeToggle />
        </div>
        <TagPill>Design System</TagPill>
        <h1 className="mt-4 text-4xl font-bold leading-tight text-white">
          Symmetry AI — Design Reference
        </h1>
        <p className="mt-3 text-white/50 text-sm max-w-xl">
          Reverse-engineered from getsymmetry.com via awwwards MCP. Stack: Next.js App Router · Framer Motion · CSS Modules. Source: DESIGN.md.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          {["Next.js App Router", "Framer Motion", "CSS Modules", "Vercel"].map(t => (
            <span key={t} className="text-[11px] border border-white/20 rounded-full px-3 py-1 text-white/60">{t}</span>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-8">

        {/* Colors */}
        <Section title="Color Palette">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {COLORS.map(c => (
              <div key={c.name}>
                <div className="h-20 rounded-xl border border-black/8 dark:border-white/8" style={{ backgroundColor: c.hex }} />
                <p className="text-sm font-medium text-[#2E2926] dark:text-[#F5F3F2] mt-2">{c.name}</p>
                <p className="text-[11px] font-mono text-black/40 dark:text-white/40">{c.hex}</p>
                <p className="text-[11px] text-black/30 dark:text-white/30">{c.usage}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* Typography */}
        <Section title="Typography Scale">
          <div className="space-y-6">
            {TYPE_SCALE.map(t => (
              <div key={t.label} className="flex items-baseline gap-6 py-4 border-b border-black/5 dark:border-white/5">
                <div className="w-28 flex-shrink-0">
                  <p className="text-[11px] font-semibold text-black/40 dark:text-white/40 uppercase tracking-widest">{t.label}</p>
                  <p className="text-[10px] font-mono text-black/30 dark:text-white/30 mt-1">{t.size} / {t.weight}w</p>
                </div>
                <p className="text-[#2E2926] dark:text-[#F5F3F2] leading-tight" style={{ fontSize: t.size, fontWeight: t.weight }}>
                  {t.sample}
                </p>
              </div>
            ))}
          </div>
        </Section>

        {/* Motion Easing */}
        <Section title="Motion — Easing">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <EasingDemo name="Primary (×98)" curve="cubic-bezier(0.16, 1, 0.3, 1)" uses={98} />
            <EasingDemo name="Soft (×2)" curve="cubic-bezier(0.22, 1, 0.36, 1)" uses={2} />
            <EasingDemo name="Ease-in-out (×1)" curve="cubic-bezier(0.45, 0, 0.2, 1)" uses={1} />
          </div>
          <div className="bg-white dark:bg-[#211E1B] rounded-2xl p-6 border border-black/8 dark:border-white/8 transition-colors duration-300">
            <p className="text-sm font-semibold text-[#2E2926] dark:text-[#F5F3F2] mb-3">Duration Scale</p>
            <div className="grid grid-cols-4 gap-4">
              {[
                { label: "Fast", val: "600ms", token: "--dur-fast" },
                { label: "Base (p25)", val: "1050ms", token: "--dur-base" },
                { label: "Mid (median)", val: "1200ms", token: "--dur-mid" },
                { label: "Slow (p75)", val: "3600ms", token: "--dur-slow" },
              ].map(d => (
                <div key={d.label}>
                  <div
                    className="h-1.5 rounded-full bg-[#2E2926]/15 dark:bg-[#F5F3F2]/15 mb-2"
                    style={{ width: `${Math.min(100, (parseInt(d.val) / 3600) * 100)}%` }}
                  />
                  <p className="text-sm font-semibold text-[#2E2926] dark:text-[#F5F3F2]">{d.val}</p>
                  <p className="text-[11px] text-black/40 dark:text-white/40">{d.label}</p>
                  <p className="text-[10px] font-mono text-black/30 dark:text-white/30 mt-0.5">{d.token}</p>
                </div>
              ))}
            </div>
          </div>
        </Section>

        {/* Motion Stagger */}
        <Section title="Motion — Stagger Choreography">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <StaggerDemo />
            <div className="border border-black/8 dark:border-white/8 rounded-2xl p-6 bg-white dark:bg-[#211E1B] transition-colors duration-300">
              <p className="text-sm font-semibold text-[#2E2926] dark:text-[#F5F3F2] mb-4">Stagger Groups (homepage)</p>
              <div className="space-y-3">
                {[
                  { label: "Card grid siblings", delta: "80ms", count: "16+" },
                  { label: "Integration logos", delta: "80ms", count: "11+" },
                  { label: "SVG path draws", delta: "80ms", count: "13+" },
                  { label: "Narrative beat delay", delta: "2200–2260ms", count: "sequence" },
                  { label: "Footer links (careers)", delta: "60ms", count: "18+" },
                ].map(g => (
                  <div key={g.label} className="flex items-center justify-between py-2 border-b border-black/5 dark:border-white/5">
                    <span className="text-sm text-[#2E2926] dark:text-[#F5F3F2]">{g.label}</span>
                    <div className="text-right">
                      <span className="text-sm font-mono font-semibold text-[#2E2926] dark:text-[#F5F3F2]">{g.delta}</span>
                      <p className="text-[11px] text-black/30 dark:text-white/30">{g.count} items</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* Components */}
        <Section title="Components">

          {/* Buttons */}
          <div className="mb-10">
            <SubHeading>Buttons</SubHeading>
            <div className="flex flex-wrap gap-3 items-center bg-white dark:bg-[#211E1B] rounded-2xl p-6 border border-black/8 dark:border-white/8 transition-colors duration-300">
              <SymButton variant="primary">Get early access</SymButton>
              <SymButton variant="ghost">Book a demo</SymButton>
              <SymButton variant="primary">See open roles</SymButton>
            </div>
            <div className="flex gap-6 mt-3">
              <Label>Primary — bg: #2E2926, text: white, pill shape</Label>
              <Label>Ghost — border: 1px dark/20, hover fills dark</Label>
            </div>
          </div>

          {/* Tag Pills */}
          <div className="mb-10">
            <SubHeading>Tag Pills</SubHeading>
            <div className="flex flex-wrap gap-3 bg-white dark:bg-[#211E1B] rounded-2xl p-6 border border-black/8 dark:border-white/8 transition-colors duration-300">
              <TagPill>Careers</TagPill>
              <TagPill>Engineering</TagPill>
              <TagPill>Full time · On-site</TagPill>
            </div>
            <Label>border: 1px dark/20, text: 11px, rounded-full</Label>
          </div>

          {/* Nav */}
          <div className="mb-10">
            <SubHeading>Navigation</SubHeading>
            <NavDemo />
            <Label>bg: warm-sand, 4-square colorful logo, two CTA variants right-aligned</Label>
          </div>

          {/* Job List */}
          <div className="mb-10">
            <SubHeading>Job List Row</SubHeading>
            <div className="bg-white dark:bg-[#211E1B] rounded-2xl px-6 border border-black/8 dark:border-white/8 transition-colors duration-300">
              <JobRow role="Applied AI Engineer" meta="Engineering · Seattle HQ · Full time · On-site" />
              <JobRow role="Senior Full Stack Engineer" meta="Engineering · Seattle HQ · Full time · On-site" />
              <JobRow role="Senior Full Stack Engineer" meta="Engineering · India · Full time · Remote" />
            </div>
            <Label>borderless rows, arrow ↗ pill on hover fills dark</Label>
          </div>

          {/* Why-Join Cards */}
          <div className="mb-10">
            <SubHeading>Why-Join Cards (2×2 pastel grid)</SubHeading>
            <div className="grid grid-cols-2 gap-4">
              {[
                { bg: "#D6E8F0", darkBg: "#1E2D35", dot: "bg-blue-400", title: "Build the Future of Intelligent Work", body: "Redefining how humans and AI collaborate." },
                { bg: "#F5EDD6", darkBg: "#352E1E", dot: "bg-yellow-400", title: "Join a Team That's Done It Before", body: "Repeat founders and engineers who've built and scaled AI." },
                { bg: "#D6EDD6", darkBg: "#1E3522", dot: "bg-green-500", title: "Early Team, High Ownership", body: "Take ownership of critical foundational systems." },
                { bg: "#D6DFF0", darkBg: "#1E2535", dot: "bg-blue-300", title: "Solve Hard, Meaningful Problems", body: "Deep challenges in understanding and reasoning." },
              ].map(c => (
                <div key={c.title} className="rounded-2xl p-6 transition-colors duration-300" style={{ backgroundColor: c.bg }}>
                  <style>{`.dark .card-${c.bg.replace('#', '')} { background-color: ${c.darkBg}; }`}</style>
                  <div className={`w-6 h-6 rounded ${c.dot} mb-3`} />
                  <p className="font-semibold text-sm text-[#2E2926] dark:text-[#F5F3F2]">{c.title}</p>
                  <p className="text-xs text-[#2E2926]/60 dark:text-[#F5F3F2]/60 mt-2 leading-relaxed">{c.body}</p>
                </div>
              ))}
            </div>
            <Label>soft pastel bg, colored dot, bold title, muted body · rounded-2xl · no border</Label>
          </div>

          {/* Feature Card */}
          <div className="mb-10">
            <SubHeading>Feature Section Card (warm-sand)</SubHeading>
            <div className="bg-[#F5F3F2] dark:bg-[#2A2522] rounded-2xl p-8 transition-colors duration-300">
              <TagPill>Meet Sym</TagPill>
              <p className="mt-4 text-2xl font-bold text-[#2E2926] dark:text-[#F5F3F2] leading-snug">Your counterpart for work</p>
              <p className="mt-2 text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60 leading-relaxed max-w-sm">
                Work comes at you from everywhere. Sym keeps track, takes action, and closes loops — so nothing slips.
              </p>
            </div>
            <Label>bg: #F5F3F2 (warm-sand), padding generous, tag + headline + body pattern</Label>
          </div>

        </Section>

        {/* Section Rhythm */}
        <Section title="Section Rhythm — Page Architecture">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <SubHeading>Homepage (10,483px)</SubHeading>
              <SectionRhythm />
              <Label>Warm-sand → white alternation. Never two dark sections back-to-back.</Label>
            </div>
            <div>
              <SubHeading>Careers (3,207px)</SubHeading>
              <div className="border border-black/8 dark:border-white/8 rounded-2xl overflow-hidden">
                {[
                  { label: "Careers intro", bg: "#F5F3F2" },
                  { label: "Open Roles + Why Join", bg: "#FFFFFF" },
                  { label: "CTA", bg: "#FFFFFF" },
                  { label: "Footer", bg: "#FFFFFF" },
                ].map(b => (
                  <div key={b.label} className="flex items-center gap-4 px-5 py-3 text-sm border-b border-black/5 last:border-0" style={{ backgroundColor: b.bg }}>
                    <div className="w-3 h-3 rounded-sm border border-black/10" style={{ backgroundColor: b.bg }} />
                    <span className="text-[#2E2926]">{b.label}</span>
                    <span className="ml-auto font-mono text-[11px] text-black/30">{b.bg}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* Token Reference */}
        <Section title="CSS Custom Properties">
          <div className="bg-[#2E2926] dark:bg-[#0F0D0C] rounded-2xl p-6 font-mono text-sm text-white/80 leading-loose overflow-x-auto transition-colors duration-300">
            <pre>{`/* globals.css — Light + Dark */
:root {
  --sym-sand:        #F5F3F2;    /* dark: #1A1816 */
  --sym-white:       #FFFFFF;    /* dark: #211E1B */
  --sym-dark:        #2E2926;    /* dark: #F5F3F2 (inverted) */
  --sym-scrim:       rgba(46, 41, 38, 0.18);

  --sym-card-blue:   #D6E8F0;    /* dark: #1E2D35 */
  --sym-card-yellow: #F5EDD6;    /* dark: #352E1E */
  --sym-card-green:  #D6EDD6;    /* dark: #1E3522 */
  --sym-card-slate:  #D6DFF0;    /* dark: #1E2535 */

  --ease-sym:        cubic-bezier(0.16, 1, 0.3, 1);  /* ×98 */
  --ease-sym-soft:   cubic-bezier(0.22, 1, 0.36, 1); /* ×2  */

  --stagger-default: 80ms;
  --stagger-footer:  60ms;

  --dur-fast:  600ms;
  --dur-base:  1050ms;
  --dur-mid:   1200ms;
  --dur-slow:  3600ms;
}`}</pre>
          </div>
        </Section>

      </div>

      {/* Footer strip */}
      <div className="bg-[#2E2926] dark:bg-[#0F0D0C] mt-16 overflow-hidden transition-colors duration-300">
        <p className="text-[20vw] font-black text-white/5 leading-none select-none whitespace-nowrap py-4 px-8">
          Symmetry
        </p>
      </div>
    </main>
  );
}
