export interface AccountRecord {
  id: string;
  displayName: string;
  email?: string;
  avatarUrl?: string;
  provider: 'local' | 'google' | 'email';
  isExampleFixture?: boolean;
  createdAt: string;
}

const ACCOUNTS_KEY = 'vagabond_accounts_v1';
const ACTIVE_ACCOUNT_KEY = 'vagabond_active_account_id_v1';

export const EXAMPLE_ACCOUNT: AccountRecord = {
  id: 'example-fixture',
  displayName: 'Example Profile (Demo)',
  provider: 'local',
  isExampleFixture: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

export function listAccounts(): AccountRecord[] {
  if (typeof window === 'undefined') return [EXAMPLE_ACCOUNT];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) {
      window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([EXAMPLE_ACCOUNT]));
      return [EXAMPLE_ACCOUNT];
    }
    const parsed = JSON.parse(raw) as AccountRecord[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [EXAMPLE_ACCOUNT];
  } catch {
    return [EXAMPLE_ACCOUNT];
  }
}

export function saveAccountRecord(account: AccountRecord): AccountRecord[] {
  const existing = listAccounts();
  const next = existing.some((a) => a.id === account.id)
    ? existing.map((a) => (a.id === account.id ? account : a))
    : [...existing, account];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(next));
  }
  return next;
}

export function removeLocalAccount(accountId: string): AccountRecord[] {
  const next = listAccounts().filter((a) => a.id !== accountId);
  const finalList = next.length > 0 ? next : [EXAMPLE_ACCOUNT];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(finalList));
    if (getActiveAccountId() === accountId) {
      setActiveAccountId(finalList[0].id);
    }
  }
  return finalList;
}

export function getActiveAccountId(): string {
  if (typeof window === 'undefined') return EXAMPLE_ACCOUNT.id;
  const saved = window.localStorage.getItem(ACTIVE_ACCOUNT_KEY);
  if (saved) return saved;
  window.localStorage.setItem(ACTIVE_ACCOUNT_KEY, EXAMPLE_ACCOUNT.id);
  return EXAMPLE_ACCOUNT.id;
}

export function setActiveAccountId(accountId: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ACTIVE_ACCOUNT_KEY, accountId);
}
