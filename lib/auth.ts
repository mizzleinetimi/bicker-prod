import { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export interface AuthUser {
    id: string;
    email: string;
    username?: string;
    created_at: string;
}

// Get current user (async)
export const getCurrentUser = async (): Promise<User | null> => {
    const { data: { user } } = await supabase.auth.getUser()
    return user
}

// Sign out
export const signOut = async () => {
    console.log('🔐 Signing out user');

    const { error } = await supabase.auth.signOut()

    if (error) {
        console.error('❌ Sign out error:', error);
        throw error;
    }

    console.log('✅ Sign out successful');
}

// Listen to auth state changes
export const onAuthStateChange = (callback: (user: User | null) => void) => {
    return supabase.auth.onAuthStateChange((event, session) => {
        console.log('🔐 Auth state changed:', event, session?.user?.email);
        callback(session?.user || null);
    })
}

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

// Check if anonymous user can create more bicks
export const canCreateAnonymousBick = (): boolean => {
    const allowance = parseInt(process.env.NEXT_PUBLIC_ANONYMOUS_BICK_QUOTA!)
    const count = getAnonymousBickCount()
    const canCreate = count < allowance

    console.log('🔍 Can create anonymous bick:', canCreate, '(count:', count, ')');
    return canCreate;
}