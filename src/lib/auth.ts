import { supabase } from './supabase';
import { User, Session } from '@supabase/supabase-js';

export interface AuthUser {
  id: string;
  email: string;
  username?: string;
  created_at: string;
}

// Get current user (async)
export const getCurrentUser = async (): Promise<User | null> => {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
};

// Get current user synchronously (for immediate checks)
export const getCurrentUserSync = (): User | null => {
  // This will return the cached user from the current session
  // Note: This should only be used when you need immediate access
  // and the user state has already been initialized
  const session = supabase.auth.getSession();
  return session ? null : null; // We'll use a different approach
};

// Get current session (async)
export const getCurrentSession = async (): Promise<Session | null> => {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
};

// Sign up with email and password
export const signUp = async (email: string, password: string, username?: string) => {
  console.log('🔐 Signing up user:', { email, username });
  
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        username: username || email.split('@')[0]
      }
    }
  });

  if (error) {
    console.error('❌ Sign up error:', error);
    throw error;
  }

  console.log('✅ Sign up successful:', data);
  
  // Reset anonymous bick count when user signs up
  if (data.user) {
    resetAnonymousBickCount();
  }
  
  return data;
};

// Sign in with email and password
export const signIn = async (email: string, password: string) => {
  console.log('🔐 Signing in user:', { email });
  
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    console.error('❌ Sign in error:', error);
    throw error;
  }

  console.log('✅ Sign in successful:', data);
  
  // Reset anonymous bick count when user signs in
  if (data.user) {
    resetAnonymousBickCount();
  }
  
  return data;
};

// Sign out
export const signOut = async () => {
  console.log('🔐 Signing out user');
  
  const { error } = await supabase.auth.signOut();

  if (error) {
    console.error('❌ Sign out error:', error);
    throw error;
  }

  console.log('✅ Sign out successful');
};

// Listen to auth state changes
export const onAuthStateChange = (callback: (user: User | null) => void) => {
  return supabase.auth.onAuthStateChange((event, session) => {
    console.log('🔐 Auth state changed:', event, session?.user?.email);
    callback(session?.user || null);
  });
};

// Check anonymous user bick count
export const getAnonymousBickCount = (): number => {
  try {
    const count = localStorage.getItem('anonymous_bick_count');
    const parsedCount = count ? parseInt(count, 10) : 0;
    console.log('📊 Current anonymous bick count:', parsedCount);
    return parsedCount;
  } catch (error) {
    console.error('❌ Error reading anonymous bick count:', error);
    return 0;
  }
};

// Increment anonymous user bick count
export const incrementAnonymousBickCount = (): void => {
  try {
    const currentCount = getAnonymousBickCount();
    const newCount = currentCount + 1;
    localStorage.setItem('anonymous_bick_count', newCount.toString());
    console.log('📊 Incremented anonymous bick count:', currentCount, '->', newCount);
  } catch (error) {
    console.error('❌ Error incrementing anonymous bick count:', error);
  }
};

// Check if anonymous user can create more bicks
export const canCreateAnonymousBick = (): boolean => {
  const count = getAnonymousBickCount();
  const canCreate = count < 3;
  console.log('🔍 Can create anonymous bick:', canCreate, '(count:', count, ')');
  return canCreate;
};

// Reset anonymous bick count (when user signs up)
export const resetAnonymousBickCount = (): void => {
  try {
    localStorage.removeItem('anonymous_bick_count');
    console.log('🧹 Reset anonymous bick count');
  } catch (error) {
    console.error('❌ Error resetting anonymous bick count:', error);
  }
};