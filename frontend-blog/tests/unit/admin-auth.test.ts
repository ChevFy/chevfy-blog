import { describe, it, expect, beforeEach } from "vitest";
import { login, logout, isLoggedIn, AUTH_COOKIE } from "@/lib/admin-auth";

beforeEach(() => {
  // clear any auth cookie between tests
  document.cookie = `${AUTH_COOKIE}=; path=/; max-age=0`;
  window.localStorage.clear();
});

describe("login", () => {
  it("accepts the demo credentials and sets the auth cookie", () => {
    expect(login("admin", "chevfy2026")).toBe(true);
    expect(isLoggedIn()).toBe(true);
    expect(document.cookie).toContain(`${AUTH_COOKIE}=`);
  });

  it("rejects a wrong password", () => {
    expect(login("admin", "wrong")).toBe(false);
    expect(isLoggedIn()).toBe(false);
  });

  it("rejects an unknown username", () => {
    expect(login("root", "chevfy2026")).toBe(false);
    expect(isLoggedIn()).toBe(false);
  });
});

describe("logout", () => {
  it("clears the cookie so the user is no longer logged in", () => {
    login("admin", "chevfy2026");
    expect(isLoggedIn()).toBe(true);

    logout();
    expect(isLoggedIn()).toBe(false);
  });
});

describe("isLoggedIn", () => {
  it("is false with no cookie set", () => {
    expect(isLoggedIn()).toBe(false);
  });
});
