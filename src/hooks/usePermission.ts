"use client";

import { useAuthStore } from "@/stores/authStore";
import { hasPermission, type Permission } from "@/lib/rbac/permissions";

export function usePermission() {
  const session = useAuthStore((s) => s.session);
  const role = session?.role;

  const can = (permission: Permission): boolean => {
    if (!role) return false;
    return hasPermission(role, permission);
  };

  return { can, role, session };
}
