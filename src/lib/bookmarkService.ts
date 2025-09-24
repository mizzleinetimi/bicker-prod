import { supabase } from './supabase';

export interface Bookmark {
  id: string;
  user_id: string;
  clip_id: string;
  created_at: string;
  clip?: {
    id: string;
    slug: string;
    title: string;
    tags: string[];
    duration_s: number;
    created_at: string;
    views: number;
    file_url: string;
    username?: string;
  };
}

// Toggle bookmark for a clip
export const toggleBookmark = async (clipId: string): Promise<boolean> => {
  console.log('🔖 Toggling bookmark for clip:', clipId);
  
  const { data, error } = await supabase.rpc('toggle_bookmark', {
    p_clip_id: clipId
  });

  if (error) {
    console.error('❌ Error toggling bookmark:', error);
    throw error;
  }

  console.log('✅ Bookmark toggled, is bookmarked:', data);
  return data; // Returns true if bookmarked, false if unbookmarked
};

// Check if a clip is bookmarked by the current user
export const isClipBookmarked = async (clipId: string): Promise<boolean> => {
  console.log('🔍 Checking if clip is bookmarked:', clipId);
  
  const { data, error } = await supabase
    .from('bookmarks')
    .select('id')
    .eq('clip_id', clipId)
    .maybeSingle(); // Use maybeSingle instead of single to avoid error when no rows

  if (error) {
    console.error('❌ Error checking bookmark:', error);
    throw error;
  }

  const isBookmarked = data !== null;
  console.log('📋 Clip bookmark status:', isBookmarked);
  return isBookmarked;
};

// Get user's bookmarked clips
export const getUserBookmarks = async (limit = 20, offset = 0): Promise<Bookmark[]> => {
  console.log('📚 Fetching user bookmarks:', { limit, offset });
  
  const { data, error } = await supabase
    .from('bookmarks')
    .select(`
      id,
      user_id,
      clip_id,
      created_at,
      clips!inner (
        id,
        slug,
        title,
        tags,
        duration_s,
        created_at,
        views,
        file_url,
        username,
        is_flagged
      )
    `)
    .eq('clips.is_flagged', false)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('❌ Error fetching bookmarks:', error);
    throw error;
  }

  // Transform the data to match our interface
  const transformedData = (data || []).map(bookmark => ({
    id: bookmark.id,
    user_id: bookmark.user_id,
    clip_id: bookmark.clip_id,
    created_at: bookmark.created_at,
    clip: bookmark.clips ? {
      id: bookmark.clips.id,
      slug: bookmark.clips.slug,
      title: bookmark.clips.title,
      tags: bookmark.clips.tags,
      duration_s: bookmark.clips.duration_s,
      created_at: bookmark.clips.created_at,
      views: bookmark.clips.views,
      file_url: bookmark.clips.file_url,
      username: bookmark.clips.username
    } : undefined
  }));

  console.log('✅ Bookmarks fetched:', transformedData.length);
  return transformedData;
};

// Get bookmark count for user
export const getUserBookmarkCount = async (): Promise<number> => {
  console.log('📊 Getting user bookmark count');
  
  const { count, error } = await supabase
    .from('bookmarks')
    .select('*', { count: 'exact', head: true });

  if (error) {
    console.error('❌ Error getting bookmark count:', error);
    throw error;
  }

  console.log('✅ Bookmark count:', count || 0);
  return count || 0;
};

// Remove bookmark by bookmark ID
export const removeBookmark = async (bookmarkId: string): Promise<void> => {
  console.log('🗑️ Removing bookmark:', bookmarkId);
  
  const { error } = await supabase
    .from('bookmarks')
    .delete()
    .eq('id', bookmarkId);

  if (error) {
    console.error('❌ Error removing bookmark:', error);
    throw error;
  }

  console.log('✅ Bookmark removed');
};

// Get multiple bookmark statuses at once (for clip lists)
export const getBookmarkStatuses = async (clipIds: string[]): Promise<Record<string, boolean>> => {
  if (clipIds.length === 0) return {};
  
  console.log('🔍 Checking bookmark statuses for clips:', clipIds.length);
  
  const { data, error } = await supabase
    .from('bookmarks')
    .select('clip_id')
    .in('clip_id', clipIds);

  if (error) {
    console.error('❌ Error checking bookmark statuses:', error);
    throw error;
  }

  const bookmarkedClips = new Set(data?.map(b => b.clip_id) || []);
  const statuses: Record<string, boolean> = {};
  
  clipIds.forEach(clipId => {
    statuses[clipId] = bookmarkedClips.has(clipId);
  });

  console.log('✅ Bookmark statuses checked:', Object.keys(statuses).length);
  return statuses;
};