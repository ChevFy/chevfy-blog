"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { logout } from "@/lib/admin-auth";

export function AdminHeader() {
  const router = useRouter();

  async function onLogout() {
    await logout();
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-50 bg-[#F5F3F2]/90 dark:bg-[#1A1816]/90 backdrop-blur-md shadow-[0_1px_0_0_rgba(46,41,38,0.06)] dark:shadow-[0_1px_0_0_rgba(245,243,242,0.06)]">
      <nav className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
        <Link href="/admin" className="flex items-center gap-2 group" aria-label="แผงควบคุม">
          <div className="w-6 h-6 grid grid-cols-2 gap-0.5 transition-transform duration-300 group-hover:rotate-12">
            <div className="rounded-sm bg-blue-400" />
            <div className="rounded-sm bg-yellow-400" />
            <div className="rounded-sm bg-green-400" />
            <div className="rounded-sm bg-orange-400" />
          </div>
          <span className="font-bold text-sm text-[#2E2926] dark:text-[#F5F3F2] tracking-tight">
            chevfy <span className="text-[#2E2926]/40 dark:text-[#F5F3F2]/40 font-normal">admin</span>
          </span>
        </Link>

        <div className="flex items-center gap-4">
          <Link
            href="/"
            target="_blank"
            className="text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] transition-colors duration-200"
          >
            ดูเว็บไซต์
          </Link>
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60 hover:text-[#2E2926] dark:hover:text-[#F5F3F2] border border-[#2E2926]/12 dark:border-[#F5F3F2]/12 hover:border-[#2E2926]/30 dark:hover:border-[#F5F3F2]/30 rounded-full px-3 py-1.5 transition-all duration-300"
          >
            <LogOut size={13} />
            ออกจากระบบ
          </button>
        </div>
      </nav>
    </header>
  );
}
