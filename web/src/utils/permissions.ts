export type AppRole = "ADMIN" | "EDITOR" | "VIEWER" | null;

export function isAdminRole(role: AppRole) {
  return role === "ADMIN";
}

export function canAccessAdminArea(role: AppRole) {
  return isAdminRole(role);
}

export function canOperateDomain(role: AppRole) {
  return role === "ADMIN" || role === "EDITOR";
}

export function canViewDomain(role: AppRole) {
  return role === "ADMIN" || role === "EDITOR" || role === "VIEWER";
}
