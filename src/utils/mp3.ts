import lamejs from '@breezystack/lamejs';
import { isSafari } from './isSafari';

/**
 * Convert Float32Array to Int16Array for MP3 encoding
 */
const f32ToI16 = (f: Float32Array): Int16Array => {
  return Int16Array.from(f.map(s => Math.max(-1, Math.min(1, s)) * 0x7FFF));
};

/**
 * Convert AudioBuffer to MP3 blob using lamejs encoder
 */
export async function audioBufferToMp3(buf: AudioBuffer): Promise<Blob> {
  if (isSafari) {
    throw new Error('MP3 conversion is not supported in Safari due to browser limitations.');
  }

  console.log('🎵 Starting MP3 conversion:', {
    channels: buf.numberOfChannels,
    sampleRate: buf.sampleRate,
    length: buf.length,
    duration: buf.duration
  });

  try {
    const enc = new lamejs.Mp3Encoder(buf.numberOfChannels, buf.sampleRate, 128);
    const chunk = 1152;
    const out: Uint8Array[] = [];
    
    const L = buf.getChannelData(0);
    const R = buf.numberOfChannels === 2 ? buf.getChannelData(1) : null;
    
    console.log('🔄 Processing audio chunks...');
    for (let i = 0; i < L.length; i += chunk) {
      const l = f32ToI16(L.subarray(i, i + chunk));
      const data = R 
        ? enc.encodeBuffer(l, f32ToI16(R.subarray(i, i + chunk)))
        : enc.encodeBuffer(l);
      
      if (data.byteLength > 0) {
        out.push(new Uint8Array(data));
      }
    }
    
    console.log('🏁 Finalizing MP3...');
    const end = enc.flush();
    if (end.byteLength > 0) {
      out.push(new Uint8Array(end));
    }
    
    const blob = new Blob(out, { type: 'audio/mp3' });
    console.log('✅ MP3 conversion complete:', blob.size, 'bytes');
    return blob;
    
  } catch (error) {
    console.error('❌ MP3 conversion failed:', error);
    throw new Error('Failed to convert audio to MP3. Please try downloading the WebM version instead.');
  }
}

/**
 * Fetch audio file and decode to AudioBuffer
 */
export async function fetchAndDecode(url: string, ctx?: AudioContext): Promise<AudioBuffer> {
  if (isSafari && !ctx) {
    throw new Error('AudioContext operations are limited in Safari.');
  }

  const audioContext = ctx || new (window.AudioContext || (window as any).webkitAudioContext)();
  
  console.log('📥 Fetching audio for decoding:', url);
  
  try {
    const response = await fetch(url, {
      mode: 'cors',
      credentials: 'omit'
    });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch audio: ${response.status} ${response.statusText}`);
    }
    
    const arrayBuffer = await response.arrayBuffer();
    console.log('📊 Audio data fetched:', arrayBuffer.byteLength, 'bytes');
    
    // Safari requires user interaction for AudioContext
    if (audioContext.state === 'suspended') {
      console.log('🔊 Resuming AudioContext...');
      await audioContext.resume();
    }
    
    console.log('🎵 Decoding audio data...');
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
    console.log('✅ Audio decoded successfully');
    
    return audioBuffer;
    
  } catch (error) {
    console.error('❌ Audio fetch/decode failed:', error);
    
    if (isSafari) {
      throw new Error('Audio processing failed in Safari. Please try Chrome or Firefox for MP3 conversion.');
    }
    
    throw new Error('Failed to process audio file. Please try again.');
  }
}

/**
 * Trigger download of a blob with given filename
 */
export function download(blob: Blob, name: string): void {
  console.log('💾 Starting download:', name, blob.size, 'bytes');
  
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    // Clean up the blob URL after a short delay
    setTimeout(() => {
      URL.revokeObjectURL(url);
      console.log('🧹 Blob URL cleaned up');
    }, 100);
    
    console.log('✅ Download initiated');
    
  } catch (error) {
    console.error('❌ Download failed:', error);
    
    // Fallback: open in new tab
    try {
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (fallbackError) {
      console.error('❌ Fallback download also failed:', fallbackError);
      throw new Error('Download failed. Please try again.');
    }
  }
}