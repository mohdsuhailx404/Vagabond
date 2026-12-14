import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import type { VagabondSnapshot } from './db';

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    typeof process !== 'undefined' &&
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (cachedClient) return cachedClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  cachedClient = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return cachedClient;
}

export async function signInWithGoogle(): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      message:
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY with Google OAuth enabled in Supabase Auth to enable Google Sign-In.',
    };
  }
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Redirecting to Google Sign-In...' };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ ok: boolean; message: string; user?: User }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, message: 'Supabase is not configured.' };
  }
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Signed in.', user: data.user ?? undefined };
}

export async function signUpWithEmail(
  email: string,
  password: string
): Promise<{ ok: boolean; message: string; user?: User }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, message: 'Supabase is not configured.' };
  }
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) return { ok: false, message: error.message };
  return {
    ok: true,
    message: data.session
      ? 'Account created and signed in.'
      : 'Check your email to confirm your account.',
    user: data.user ?? undefined,
  };
}

export async function signOutSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

function formatCloudSyncError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('permission denied') || lower.includes('row-level security')) {
    return `Cloud database permission error (${message}). Run the SQL permissions & RLS setup in supabase/schema.sql inside your Supabase SQL Editor, then retry.`;
  }
  return message;
}

export async function pushCloudSnapshot(
  userId: string,
  snapshot: VagabondSnapshot
): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: 'Supabase not configured.' };
  try {
    const { data: authUser } = await client.auth.getUser();
    if (!authUser?.user) return { ok: false, message: 'Not authenticated.' };
    const targetUserId = authUser.user.id || userId;
    const { error: userError } = await client.from('users').upsert(
      {
        id: targetUserId,
        email: authUser.user.email ?? null,
      },
      { onConflict: 'id' }
    );
    if (userError) {
      return { ok: false, message: formatCloudSyncError(userError.message) };
    }
    const { error } = await client.from('user_sync_snapshots').upsert(
      {
        user_id: targetUserId,
        snapshot,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (error) return { ok: false, message: formatCloudSyncError(error.message) };
    return { ok: true, message: 'Synced all workouts, meals, plans & progress to cloud.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Cloud push failed.',
    };
  }
}

export async function pullCloudSnapshot(
  userId: string
): Promise<{ ok: boolean; snapshot?: Partial<VagabondSnapshot>; updatedAt?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false };
  try {
    const { data, error } = await client
      .from('user_sync_snapshots')
      .select('snapshot, updated_at')
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return { ok: false };
    return {
      ok: true,
      snapshot: data.snapshot as Partial<VagabondSnapshot>,
      updatedAt: data.updated_at as string,
    };
  } catch {
    return { ok: false };
  }
}
