import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'auth-token';
const USER_KEY = 'auth-user';

export type AuthUser = {
  id: number;
  nombre: string;
  email: string;
};

let activeUserId: number | null = null;
let token: string | null = null;
let unauthorizedHandler: (() => void) | null = null;
let unauthorizedNotified = false;

export function setActiveUser(id: number | null): void {
  activeUserId = id;
}

export function getActiveUser(): number | null {
  return activeUserId;
}

export function storageKey(prefix: 'tasks' | 'queue'): string {
  if (activeUserId === null) throw new Error('No hay una sesión activa');
  return `${prefix}:${activeUserId}`;
}

export function getToken(): string | null {
  return token;
}

export function setToken(value: string | null): void {
  token = value;
  if (value) unauthorizedNotified = false;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function notifyUnauthorized(): void {
  if (unauthorizedNotified) return;
  unauthorizedNotified = true;
  unauthorizedHandler?.();
}

export async function saveSession(nextToken: string, user: AuthUser): Promise<void> {
  token = nextToken;
  activeUserId = user.id;
  unauthorizedNotified = false;
  await SecureStore.setItemAsync(TOKEN_KEY, nextToken);
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

export async function loadSession(): Promise<{ token: string; user: AuthUser } | null> {
  const storedToken = await SecureStore.getItemAsync(TOKEN_KEY);
  const rawUser = await SecureStore.getItemAsync(USER_KEY);
  if (!storedToken || !rawUser) return null;
  try {
    const parsed: unknown = JSON.parse(rawUser);
    if (!isUser(parsed)) return null;
    token = storedToken;
    activeUserId = parsed.id;
    unauthorizedNotified = false;
    return { token: storedToken, user: parsed };
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  token = null;
  activeUserId = null;
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(USER_KEY);
}

function isUser(value: unknown): value is AuthUser {
  if (typeof value !== 'object' || value === null) return false;
  const user = value as Record<string, unknown>;
  return (
    typeof user.id === 'number' &&
    Number.isInteger(user.id) &&
    user.id > 0 &&
    typeof user.nombre === 'string' &&
    typeof user.email === 'string'
  );
}
