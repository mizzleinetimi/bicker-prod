import { supabase, Clip } from './supabase';
import { getCurrentUser } from './auth';
import { generateSlug } from '../utils/audio';
import lamejs from '@breezystack/lamejs';

interface AudioClip {
  id: string;
  name: string;
  file: File | null;
  audioBuffer: AudioBuffer | null;
  duration: number;
  startTime: number;
  endTime: number;
  isOriginal: boolean;
  blobUrl?: string;
}

export interface CreateRebixData {
  audioClips: AudioClip[];
  title: string;
  tags: string[];
  originalBickId: string;
}

export interface CreateRebixResult {
  success: boolean;
  clip?: Clip;
  error?: string;
}

// Watermark audio URL
const WATERMARK_URL = 'https://acsxebdxirvmhrbedyvr.supabase.co/storage/v1/object/public/assets/bickqr.mp3';

// Global watermark cache
let cachedWatermark: AudioBuffer | null = null;

// Load watermark audio
const loadWatermarkAudio = async (audioContext: AudioContext): Promise<AudioBuffer> => {
  if (cachedWatermark) return cachedWatermark;
  
  console.log('🏷️ Loading watermark audio...');
  
  try {
    const response = await fetch(WATERMARK_URL, {
      mode: 'cors',
      credentials: 'omit'
    });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch watermark: ${response.status}`);
    }
    
    const arrayBuffer = await response.arrayBuffer();
    cachedWatermark = await audioContext.decodeAudioData(arrayBuffer);
    
    console.log('✅ Watermark audio loaded:', cachedWatermark.duration, 'seconds');
    return cachedWatermark;
    
  } catch (error) {
    console.error('❌ Failed to load watermark audio:', error);
    throw new Error('Failed to load watermark audio');
  }
};

// Convert Float32Array to Int16Array for MP3 encoding
const float32ToInt16 = (buffer: Float32Array): Int16Array => {
  const int16Buffer = new Int16Array(buffer.length);
  for (let i = 0; i < buffer.length; i++) {
    const sample = Math.max(-1, Math.min(1, buffer[i]));
    int16Buffer[i] = sample * 0x7FFF;
  }
  return int16Buffer;
};

// Combine audio clips into a single buffer
const combineAudioClips = async (
  clips: AudioClip[], 
  audioContext: AudioContext
): Promise<AudioBuffer> => {
  console.log('🎵 Combining audio clips:', clips.length);
  
  // Calculate total duration and samples
  const sampleRate = audioContext.sampleRate;
  let totalDuration = 0;
  
  for (const clip of clips) {
    totalDuration += (clip.endTime - clip.startTime);
  }
  
  const totalSamples = Math.floor(totalDuration * sampleRate);
  console.log('📊 Total duration:', totalDuration, 'seconds, samples:', totalSamples);
  
  // Create output buffer
  const outputBuffer = audioContext.createBuffer(1, totalSamples, sampleRate);
  const outputData = outputBuffer.getChannelData(0);
  
  let currentOffset = 0;
  
  // Process each clip
  for (const clip of clips) {
    if (!clip.audioBuffer) {
      console.warn('⚠️ Skipping clip without audio buffer:', clip.name);
      continue;
    }
    
    const startSample = Math.floor(clip.startTime * sampleRate);
    const endSample = Math.floor(clip.endTime * sampleRate);
    const clipLength = endSample - startSample;
    
    console.log(`📋 Processing clip "${clip.name}":`, {
      startTime: clip.startTime,
      endTime: clip.endTime,
      startSample,
      endSample,
      clipLength
    });
    
    // Get source data (convert to mono if needed)
    const sourceData = clip.audioBuffer.getChannelData(0);
    
    // Copy trimmed portion to output
    for (let i = 0; i < clipLength && currentOffset + i < totalSamples; i++) {
      const sourceIndex = startSample + i;
      if (sourceIndex < sourceData.length) {
        outputData[currentOffset + i] = sourceData[sourceIndex];
      }
    }
    
    currentOffset += clipLength;
  }
  
  console.log('✅ Audio clips combined successfully');
  return outputBuffer;
};

// Add watermark to audio buffer
const addWatermarkToBuffer = async (
  mainBuffer: AudioBuffer,
  audioContext: AudioContext
): Promise<AudioBuffer> => {
  console.log('🏷️ Adding watermark to audio...');
  
  try {
    const watermarkBuffer = await loadWatermarkAudio(audioContext);
    
    // Create output buffer with main audio + watermark
    const totalLength = mainBuffer.length + watermarkBuffer.length;
    const outputBuffer = audioContext.createBuffer(1, totalLength, audioContext.sampleRate);
    const outputData = outputBuffer.getChannelData(0);
    
    // Copy main audio
    const mainData = mainBuffer.getChannelData(0);
    outputData.set(mainData, 0);
    
    // Append watermark
    const watermarkData = watermarkBuffer.getChannelData(0);
    outputData.set(watermarkData, mainBuffer.length);
    
    console.log('✅ Watermark added successfully');
    return outputBuffer;
    
  } catch (error) {
    console.error('❌ Failed to add watermark:', error);
    // Return original buffer if watermark fails
    console.log('🔄 Continuing without watermark...');
    return mainBuffer;
  }
};

// Convert AudioBuffer to MP3 blob
const audioBufferToMp3 = async (audioBuffer: AudioBuffer): Promise<Blob> => {
  console.log('🎵 Converting to MP3...');
  
  try {
    const encoder = new lamejs.Mp3Encoder(1, audioBuffer.sampleRate, 128);
    const CHUNK_SIZE = 1152;
    const mp3Parts: Uint8Array[] = [];
    
    const audioData = audioBuffer.getChannelData(0);
    
    // Process in chunks
    for (let i = 0; i < audioData.length; i += CHUNK_SIZE) {
      const chunk = audioData.subarray(i, i + CHUNK_SIZE);
      const int16Chunk = float32ToInt16(chunk);
      const mp3Buffer = encoder.encodeBuffer(int16Chunk);
      
      if (mp3Buffer.byteLength > 0) {
        mp3Parts.push(new Uint8Array(mp3Buffer));
      }
    }
    
    // Flush encoder
    const finalBuffer = encoder.flush();
    if (finalBuffer.byteLength > 0) {
      mp3Parts.push(new Uint8Array(finalBuffer));
    }
    
    const mp3Blob = new Blob(mp3Parts, { type: 'audio/mp3' });
    console.log('✅ MP3 conversion complete:', mp3Blob.size, 'bytes');
    
    return mp3Blob;
    
  } catch (error) {
    console.error('❌ MP3 conversion failed:', error);
    throw new Error('Failed to convert audio to MP3');
  }
};

// Upload audio file to Supabase
const uploadRebixAudio = async (audioBlob: Blob, slug: string, clipId: string): Promise<string> => {
  console.log('☁️ Uploading Rebix audio to storage...');
  
  const fileName = `pending/${clipId}.webm`;
  
  try {
    const uploadResult = await supabase.storage
      .from('clips')
      .upload(fileName, audioBlob, {
        contentType: 'audio/webm',
        upsert: false
      });
    
    if (uploadResult.error) {
      throw new Error(`Upload failed: ${uploadResult.error.message}`);
    }
    
    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('clips')
      .getPublicUrl(fileName);
    
    console.log('✅ Rebix audio uploaded successfully:', publicUrl);
    return publicUrl;
    
  } catch (error) {
    console.error('❌ Upload failed:', error);
    throw error;
  }
};

// Main function to create a Rebix
export const createRebix = async (data: CreateRebixData): Promise<CreateRebixResult> => {
  console.log('🎵 Starting Rebix creation process...');
  
  try {
    const { audioClips, title, tags, originalBickId } = data;
    
    // Get current user
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: 'Authentication required to create Rebix' };
    }
    
    // Validate input
    if (!title.trim()) {
      return { success: false, error: 'Title is required' };
    }
    
    if (audioClips.length === 0) {
      return { success: false, error: 'At least one audio clip is required' };
    }
    
    // Calculate total duration
    const totalDuration = audioClips.reduce((sum, clip) => sum + (clip.endTime - clip.startTime), 0);
    if (totalDuration > 10) {
      return { success: false, error: 'Total duration cannot exceed 10 seconds' };
    }
    
    console.log('✅ Input validation passed');
    
    // Initialize audio context
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }
    
    // Combine all audio clips
    const combinedBuffer = await combineAudioClips(audioClips, audioContext);
    
    // Add watermark
    const finalBuffer = await addWatermarkToBuffer(combinedBuffer, audioContext);
    
    // Convert to WebM blob (for storage compatibility)
    const webmBlob = audioBufferToWav(finalBuffer);
    
    // Generate unique slug
    let slug = generateSlug(title);
    let attempts = 0;
    while (attempts < 10) {
      const { data: existingClip, error: slugCheckError } = await supabase
        .from('clips')
        .select('id')
        .eq('slug', slug)
        .single();
      
      if (slugCheckError?.code === 'PGRST116') {
        // Slug is available
        break;
      }
      
      if (existingClip) {
        attempts++;
        slug = `${generateSlug(title)}-${attempts}`;
      } else {
        break;
      }
    }
    
    if (attempts >= 10) {
      throw new Error('Could not generate unique slug');
    }
    
    // Generate clip ID
    const clipId = crypto.randomUUID();
    
    // Upload audio file
    const fileUrl = await uploadRebixAudio(webmBlob, slug, clipId);
    
    // Create database entry
    const clipData = {
      id: clipId,
      slug,
      title: title.trim(),
      tags: tags.filter(tag => tag.trim()).map(tag => tag.trim().toLowerCase()),
      file_url: fileUrl,
      duration_s: Math.round(totalDuration),
      user_id: user.id,
      username: user.user_metadata?.username || user.email?.split('@')[0] || 'User'
    };
    
    console.log('💾 Saving Rebix to database...');
    
    const { data: clip, error } = await supabase
      .from('clips')
      .insert(clipData)
      .select()
      .single();
    
    if (error) {
      throw new Error(`Database error: ${error.message}`);
    }
    
    console.log('🎉 Rebix created successfully:', clip);
    return { success: true, clip };
    
  } catch (error) {
    console.error('💥 Rebix creation failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    };
  }
};

// Helper function to convert AudioBuffer to WAV blob
const audioBufferToWav = (buffer: AudioBuffer): Blob => {
  const length = buffer.length;
  const numberOfChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const bytesPerSample = 2;
  const blockAlign = numberOfChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = length * blockAlign;
  const bufferSize = 44 + dataSize;

  const arrayBuffer = new ArrayBuffer(bufferSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, bufferSize - 8, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numberOfChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let channel = 0; channel < numberOfChannels; channel++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[i]));
      view.setInt16(offset, sample * 0x7FFF, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
};