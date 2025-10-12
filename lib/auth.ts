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