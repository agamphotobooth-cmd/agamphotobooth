import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { getRecoveryUserId, markRecoveryPending, clearRecoveryPending } from '../lib/recoveryState';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recoveryUserId, setRecoveryUserId] = useState(getRecoveryUserId);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    let authEventSeen = false;

    supabase.auth.getSession()
      .then(({ data }) => {
        if (mounted && !authEventSeen) {
          setSession(data.session ?? null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted && !authEventSeen) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (mounted) {
        authEventSeen = true;
        if (event === 'PASSWORD_RECOVERY' && nextSession?.user?.id) {
          markRecoveryPending(nextSession.user.id);
          setRecoveryUserId(nextSession.user.id);
        } else if (event === 'SIGNED_OUT') {
          clearRecoveryPending();
          setRecoveryUserId(null);
        }
        setSession(nextSession ?? null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    clearRecoveryPending();
    setRecoveryUserId(null);
  };

  const beginRecovery = (userId) => {
    markRecoveryPending(userId);
    setRecoveryUserId(userId);
  };

  const finishRecovery = () => {
    clearRecoveryPending();
    setRecoveryUserId(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        accessToken: session?.access_token ?? null,
        loading,
        signOut,
        recoveryUserId,
        beginRecovery,
        finishRecovery,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
