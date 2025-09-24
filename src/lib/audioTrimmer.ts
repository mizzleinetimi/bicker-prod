/**
 * Client-side audio trimming using Web APIs
 * Trims audio files to specified time ranges
 * Enhanced Safari compatibility
 */

export interface AudioTrimOptions {
  startTime: number;
  endTime: number;
}

export interface TrimmedAudio {
  audioBlob: Blob;
  duration: number;
}

// Detect Safari browser
const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

/**
 * Trim audio file using Web APIs
 */
export async function trimAudioFile(
  audioFile: File,
  options: AudioTrimOptions
): Promise<TrimmedAudio> {
  const { startTime, endTime } = options;
  const duration = endTime - startTime;

  if (duration <= 0 || duration > 10) {
    throw new Error('Duration must be between 0.1 and 10 seconds');
  }

  console.log('✂️ Starting audio trimming:', { 
    startTime, 
    endTime, 
    duration, 
    isSafari,
    fileType: audioFile.type,
    fileSize: audioFile.size
  });

  // Create audio element to load the file
  const audio = document.createElement('audio');
  audio.crossOrigin = 'anonymous';
  audio.preload = 'metadata';
  
  const audioUrl = URL.createObjectURL(audioFile);
  
  try {
    // Load audio metadata with timeout
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Audio loading timeout. Please try a smaller file or different format.'));
      }, 30000); // 30 second timeout

      audio.onloadedmetadata = () => {
        clearTimeout(timeout);
        resolve();
      };
      
      audio.onerror = () => {
        clearTimeout(timeout);
        const errorMsg = isSafari 
          ? 'Failed to load audio in Safari. Please ensure the file is MP3 format.'
          : 'Failed to load audio. Please check the file format.';
        reject(new Error(errorMsg));
      };
      
      audio.src = audioUrl;
      
      // Safari sometimes needs explicit load
      if (isSafari) {
        audio.load();
      }
    });

    console.log('🎵 Audio loaded, duration:', audio.duration, 'Safari:', isSafari);

    // Validate timing
    if (endTime > audio.duration) {
      throw new Error('End time exceeds audio duration');
    }

    // Set up audio context for processing
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Safari requires user interaction for AudioContext
    if (audioContext.state === 'suspended') {
      console.log('🔊 Resuming AudioContext for Safari...');
      await audioContext.resume();
    }

    // Decode the entire audio file
    console.log('🎵 Decoding audio data...');
    const arrayBuffer = await audioFile.arrayBuffer();
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
    
    // Calculate sample positions
    const sampleRate = audioBuffer.sampleRate;
    const startSample = Math.floor(startTime * sampleRate);
    const endSample = Math.floor(endTime * sampleRate);
    const trimmedLength = endSample - startSample;
    
    console.log('📊 Audio processing details:', {
      sampleRate,
      startSample,
      endSample,
      trimmedLength,
      channels: audioBuffer.numberOfChannels
    });

    // Create new buffer for trimmed audio
    const trimmedBuffer = audioContext.createBuffer(
      audioBuffer.numberOfChannels,
      trimmedLength,
      sampleRate
    );

    // Copy the trimmed portion
    for (let channel = 0; channel < audioBuffer.numberOfChannels; channel++) {
      const originalData = audioBuffer.getChannelData(channel);
      const trimmedData = trimmedBuffer.getChannelData(channel);
      
      for (let i = 0; i < trimmedLength; i++) {
        trimmedData[i] = originalData[startSample + i];
      }
    }

    console.log('✂️ Audio trimmed successfully');

    // Convert back to blob
    const trimmedBlob = await audioBufferToBlob(trimmedBuffer, audioContext);
    
    console.log('✅ Audio trimming completed, blob size:', trimmedBlob.size);

    return {
      audioBlob: trimmedBlob,
      duration
    };

  } finally {
    URL.revokeObjectURL(audioUrl);
    audio.remove();
  }
}

/**
 * Convert AudioBuffer to Blob using OfflineAudioContext
 */
async function audioBufferToBlob(audioBuffer: AudioBuffer, audioContext: AudioContext): Promise<Blob> {
  console.log('🔄 Converting AudioBuffer to Blob...');
  
  try {
    // Create offline context for rendering
    const offlineContext = new OfflineAudioContext(
      audioBuffer.numberOfChannels,
      audioBuffer.length,
      audioBuffer.sampleRate
    );

    // Create buffer source
    const source = offlineContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(offlineContext.destination);
    source.start(0);

    // Render the audio
    const renderedBuffer = await offlineContext.startRendering();
    
    // Convert to WAV format (most compatible)
    const wavBlob = audioBufferToWav(renderedBuffer);
    
    console.log('✅ AudioBuffer converted to WAV blob');
    return wavBlob;
    
  } catch (error) {
    console.error('❌ AudioBuffer to Blob conversion failed:', error);
    throw new Error('Failed to process trimmed audio. Please try again.');
  }
}

/**
 * Convert AudioBuffer to WAV Blob
 */
function audioBufferToWav(buffer: AudioBuffer): Blob {
  const length = buffer.length;
  const numberOfChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const bytesPerSample = 2; // 16-bit
  const blockAlign = numberOfChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = length * blockAlign;
  const bufferSize = 44 + dataSize;

  const arrayBuffer = new ArrayBuffer(bufferSize);
  const view = new DataView(arrayBuffer);

  // WAV header
  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, bufferSize - 8, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM format
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numberOfChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // 16-bit
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Convert audio data
  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let channel = 0; channel < numberOfChannels; channel++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[i]));
      view.setInt16(offset, sample * 0x7FFF, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}