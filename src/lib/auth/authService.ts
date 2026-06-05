import type { Session, User, UserRole } from "@/types";
import { getUserByEmail, getUserById, saveUser } from "@/lib/repositories";
import { getSessionItem, removeSessionItem, setSessionItem, STORAGE_KEYS } from "@/lib/storage";
import { generateId } from "@/lib/utils";

function hashPassword(password: string): string {
  return btoa(`tanay_demo_${password}`);
}

export function verifyPassword(password: string, hash: string): boolean {
  return hashPassword(password) === hash;
}

export function login(email: string, password: string): Session | null {
  const user = getUserByEmail(email);
  if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) return null;

  const session: Session = {
    userId: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  };

  setSessionItem(STORAGE_KEYS.SESSION, session);
  return session;
}

export function signup(name: string, email: string, password: string): Session | null {
  if (getUserByEmail(email)) return null;

  const user: User = {
    id: generateId(),
    email,
    passwordHash: hashPassword(password),
    name,
    role: "sales",
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  saveUser(user);
  return login(email, password);
}

export function createUser(
  name: string,
  email: string,
  password: string,
  role: UserRole
): User | null {
  if (getUserByEmail(email)) return null;

  const user: User = {
    id: generateId(),
    email,
    passwordHash: hashPassword(password),
    name,
    role,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  saveUser(user);
  return user;
}

export function getSession(): Session | null {
  const session = getSessionItem<Session>(STORAGE_KEYS.SESSION);
  if (!session) return null;
  if (new Date(session.expiresAt) < new Date()) {
    logout();
    return null;
  }
  return session;
}

export function logout(): void {
  removeSessionItem(STORAGE_KEYS.SESSION);
}

export function updateUserRole(userId: string, role: UserRole): void {
  const user = getUserById(userId);
  if (user) {
    saveUser({ ...user, role });
  }
}
