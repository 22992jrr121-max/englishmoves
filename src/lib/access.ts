// Pure access rules: who may use the app and what an administrator may do with the list of allowed emails.
export type AppRole = "admin" | "student";

/** Emails are compared trimmed and in lower case. */
export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

/** Only people an administrator has added (students) and administrators may use the app. */
export function hasAccess(roles: readonly string[] | null | undefined) {
  return !!roles?.some((r) => r === "admin" || r === "student");
}

export function isAdmin(roles: readonly string[] | null | undefined) {
  return !!roles?.includes("admin");
}

export type AccountState = "pending" | "unconfirmed" | "active";

/** What the admin panel shows for an allowed email: no account yet, account waiting for email confirmation, or in use. */
export function accountState(account: { confirmed: boolean } | null | undefined): AccountState {
  if (!account) return "pending";
  return account.confirmed ? "active" : "unconfirmed";
}

/** The student role is granted only to a verified email that is on the allowed list. */
export function grantsStudent(account: { confirmed: boolean } | null | undefined, onList: boolean) {
  return onList && accountState(account) === "active";
}

/** An administrator's access cannot be removed from the panel (that includes one's own). */
export function removalBlocked(targetRoles: readonly string[] | null | undefined) {
  return isAdmin(targetRoles);
}
