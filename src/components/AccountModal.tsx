'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Cloud,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useVagabond } from '@/context/VagabondContext';
import { Badge, Button, Input, Label, Modal } from '@/components/ui/primitives';

export function AccountModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const {
    accounts,
    activeAccount,
    authUser,
    supabaseConfigured,
    switchAccount,
    createLocalAccount,
    deleteLocalAccountById,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    logoutCloudAccount,
    syncNow,
  } = useVagabond();

  const [newProfileName, setNewProfileName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [statusState, setStatusState] = useState<{ ok: boolean; message: string } | null>(null);
  const [syncing, setSyncing] = useState(false);

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    await createLocalAccount(newProfileName.trim());
    setNewProfileName('');
    onClose();
    router.push('/onboarding');
  };

  const handleGoogleSignIn = async () => {
    const res = await loginWithGoogle();
    setStatusState(res);
  };

  const handleEmailAuth = async (mode: 'signin' | 'signup') => {
    if (!email.trim() || !password) return;
    const res =
      mode === 'signin'
        ? await loginWithEmail(email.trim(), password)
        : await registerWithEmail(email.trim(), password);
    setStatusState(res);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Accounts, Profiles & Cross-Device Sync"
      description="Each profile has isolated workouts, nutrition, measurements, and personalized plans."
      maxWidth="max-w-xl"
    >
      <div className="space-y-5">
        {/* Cloud / Google Sign-In Section */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Cloud className="h-4 w-4 text-[var(--accent)]" />
              Google Sign-In &amp; Cloud Sync
            </div>
            <Badge variant={supabaseConfigured ? 'emerald' : 'outline'}>
              {supabaseConfigured ? 'Cloud Ready' : 'Local-Only Env'}
            </Badge>
          </div>

          {authUser ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
                <div>
                  <div className="font-semibold text-emerald-300">
                    Signed in as {authUser.email ?? authUser.id}
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    Syncs across all devices logged into this account
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={logoutCloudAccount}>
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </Button>
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={syncing}
                onClick={async () => {
                  setSyncing(true);
                  try {
                    const res = await syncNow();
                    setStatusState(res);
                  } finally {
                    setSyncing(false);
                  }
                }}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Syncing...' : 'Sync Now to Cloud'}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <Button className="w-full" onClick={handleGoogleSignIn}>
                <UserCheck className="h-4 w-4" />
                Continue with Google
              </Button>

              {supabaseConfigured ? (
                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="acc-email">Email</Label>
                      <Input
                        id="acc-email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="acc-pass">Password</Label>
                      <Input
                        id="acc-pass"
                        type="password"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => handleEmailAuth('signin')}>
                      Sign In
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleEmailAuth('signup')}>
                      Create Cloud Account
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-[var(--text-muted)]">
                  To enable Google Sign-In across your phone and laptop, enable the Google provider in Supabase Auth and set{' '}
                  <code>NEXT_PUBLIC_SUPABASE_URL</code> + <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in your Vercel project settings.
                </p>
              )}
            </div>
          )}

          {statusState && (
            <p
              className={`text-xs rounded-xl border px-3 py-2 ${
                statusState.ok
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              }`}
            >
              {statusState.message}
            </p>
          )}
        </div>

        {/* Multi-Profile Switcher */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Users className="h-4 w-4 text-[var(--accent)]" />
            Profiles on This Device
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {accounts.map((acc) => {
              const isCurrent = acc.id === activeAccount.id;
              return (
                <div
                  key={acc.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                    isCurrent
                      ? 'border-[var(--accent)]/50 bg-[var(--accent)]/10'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={async () => {
                      await switchAccount(acc.id);
                      onClose();
                    }}
                    className="flex items-center gap-2.5 text-left flex-1 cursor-pointer"
                  >
                    <div className="h-8 w-8 rounded-full bg-[var(--bg-muted)] flex items-center justify-center text-xs font-bold">
                      {acc.displayName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-xs font-semibold flex items-center gap-1.5">
                        {acc.displayName}
                        {acc.isExampleFixture && <Badge variant="outline">Example Fixture</Badge>}
                        {acc.provider === 'google' && <Badge variant="emerald">Google</Badge>}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {acc.email ?? 'Isolated local database'}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-1">
                    {isCurrent && <Check className="h-4 w-4 text-[var(--accent)]" />}
                    {!acc.isExampleFixture && acc.id !== activeAccount.id && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteLocalAccountById(acc.id)}
                        aria-label={`Remove ${acc.displayName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Create New Person / Profile -> launches Personalized Onboarding */}
        <form
          onSubmit={handleCreateProfile}
          className="rounded-2xl border border-dashed border-[var(--border-strong)] p-3.5 space-y-2.5"
        >
          <div className="text-xs font-semibold flex items-center gap-1.5">
            <UserPlus className="h-4 w-4 text-[var(--accent)]" />
            Add New Person / Profile (Starts Personalized Onboarding)
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Enter person's name (e.g., Arjun, Sara)"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              required
            />
            <Button type="submit" size="sm">
              <Plus className="h-3.5 w-3.5" />
              Create &amp; Onboard
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
