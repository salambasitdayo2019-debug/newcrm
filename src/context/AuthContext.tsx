import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Profile } from '../lib/types';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  recovering: boolean;
  notice: string | null;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  finishRecovery: () => void;
  clearNotice: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // 1. Track the auth session (no awaited Supabase calls inside the callback)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (!data.session) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setSession(next);
      if (!next) {
        setProfile(null);
        setLoading(false);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;

  const loadProfile = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (error || !data) {
      setNotice('We could not load your account. Contact your administrator.');
      await supabase.auth.signOut();
      return;
    }
    if (!data.is_active) {
      setNotice('Your account has been deactivated. Contact your administrator.');
      await supabase.auth.signOut();
      return;
    }
    setProfile(data as Profile);
    setLoading(false);
  }, [userId]);

  // 2. Load the profile whenever the signed-in user changes
  useEffect(() => {
    if (userId) {
      setLoading(true);
      void loadProfile();
    }
  }, [userId, loadProfile]);

  // 3. Re-check the account when the tab regains focus, so deactivation takes effect quickly
  useEffect(() => {
    if (!userId) return;
    const onFocus = () => void loadProfile();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [userId, loadProfile]);

  // 4. Live deactivation: sign out immediately if the admin deactivates this account
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`profile-${userId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` }, () => void loadProfile())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, loadProfile]);

  const value = useMemo<AuthState>(
    () => ({
      session,
      profile,
      loading,
      recovering,
      notice,
      isAdmin: profile?.role === 'admin',
      signIn: async (email, password) => {
        setNotice(null);
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        return error ? 'Incorrect email or password.' : null;
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
      finishRecovery: () => setRecovering(false),
      clearNotice: () => setNotice(null),
    }),
    [session, profile, loading, recovering, notice],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
