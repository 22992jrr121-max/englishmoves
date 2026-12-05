import { describe, expect, it } from "vitest";
import { accountState, grantsStudent, hasAccess, isAdmin, isValidEmail, normalizeEmail, removalBlocked } from "@/lib/access";

describe("access by permission only", () => {
  it("lets in administrators and students, and nobody without a role", () => {
    expect(hasAccess(["admin"])).toBe(true);
    expect(hasAccess(["student"])).toBe(true);
    expect(hasAccess([])).toBe(false);
    expect(hasAccess(null)).toBe(false);
  });
  it("treats a student as a normal user, not an administrator", () => {
    expect(isAdmin(["student"])).toBe(false);
    expect(isAdmin(["admin", "student"])).toBe(true);
  });
  it("compares emails without spaces or capitals", () => {
    expect(normalizeEmail("  Lucia22992@Hotmail.com ")).toBe("lucia22992@hotmail.com");
    expect(isValidEmail("lucia22992@hotmail.com")).toBe(true);
    expect(isValidEmail("lucia22992")).toBe(false);
    expect(isValidEmail("a b@c.com")).toBe(false);
  });
  it("gives the student role only to a verified account whose email is on the list", () => {
    expect(grantsStudent({ confirmed: true }, true)).toBe(true);
    expect(grantsStudent({ confirmed: false }, true)).toBe(false);
    expect(grantsStudent({ confirmed: true }, false)).toBe(false);
    expect(grantsStudent(null, true)).toBe(false);
  });
  it("shows whether an allowed person has entered yet", () => {
    expect(accountState(null)).toBe("pending");
    expect(accountState({ confirmed: false })).toBe("unconfirmed");
    expect(accountState({ confirmed: true })).toBe("active");
  });
  it("never removes an administrator's access from the panel", () => {
    expect(removalBlocked(["admin"])).toBe(true);
    expect(removalBlocked(["student"])).toBe(false);
    expect(removalBlocked([])).toBe(false);
  });
});
