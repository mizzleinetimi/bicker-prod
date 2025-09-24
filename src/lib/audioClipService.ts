import { supabase, Clip } from './supabase';
import { processAudioToClip, uploadAudioFiles, addWatermark } from './audioProcessor';
import { generateSlug } from '../utils/audio';
import { getCurrentUser, incrementAnonymousBickCount, canCreateAnonymousBick } from './auth';

export interface CreateAudioClipData {
  audioFile: File;
  startTime: number;
  endTime: number;
  title: string;
  tags: string[];
}

export interface CreateAudioClipResult {
  success: boolean;
  clip?: Clip;
  error?: string;
}

// Create a new clip from audio file
export const createAudioClip = async (data: CreateAudioClipData): Promise<CreateAudioClipResult> => {
  console.log('🎵 Starting createAudioClip process with data:', {
    audioFileName: data.audioFile.name,
    audioFileSize: data.audioFile.size,
    startTime: data.startTime,
    endTime: data.endTime,
    title: data.title,
    tags: data.tags,
    duration: data.endTime - data.startTime
  });

  try {
    const { audioFile, startTime, endTime, title, tags } = data;
    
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

    // Process audio to clip
    console.log('🎵 Starting audio processing...');
    const processedClip = await processAudioToClip(audioFile, {
      startTime,
      endTime,
      title,
      tags
    });
    console.log('✅ Audio processing completed:', {
      audioBlobSize: processedClip.audioBlob.size,
      duration: processedClip.duration,
      slug: processedClip.slug
    });
    
    // Add watermark to audio
    console.log('🏷️ Adding watermark to audio...');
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

    // Upload audio file (into pending/)
    console.log('☁️ Uploading audio file to storage...');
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
    
    console.log('🎉 Audio clip created successfully:', clip);
    return { success: true, clip };
    
  } catch (error) {
    console.error('💥 Error in createAudioClip:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error occurred' 
    };
  }
};