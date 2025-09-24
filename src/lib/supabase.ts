import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Clip {
  id: string;
  slug: string;
  title: string;
  tags: string[];
  file_url: string;
  file_url_mp3?: string; // Optional MP3 URL
  duration_s: number;
  created_at: string;
  views: number;
  is_flagged?: boolean;
  user_id?: string; // User who created the clip
  username?: string; // Username of the creator
}

// Database functions
export const getClips = async (limit = 20, offset = 0) => {
  const { data, error } = await supabase
    .from('clips')
    .select('*')
    .eq('is_flagged', false)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw error;
  return data;
};

export const getClipBySlug = async (slug: string) => {
  const { data, error } = await supabase
    .from('clips')
    .select('*')
    .eq('slug', slug)
    .eq('is_flagged', false)
    .single();

  if (error) throw error;
  return data;
};

export const getClipsByTag = async (tag: string) => {
  const { data, error } = await supabase
    .from('clips')
    .select('*')
    .contains('tags', [tag])
    .eq('is_flagged', false)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data;
};

export const searchClips = async (query: string) => {
  const { data, error } = await supabase
    .from('clips')
    .select('*')
    .textSearch('title', query)
    .eq('is_flagged', false)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data;
};

export const incrementViews = async (id: string) => {
  const { error } = await supabase.rpc('increment_views', { clip_id: id });
  if (error) throw error;
};