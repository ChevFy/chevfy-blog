"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Moon, Sun, Menu, X } from "lucide-react";

function subscribeToDarkClass(cb: () => void) {
  const observer = new MutationObserver(cb);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function ThemeToggle() {
  const dark = useSyncExternalStore(
    subscribeToDarkClass,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );

  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  }

  return (
    <button
      onClick={toggle}
      aria-label={dark ? "เปลี่ยนเป็น light mode" : "เปลี่ยนเป็น dark mode"}
      className="w-8 h-8 rounded-full flex items-center justify-center text-[#2E2926]/50 dark:text-[#F5F3F2]/50 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] border border-[#2E2926]/12 dark:border-[#F5F3F2]/12 hover:border-[#2E2926]/30 dark:hover:border-[#F5F3F2]/30 transition-all duration-300 flex-shrink-0"
    >
      {dark ? <Sun size={14} /> : <Moon size={14} />}
    </button>
  );
}

const NAV_LINKS = [
  { href: "/blog", label: "บทความ" },
  { href: "/tags", label: "แท็ก" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 12);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // close menu on route change / resize
  useEffect(() => {
    function onResize() {
      if (window.innerWidth >= 640) setMenuOpen(false);
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-500 ${
        scrolled
          ? "bg-[#F5F3F2]/90 dark:bg-[#1A1816]/90 backdrop-blur-md shadow-[0_1px_0_0_rgba(46,41,38,0.06)] dark:shadow-[0_1px_0_0_rgba(245,243,242,0.06)]"
          : "bg-[#F5F3F2] dark:bg-[#1A1816]"
      }`}
    >
      <nav className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-2 group"
          aria-label="chevfy — กลับหน้าหลัก"
        >
          <div className="w-6 h-6 grid grid-cols-2 gap-0.5 transition-transform duration-300 group-hover:rotate-12">
            <div className="rounded-sm bg-blue-400" />
            <div className="rounded-sm bg-yellow-400" />
            <div className="rounded-sm bg-green-400" />
            <div className="rounded-sm bg-orange-400" />
          </div>
          <span className="font-bold text-sm text-[#2E2926] dark:text-[#F5F3F2] tracking-tight">
            chevfy
          </span>
        </Link>

        {/* Desktop nav */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-5">
            {NAV_LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] transition-colors duration-200"
              >
                {label}
              </Link>
            ))}
          </div>

          <ThemeToggle />

          {/* Mobile hamburger */}
          <button
            className="sm:hidden w-8 h-8 rounded-full flex items-center justify-center text-[#2E2926]/60 dark:text-[#F5F3F2]/60 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] transition-colors duration-200"
            aria-label={menuOpen ? "ปิดเมนู" : "เปิดเมนู"}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </nav>

      {/* Mobile dropdown */}
      {menuOpen && (
        <div className="sm:hidden border-t border-[#2E2926]/8 dark:border-[#F5F3F2]/8 bg-[#F5F3F2] dark:bg-[#1A1816] px-6 py-3 flex flex-col gap-1">
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMenuOpen(false)}
              className="text-sm text-[#2E2926]/70 dark:text-[#F5F3F2]/70 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] py-2 transition-colors duration-200"
            >
              {label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
