"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { login } from "@/lib/admin-auth";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const rawFrom = params.get("from") || "/admin";
  const from =
    rawFrom.startsWith("/") && !rawFrom.startsWith("//") ? rawFrom : "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    const result = await login(email, password);
    if (result.ok) {
      router.replace(from);
      router.refresh();
    } else {
      setError("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
      setSubmitting(false);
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
              อีเมล
            </span>
            <input
              type="email"
              value={email}
              autoComplete="email"
              required
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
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
              required
              onChange={(e) => {
                setPassword(e.target.value);
                setError(null);
              }}
              className="h-10 rounded-lg border border-[#2E2926]/15 dark:border-[#F5F3F2]/15 bg-transparent px-3 text-sm text-[#2E2926] dark:text-[#F5F3F2] outline-none focus:border-[#2E2926]/50 dark:focus:border-[#F5F3F2]/50 transition-colors"
            />
          </label>

          {error && (
            <p className="text-xs text-red-500">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-10 rounded-full bg-[#2E2926] dark:bg-[#F5F3F2] text-white dark:text-[#2E2926] text-sm font-medium hover:opacity-90 active:translate-y-px disabled:opacity-50 disabled:pointer-events-none transition-all duration-300 mt-2"
          >
            {submitting ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
        </form>
      </div>
    </div>
  );
}
