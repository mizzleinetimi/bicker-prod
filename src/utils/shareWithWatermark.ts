import lamejs from '@breezystack/lamejs';
import { isSafari } from './isSafari';

// Watermark audio file URL
const TAG_URL = 'https://acsxebdxirvmhrbedyvr.supabase.co/storage/v1/object/public/assets/bickqr.mp3';

// Global audio context and cached watermark
let audioContext: AudioContext | null = null;
let TAG_PCM: AudioBuffer | null = null;

// Initialize audio context
const getAudioContext = (): AudioContext => {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
};

// Load and cache the watermark audio
const loadWatermarkAudio = async (): Promise<AudioBuffer> => {
  if (TAG_PCM) return TAG_PCM;
  
  console.log('🏷️ Loading watermark audio from:', TAG_URL);
  
  try {
    const response = await fetch(TAG_URL, {
      mode: 'cors',
      credentials: 'omit'
    });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch watermark: ${response.status}`);
    }
    
    const arrayBuffer = await response.arrayBuffer();
    const ctx = getAudioContext();
    
    // Resume context if suspended
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    
    TAG_PCM = await ctx.decodeAudioData(arrayBuffer);
    console.log('✅ Watermark audio loaded:', TAG_PCM.duration, 'seconds');
    return TAG_PCM;
    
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

// Main function to share with watermark
export async function shareWithWatermark(mainUrl: string, bickId: string): Promise<void> {
  // Safari has limited AudioContext/Share File support – just share/download the original MP3
  if (isSafari) {
    try {
      const resp = await fetch(mainUrl, { mode: 'cors', credentials: 'omit' });
      const blob = await resp.blob();

                  // Share MP4 directly (UTType public.movie) so WhatsApp accepts
      const mp4File = new File([blob], 'bick.mp4', { type: 'video/mp4' });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [mp4File] })) {
        await navigator.share({ files: [mp4File] });
        return;
      }
      // fallback download
      downloadOriginal(mainUrl, 'bick.mp3');
      return;
    } catch (e) {
      console.error('Safari quick-share failed, falling back to default flow', e);
    }
  }
  console.log('🎵 Starting watermarked share process for:', bickId);
  
  try {
    const ctx = getAudioContext();
    
    // Resume context if suspended (required for Safari)
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    
    console.log('📥 Loading main audio and watermark...');
    
    // 1. Fetch and decode both main audio and watermark in parallel
    const [mainPCM, watermarkPCM] = await Promise.all([
      // Load main audio
      fetch(mainUrl, { mode: 'cors', credentials: 'omit' })
        .then(response => {
          if (!response.ok) {
            throw new Error(`Failed to fetch main audio: ${response.status}`);
          }
          return response.arrayBuffer();
        })
        .then(buffer => ctx.decodeAudioData(buffer)),
      
      // Load watermark audio
      loadWatermarkAudio()
    ]);
    
    console.log('🔧 Concatenating audio:', {
      mainDuration: mainPCM.duration,
      watermarkDuration: watermarkPCM.duration,
      sampleRate: ctx.sampleRate
    });
    
    // 2. Create output buffer with concatenated audio
    const sampleRate = ctx.sampleRate;
    const totalLength = mainPCM.length + watermarkPCM.length;
    const outputBuffer = ctx.createBuffer(1, totalLength, sampleRate);
    const outputData = outputBuffer.getChannelData(0);
    
    // Copy main audio
    const mainData = mainPCM.getChannelData(0);
    outputData.set(mainData, 0);
    
    // Append watermark audio
    const watermarkData = watermarkPCM.getChannelData(0);
    outputData.set(watermarkData, mainPCM.length);
    
    console.log('🎵 Encoding to MP3...');
    
    // 3. Encode to MP3 using lamejs
    const encoder = new lamejs.Mp3Encoder(1, sampleRate, 128); // Mono, 128 kbps
    const CHUNK_SIZE = 1152; // Standard MP3 frame size
    const mp3Parts: Uint8Array[] = [];
    
    // Process audio in chunks
    for (let i = 0; i < outputData.length; i += CHUNK_SIZE) {
      const chunk = outputData.subarray(i, i + CHUNK_SIZE);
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
    
    // Create final MP3 blob with updated filename format
    const mp3Blob = new Blob(mp3Parts, { type: 'audio/mpeg' });
    const mp3File = new File([mp3Blob], 'bick.mp3', { type: 'audio/mpeg' });
    
    console.log('✅ MP3 encoding complete:', {
      originalSize: mp3Blob.size,
      filename: mp3File.name
    });
    
    // 4. Share using Web Share API v2 - FILE ONLY, NO TEXT
    if (navigator.share && navigator.canShare) {
      const shareData = {
        files: [mp3File]
        // Removed title and text - sharing file only
      };
      
      if (navigator.canShare(shareData)) {
        console.log('📤 Sharing file only via Web Share API...');
        await navigator.share(shareData);
        console.log('✅ Share completed successfully');
        return;
      }
    }
    
    // Fallback: Download the file
    console.log('💾 Web Share not supported, falling back to download...');
    const url = URL.createObjectURL(mp3Blob);
    const downloadLink = document.createElement('a');
    downloadLink.href = url;
    downloadLink.download = mp3File.name;
    downloadLink.style.display = 'none';
    
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    
    // Clean up
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 100);
    
    console.log('✅ Watermarked file downloaded');
    
  } catch (error) {
    console.error('❌ Watermarked share failed:', error);
    throw new Error(error instanceof Error ? error.message : 'Failed to create watermarked share');
  }
}

// Enhanced utility function for direct download (no watermark)
export async function downloadOriginal(fileUrl: string, filename: string): Promise<void> {
  console.log('💾 Starting direct download:', filename, 'from:', fileUrl);
  
  try {
    // Fetch the file as a blob to ensure it downloads directly
    console.log('📥 Fetching file for download...');
    const response = await fetch(fileUrl, {
      mode: 'cors',
      credentials: 'omit'
    });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch file: ${response.status} ${response.statusText}`);
    }
    
    const blob = await response.blob();
    console.log('✅ File fetched successfully, size:', blob.size, 'bytes');
    
    // Create blob URL and trigger download
    const blobUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');
    downloadLink.href = blobUrl;
    downloadLink.download = filename;
    downloadLink.style.display = 'none';
    
    // Add to DOM, click, and remove
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    
    // Clean up blob URL after a short delay
    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
      console.log('🧹 Blob URL cleaned up');
    }, 100);
    
    console.log('✅ Direct download initiated successfully');
    
  } catch (error) {
    console.error('❌ Direct download failed:', error);
    
    // Fallback: Try opening in new tab with download attribute
    console.log('🔄 Trying fallback download method...');
    try {
      const downloadLink = document.createElement('a');
      downloadLink.href = fileUrl;
      downloadLink.download = filename;
      downloadLink.target = '_blank';
      downloadLink.rel = 'noopener noreferrer';
      downloadLink.style.display = 'none';
      
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      
      console.log('✅ Fallback download initiated');
      
    } catch (fallbackError) {
      console.error('❌ Fallback download also failed:', fallbackError);
      throw new Error('Download failed. Please try again or check your internet connection.');
    }
  }
}