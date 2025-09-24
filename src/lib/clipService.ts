import { supabase, Clip } from './supabase';
import { processVideoToAudio } from './audioExtractor';
import { uploadAudioFiles, addWatermark } from './audioProcessor';
import { generateSlug } from '../utils/audio';
import { getCurrentUser, incrementAnonymousBickCount, canCreateAnonymousBick } from './auth';

export interface CreateClipData {
  videoFile: File;
  startTime: number;
  endTime: number;
  title: string;
  tags: string[];
}

export interface CreateClipResult {
  success: boolean;
  clip?: Clip;
  error?: string;
}

// Create a new clip from video file
export const createClip = async (data: CreateClipData): Promise<CreateClipResult> => {
  console.log('🎬 Starting createClip process with data:', {
    videoFileName: data.videoFile.name,
    videoFileSize: data.videoFile.size,
    startTime: data.startTime,
    endTime: data.endTime,
    title: data.title,
    tags: data.tags,
    duration: data.endTime - data.startTime
  });

  try {
    const { videoFile, startTime, endTime, title, tags } = data;
    
    // Get current user (async)
    const user = await getCurrentUser();
    console.log('👤 Current user:', user?.email || 'anonymous');
    
    // Check if anonymous user can create more bicks
    if (!user && !canCreateAnonymousBick()) {
      console.error('❌ Anonymous user has reached bick limit');
      return { 
        success: false, 
        error: 'You have reached the limit of 3 free bicks. Please sign up to create unlimited bicks!' 
      };
    }
    
    // Validate input
    console.log('✅ Validating input...');
    if (!title.trim()) {
      console.error('❌ Validation failed: Title is required');
      return { success: false, error: 'Title is required' };
    }
    
    const duration = endTime - startTime;
    if (duration > 10 || duration <= 0) {
      console.error('❌ Validation failed: Invalid duration', { duration, startTime, endTime });
      return { success: false, error: 'Clip duration must be between 0.1 and 10 seconds' };
    }
    
    console.log('✅ Input validation passed');

    // Process video to audio (now includes MP3 conversion)
    console.log('🎵 Starting sequential video-to-audio processing...');
    const processedClip = await processVideoToAudio(videoFile, {
      startTime,
      endTime
    }, title); // Pass title as third parameter
    console.log('✅ Video processing completed:', {
      audioBlobSize: processedClip.audioBlob.size,
      duration: processedClip.duration,
      slug: processedClip.slug
    });
    
    // Add watermark to WebM
    console.log('🏷️ Adding watermark to WebM...');
    const watermarkedAudio = await addWatermark(processedClip.audioBlob);
    console.log('✅ Watermark added, blob size:', watermarkedAudio.size);
    
    // Generate unique slug
    console.log('🔗 Generating unique slug...');
    let slug = processedClip.slug;
    let attempts = 0;
    while (attempts < 10) {
      console.log(`🔍 Checking slug availability: "${slug}" (attempt ${attempts + 1})`);
      
      const { data: existingClip, error: slugCheckError } = await supabase
        .from('clips')
        .select('id')
        .eq('slug', slug)
        .single();
      
      if (slugCheckError) {
        if (slugCheckError.code === 'PGRST116') {
          // No existing clip found - slug is available
          console.log('✅ Slug is available:', slug);
          break;
        } else {
          console.error('❌ Error checking slug availability:', slugCheckError);
          throw new Error(`Database error while checking slug: ${slugCheckError.message}`);
        }
      }
      
      if (existingClip) {
        attempts++;
        slug = `${processedClip.slug}-${attempts}`;
        console.log(`🔄 Slug taken, trying: "${slug}"`);
      } else {
        console.log('✅ Slug is available:', slug);
        break;
      }
    }
    
    if (attempts >= 10) {
      console.error('❌ Could not generate unique slug after 10 attempts');
      throw new Error('Could not generate unique slug');
    }
    
    // Generate deterministic Clip ID upfront so we can store pending files under it
    const clipId = crypto.randomUUID();

    // Upload both WebM and MP3 files (into pending/)
    console.log('☁️ Uploading audio files to storage...');
    const { webmUrl } = await uploadAudioFiles(
      watermarkedAudio,
      slug,
      clipId
    );
    console.log('✅ File uploaded successfully:', { webmUrl });
    
    // Prepare clip data with user information
    const clipData: any = {
      id: clipId,
      slug,
      title: title.trim(),
      tags: tags.filter(tag => tag.trim()).map(tag => tag.trim().toLowerCase()),
      file_url: webmUrl,
      duration_s: Math.round(processedClip.duration)
    };

    // Add user information if authenticated
    if (user) {
      clipData.user_id = user.id;
      clipData.username = user.user_metadata?.username || user.email?.split('@')[0] || 'User';
      console.log('👤 Adding user info to clip:', { user_id: clipData.user_id, username: clipData.username });
    }
    
    // Save clip metadata to database
    console.log('💾 Saving clip metadata to database...');
    console.log('📝 Clip data to insert:', clipData);
    
    const { data: clip, error } = await supabase
      .from('clips')
      .insert(clipData)
      .select()
      .single();
    
    if (error) {
      console.error('❌ Database insertion error:', error);
      throw new Error(`Database error: ${error.message}`);
    }
    
    // Increment anonymous bick count if user is not authenticated
    if (!user) {
      incrementAnonymousBickCount();
      console.log('📊 Incremented anonymous bick count');
    }
    
    console.log('🎉 Clip created successfully:', clip);
    return { success: true, clip };
    
  } catch (error) {
    console.error('💥 Error in createClip:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error occurred' 
    };
  }
};

// Get clips with pagination
export const getClips = async (limit = 20, offset = 0): Promise<Clip[]> => {
  console.log('📋 Fetching clips:', { limit, offset });
  const { data, error } = await supabase
    .from('clips')
    .select('*')
    .eq('is_flagged', false)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('❌ Error fetching clips:', error);
    throw error;
  }
  console.log('✅ Clips fetched:', data?.length || 0);
  return data || [];
};

// Get trending clips (by views)
export const getTrendingClips = async (limit = 20): Promise<Clip[]> => {
  console.log('🔥 Fetching trending clips:', { limit });
  const { data, error } = await supabase
    .from('clips')
    .select('*')
    .eq('is_flagged', false)
    .order('views', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('❌ Error fetching trending clips:', error);
    throw error;
  }
  console.log('✅ Trending clips fetched:', data?.length || 0);
  return data || [];
};

// Search clips
export const searchClips = async (query: string): Promise<Clip[]> => {
  if (!query.trim()) return [];
  
  console.log('🔍 Searching clips:', { query });
  const { data, error } = await supabase
    .from('clips')
    .select('*')
    .textSearch('title', query)
    .eq('is_flagged', false)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('❌ Error searching clips:', error);
    throw error;
  }
  console.log('✅ Search results:', data?.length || 0);
  return data || [];
};

// Get clips by tag
export const getClipsByTag = async (tag: string): Promise<Clip[]> => {
  console.log('🏷️ Fetching clips by tag:', { tag });
  const { data, error } = await supabase
    .from('clips')
    .select('*')
    .contains('tags', [tag.toLowerCase()])
    .eq('is_flagged', false)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('❌ Error fetching clips by tag:', error);
    throw error;
  }
  console.log('✅ Clips by tag fetched:', data?.length || 0);
  return data || [];
};

// Get clip by slug
export const getClipBySlug = async (slug: string): Promise<Clip | null> => {
  console.log('🔗 Fetching clip by slug:', { slug });
  const { data, error } = await supabase
    .from('clips')
    .select('*')
    .eq('slug', slug)
    .eq('is_flagged', false)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      console.log('ℹ️ Clip not found:', slug);
      return null; // Not found
    }
    console.error('❌ Error fetching clip by slug:', error);
    throw error;
  }
  console.log('✅ Clip found:', data);
  return data;
};

// Increment view count
export const incrementViews = async (id: string): Promise<void> => {
  console.log('👁️ Incrementing views for clip:', { id });
  const { error } = await supabase.rpc('increment_views', { clip_id: id });
  if (error) {
    console.error('❌ Error incrementing views:', error);
    throw error;
  }
  console.log('✅ Views incremented');
};