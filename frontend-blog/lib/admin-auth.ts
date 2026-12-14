"use client";

/**
 * Frontend-only mock auth. Stand-in for PLAN.md's JWT-in-httpOnly-cookie flow.
 *
 * Real backend: POST /auth/login sets an httpOnly cookie the browser can't
 * read, and `middleware.ts` just checks the cookie exists. Here we fake it by
 * setting a readable cookie + localStorage flag. Swap `login()` for a fetch to
 * `/auth/login` when the backend lands; middleware stays as-is.
 */

export const AUTH_COOKIE = "admin_token";

// Demo credentials (matches PLAN.md ADMIN_USERNAME=admin). Replace with a real
// bcrypt check on the backend — never trust client-side credentials in prod.
const DEMO_USERNAME = "admin";
const DEMO_PASSWORD = "chevfy2026";

export function login(username: string, password: string): boolean {
  if (username === DEMO_USERNAME && password === DEMO_PASSWORD) {
    const token = btoa(`${username}:${Date.now()}`);
    // 1-day expiry, mirrors JWT_EXPIRY_HOURS=24
    document.cookie = `${AUTH_COOKIE}=${token}; path=/; max-age=86400; SameSite=Strict`;
    window.localStorage.setItem(AUTH_COOKIE, token);
    return true;
  }
  return false;
}

export function logout() {
  document.cookie = `${AUTH_COOKIE}=; path=/; max-age=0; SameSite=Strict`;
  window.localStorage.removeItem(AUTH_COOKIE);
}

export function isLoggedIn(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split("; ")
    .some((c) => c.startsWith(`${AUTH_COOKIE}=`) && c.length > AUTH_COOKIE.length + 1);
}
