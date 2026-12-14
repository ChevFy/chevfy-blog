import { describe, it, expect, beforeEach, vi } from "vitest";

const signInWithPassword = vi.fn();
const signOut = vi.fn();
const createClientMock = vi.fn(() => ({
  auth: {
    signInWithPassword,
    signOut,
  },
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => createClientMock(),
}));

import { login, logout } from "@/lib/admin-auth";

beforeEach(() => {
  vi.clearAllMocks();
  createClientMock.mockReturnValue({
    auth: {
      signInWithPassword,
      signOut,
    },
  });
});

describe("login", () => {
  it("calls Supabase signInWithPassword with trimmed email and returns ok on success", async () => {
    signInWithPassword.mockResolvedValue({ data: { session: {} }, error: null });

    const res = await login("  admin@example.com  ", "secret123");

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "admin@example.com",
      password: "secret123",
    });
    expect(res).toEqual({ ok: true });
  });

  it("returns ok: false with error message when Supabase rejects credentials", async () => {
    signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { message: "Invalid login credentials" },
    });

    const res = await login("admin@example.com", "wrong");

    expect(res).toEqual({ ok: false, error: "Invalid login credentials" });
  });

  it("returns ok: false when Supabase client is not configured", async () => {
    createClientMock.mockImplementation(() => {
      throw new Error("Supabase env missing");
    });

    const res = await login("admin@example.com", "secret123");

    expect(res).toEqual({ ok: false, error: "Supabase env missing" });
  });
});

describe("logout", () => {
  it("calls Supabase signOut", async () => {
    signOut.mockResolvedValue({ error: null });

    await logout();

    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("does not throw if Supabase client is not configured", async () => {
    createClientMock.mockImplementation(() => {
      throw new Error("Supabase env missing");
    });

    await expect(logout()).resolves.toBeUndefined();
  });
});
