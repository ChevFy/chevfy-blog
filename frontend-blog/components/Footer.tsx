import Link from "next/link";

const NAV_LINKS = [
  { href: "/blog", label: "บทความ" },
  { href: "/tags", label: "แท็ก" },
  { href: "/design-system", label: "Design System" },
];

const CURRENT_YEAR = 2026;

export function Footer() {
  const year = CURRENT_YEAR;

  return (
    <footer className="bg-[#2E2926] dark:bg-[#0F0D0C] transition-colors duration-300">
      {/* Links row */}
      <div className="max-w-5xl mx-auto px-6 pt-12 pb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 grid grid-cols-2 gap-0.5">
            <div className="rounded-sm bg-blue-400" />
            <div className="rounded-sm bg-yellow-400" />
            <div className="rounded-sm bg-green-400" />
            <div className="rounded-sm bg-orange-400" />
          </div>
          <span className="font-bold text-sm text-[#F5F3F2]">chevfy</span>
        </div>

        <nav className="flex items-center gap-5">
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="text-xs text-[#F5F3F2]/50 hover:text-[#F5F3F2] transition-colors duration-200"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>

      {/* Oversized type strip — follows DESIGN.md footer signature */}
      <div className="overflow-hidden px-4 pb-2">
        <p className="text-[22vw] font-black text-white/[0.04] leading-none select-none whitespace-nowrap">
          chevfy
        </p>
      </div>

      {/* Copyright */}
      <div className="max-w-5xl mx-auto px-6 pb-6">
        <p className="text-[11px] text-[#F5F3F2]/30">
          © {year} ChevFy — เขียนไว้ เพื่อไม่ให้ลืม
        </p>
      </div>
    </footer>
  );
}
