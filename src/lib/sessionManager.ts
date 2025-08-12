// Global session management for Electron main process
let currentSessionToken: string | null = null;

export function setCurrentSessionToken(token: string | null): void {
  currentSessionToken = token;
}

export function getCurrentSessionToken(): string | null {
  return currentSessionToken;
}

export function clearCurrentSessionToken(): void {
  currentSessionToken = null;
}
