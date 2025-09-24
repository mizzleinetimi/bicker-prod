import { supabase } from './supabase';
import { trimAudioFile } from './audioTrimmer';

export interface AudioProcessingOptions {
  startTime: number;
  endTime: number;
  title: string;
  tags: string[];
}

export interface ProcessedAudioClip {
  audioBlob: Blob;
  duration: number;
  slug: string;
}

export const generateSlug = (title: string): string => {
  console.log('🔗 Generating slug from title:', title);
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
    .substring(0, 50);
  console.log('✅ Generated slug:', slug);
  return slug;
};

export const addWatermark = async (audioBlob: Blob): Promise<Blob> => {
  console.log('🏷️ Adding watermark to audio blob (size: ' + audioBlob.size + ')');
  // For now, return the original blob without watermark
  // In a production app, you would add actual watermarking logic here
  console.log('✅ Watermark process completed (no actual watermark added yet)');
  return audioBlob;
};

export const uploadAudioFiles = async (audioBlob: Blob, slug: string, clipId: string): Promise<{ webmUrl: string }> => {
  console.log('☁️ Starting upload process:', { 
    audioBlobSize: audioBlob.size,
    slug 
  });

  // Store in a dedicated pending/ folder so the backend worker can pick it up
  const webmFileName = `pending/${clipId}.webm`;
  console.log('📁 Generated filename:', webmFileName );
  
  try {
    console.log('📤 Uploading audio file...');
    
    const webmResult = await supabase.storage
      .from('clips')
      .upload(webmFileName, audioBlob, {
        contentType: 'audio/webm',
        upsert: false
      });
    
    if (webmResult.error) {
      console.error('❌ Audio upload error:', webmResult.error);
      throw new Error(`Audio upload failed: ${webmResult.error.message}`);
    }
    console.log('✅ Audio upload successful:', webmResult.data);
    
    // Get public URL
    console.log('🔗 Getting public URL...');
    const { data: { publicUrl: webmUrl } } = supabase.storage
      .from('clips')
      .getPublicUrl(webmFileName);
    
    console.log('✅ Public URL generated:', { webmUrl });
    return { webmUrl };
    
  } catch (uploadError) {
    console.error('💥 Upload process failed:', uploadError);
    throw uploadError;
  }
};

export const processAudioToClip = async (
  audioFile: File,
  options: AudioProcessingOptions
): Promise<ProcessedAudioClip> => {
  console.log('🎵 Starting audio to clip processing:', {
    fileName: audioFile.name,
    fileSize: audioFile.size,
    fileType: audioFile.type,
    options
  });

  try {
    const { startTime, endTime, title } = options;
    
    // Validate duration
    const duration = endTime - startTime;
    if (!(duration >= 0.1 && duration <= 10)) {
      console.error('❌ Invalid duration:', { startTime, endTime, duration });
      throw new Error('Invalid duration. Clips must be between 0.1 and 10 seconds.');
    }

    // Validate file type
    if (!audioFile.type.startsWith('audio/')) {
      throw new Error('Please select a valid audio file.');
    }

    // Trim audio using Web APIs
    console.log('✂️ Trimming audio file...');
    const trimmedAudio = await trimAudioFile(audioFile, {
      startTime,
      endTime
    });
    
    const slug = generateSlug(title);
    
    console.log('✅ Audio processing completed:', {
      audioBlobSize: trimmedAudio.audioBlob.size,
      duration: trimmedAudio.duration,
      slug
    });
    
    return {
      audioBlob: trimmedAudio.audioBlob,
      duration: trimmedAudio.duration,
      slug
    };
    
  } catch (error) {
    console.error('💥 Error in processAudioToClip:', error);
    throw error;
  }
};