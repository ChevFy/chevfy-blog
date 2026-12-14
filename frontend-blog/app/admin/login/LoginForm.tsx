"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { login } from "@/lib/admin-auth";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const from = params.get("from") || "/admin";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (login(username, password)) {
      router.replace(from);
    } else {
      setError(true);
    }
  }

  return (
    <div className="w-full max-w-sm">
      {/* Logo */}
      <div className="flex items-center gap-2 mb-8">
        <div className="w-7 h-7 grid grid-cols-2 gap-0.5">
          <div className="rounded-sm bg-blue-400" />
          <div className="rounded-sm bg-yellow-400" />
          <div className="rounded-sm bg-green-400" />
          <div className="rounded-sm bg-orange-400" />
        </div>
        <span className="font-bold text-base text-[#2E2926] dark:text-[#F5F3F2] tracking-tight">
          chevfy <span className="text-[#2E2926]/40 dark:text-[#F5F3F2]/40 font-normal">admin</span>
        </span>
      </div>

      <div className="rounded-2xl border border-black/6 dark:border-white/6 bg-white dark:bg-[#211E1B] p-7 shadow-[0_8px_32px_rgba(46,41,38,0.06)]">
        <h1 className="text-xl font-black text-[#2E2926] dark:text-[#F5F3F2] mb-1">
          เข้าสู่ระบบ
        </h1>
        <p className="text-sm text-[#2E2926]/60 dark:text-[#F5F3F2]/60 mb-6">
          สำหรับผู้ดูแลเท่านั้น
        </p>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#2E2926]/70 dark:text-[#F5F3F2]/70">
              ชื่อผู้ใช้
            </span>
            <input
              type="text"
              value={username}
              autoComplete="username"
              onChange={(e) => {
                setUsername(e.target.value);
                setError(false);
              }}
              className="h-10 rounded-lg border border-[#2E2926]/15 dark:border-[#F5F3F2]/15 bg-transparent px-3 text-sm text-[#2E2926] dark:text-[#F5F3F2] outline-none focus:border-[#2E2926]/50 dark:focus:border-[#F5F3F2]/50 transition-colors"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#2E2926]/70 dark:text-[#F5F3F2]/70">
              รหัสผ่าน
            </span>
            <input
              type="password"
              value={password}
              autoComplete="current-password"
              onChange={(e) => {
                setPassword(e.target.value);
                setError(false);
              }}
              className="h-10 rounded-lg border border-[#2E2926]/15 dark:border-[#F5F3F2]/15 bg-transparent px-3 text-sm text-[#2E2926] dark:text-[#F5F3F2] outline-none focus:border-[#2E2926]/50 dark:focus:border-[#F5F3F2]/50 transition-colors"
            />
          </label>

          {error && (
            <p className="text-xs text-red-500">ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง</p>
          )}

          <button
            type="submit"
            className="h-10 rounded-full bg-[#2E2926] dark:bg-[#F5F3F2] text-white dark:text-[#2E2926] text-sm font-medium hover:opacity-90 active:translate-y-px transition-all duration-300 mt-2"
          >
            เข้าสู่ระบบ
          </button>
        </form>
      </div>

      <p className="text-[11px] text-[#2E2926]/35 dark:text-[#F5F3F2]/35 mt-4 text-center">
        เดโม: admin / chevfy2026
      </p>
    </div>
  );
}
