/**
 * Client-side audio extraction using Web APIs
 * Extracts audio from video files and converts to WebM audio format
 * Enhanced Safari compatibility
 */

import { generateSlug } from '../utils/audio';

export interface AudioExtractionOptions {
  startTime: number;
  endTime: number;
}

export interface ExtractedAudio {
  webmBlob: Blob;
  mp3Blob?: Blob;
  duration: number;
}

export interface ProcessedVideoAudio {
  audioBlob: Blob;
  duration: number;
  slug: string;
}

// Detect Safari browser
const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

/**
 * Process video file to extract audio with slug generation
 */
export async function processVideoToAudio(
  videoFile: File,
  options: AudioExtractionOptions,
  title: string // Add title parameter
): Promise<ProcessedVideoAudio> {
  // Extract audio from video
  const extractedAudio = await extractAudioFromVideo(videoFile, options);
  
  // Generate slug for the audio clip
  const slug = generateSlug(title); // Pass title to generateSlug
  
  // Use WebM blob as the primary audio format
  const audioBlob = extractedAudio.webmBlob;
  
  return {
    audioBlob,
    duration: extractedAudio.duration,
    slug
  };
}

/**
 * Check if MediaRecorder is supported with required codecs
 */
const checkMediaRecorderSupport = (): { supported: boolean; mimeType: string } => {
  if (!MediaRecorder.isTypeSupported) {
    return { supported: false, mimeType: '' };
  }

  // Preferred formats in order of preference
  const formats = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/wav'
  ];

  for (const format of formats) {
    if (MediaRecorder.isTypeSupported(format)) {
      console.log('✅ MediaRecorder supports:', format);
      return { supported: true, mimeType: format };
    }
  }

  console.warn('⚠️ No supported MediaRecorder formats found');
  return { supported: false, mimeType: '' };
};

/**
 * Extract audio from video file using Web APIs
 */
export async function extractAudioFromVideo(
  videoFile: File,
  options: AudioExtractionOptions
): Promise<ExtractedAudio> {
  const { startTime, endTime } = options;
  const duration = endTime - startTime;

  if (duration <= 0 || duration > 10) {
    throw new Error('Duration must be between 0.1 and 10 seconds');
  }

  console.log('🎵 Starting audio extraction:', { 
    startTime, 
    endTime, 
    duration, 
    isSafari,
    fileType: videoFile.type,
    fileSize: videoFile.size
  });

  // Check MediaRecorder support
  const { supported, mimeType } = checkMediaRecorderSupport();
  if (!supported) {
    throw new Error('Your browser does not support audio recording. Please try Chrome or Firefox.');
  }

  // Create video element to load the file
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.preload = 'metadata';
  video.playsInline = true;
  video.muted = false;
  
  // Safari-specific attributes
  if (isSafari) {
    video.setAttribute('webkit-playsinline', 'true');
    video.setAttribute('x-webkit-airplay', 'allow');
  }
  
  const videoUrl = URL.createObjectURL(videoFile);
  
  try {
    // Load video metadata with timeout
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Video loading timeout. Please try a smaller file or different format.'));
      }, 30000); // 30 second timeout

      video.onloadedmetadata = () => {
        clearTimeout(timeout);
        resolve();
      };
      
      video.onerror = () => {
        clearTimeout(timeout);
        const errorMsg = isSafari 
          ? 'Failed to load video in Safari. Please ensure the file is MP4 with H.264 codec.'
          : 'Failed to load video. Please check the file format.';
        reject(new Error(errorMsg));
      };
      
      video.src = videoUrl;
      
      // Safari sometimes needs explicit load
      if (isSafari) {
        video.load();
      }
    });

    console.log('📹 Video loaded, duration:', video.duration, 'Safari:', isSafari);

    // Validate timing
    if (endTime > video.duration) {
      throw new Error('End time exceeds video duration');
    }

    // Set up audio context and media recorder
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Safari requires user interaction for AudioContext
    if (audioContext.state === 'suspended') {
      console.log('🔊 Resuming AudioContext for Safari...');
      await audioContext.resume();
    }

    const mediaRecorder = await setupMediaRecorder(video, audioContext, mimeType);
    
    console.log('🎙️ Media recorder set up, starting extraction...');

    // Record the audio segment
    const webmBlob = await recordAudioSegment(mediaRecorder, video, audioContext, startTime, endTime);
    
    console.log('✅ Audio extraction completed, blob size:', webmBlob.size);

    return {
      webmBlob,
      duration
    };

  } finally {
    URL.revokeObjectURL(videoUrl);
    video.remove();
  }
}

/**
 * Set up MediaRecorder for audio capture with Safari compatibility
 */
async function setupMediaRecorder(
  video: HTMLVideoElement,
  audioContext: AudioContext,
  mimeType: string
): Promise<MediaRecorder> {
  try {
    // Create audio source from video
    const source = audioContext.createMediaElementSource(video);
    
    // Create destination for recording
    const destination = audioContext.createMediaStreamDestination();
    source.connect(destination);
    
    // Also connect to audio context destination so we can hear it (optional)
    source.connect(audioContext.destination);
    
    // Create MediaRecorder with the supported format
    const mediaRecorder = new MediaRecorder(destination.stream, {
      mimeType: mimeType,
      audioBitsPerSecond: isSafari ? 64000 : 128000 // Lower bitrate for Safari
    });

    console.log('🎙️ MediaRecorder created with:', { mimeType, isSafari });
    return mediaRecorder;
    
  } catch (error) {
    console.error('❌ Failed to setup MediaRecorder:', error);
    throw new Error('Failed to set up audio recording. Your browser may not support this feature.');
  }
}

/**
 * Record audio segment from video with enhanced Safari support
 */
async function recordAudioSegment(
  mediaRecorder: MediaRecorder,
  video: HTMLVideoElement,
  audioContext: AudioContext,
  startTime: number,
  endTime: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const chunks: Blob[] = [];
    const duration = (endTime - startTime) * 1000;
    let recordingStarted = false;

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
        console.log('📊 Audio chunk received:', event.data.size, 'bytes');
      }
    };

    mediaRecorder.onstop = () => {
      console.log('⏹️ Recording stopped, chunks:', chunks.length);
      if (chunks.length === 0) {
        console.error('❌ Recording stopped, but no data was captured.');
        reject(new Error('No audio data was recorded. Please try again.'));
        return;
      }
      
      const blob = new Blob(chunks, { type: mediaRecorder.mimeType || 'audio/webm' });
      console.log('✅ Audio blob created:', blob.size, 'bytes, type:', blob.type);
      resolve(blob);
    };

    mediaRecorder.onerror = (event) => {
      console.error('❌ MediaRecorder error:', event);
      const errorMsg = isSafari 
        ? 'Audio recording failed in Safari. Please try Chrome or Firefox for better compatibility.'
        : 'Audio recording failed. Please try again.';
      reject(new Error(errorMsg));
    };

    mediaRecorder.onstart = () => {
      console.log('🎬 MediaRecorder started');
      recordingStarted = true;
    };

    const startRecording = async () => {
      try {
        // Ensure AudioContext is running
        if (audioContext.state === 'suspended') {
          await audioContext.resume();
          console.log('🔊 AudioContext resumed');
        }

        console.log(`🎬 Seeking to ${startTime}s and starting recording for ${duration}ms`);
        
        // Start recording first, then seek and play
        mediaRecorder.start(isSafari ? 500 : 250); // Larger chunks for Safari
        
        // Wait a bit for recording to start
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Seek to start time
        video.currentTime = startTime;
        
        // Wait for seek to complete
        await new Promise<void>((seekResolve) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            seekResolve();
          };
          video.addEventListener('seeked', onSeeked);
          
          // Fallback timeout
          setTimeout(() => {
            video.removeEventListener('seeked', onSeeked);
            seekResolve();
          }, 2000);
        });

        // Start playback
        const playPromise = video.play();
        if (playPromise) {
          await playPromise;
        }

        console.log('▶️ Video playback started');

        // Stop recording after duration
        setTimeout(() => {
          if (mediaRecorder.state === 'recording') {
            console.log('⏰ Duration reached, stopping recording...');
            video.pause();
            mediaRecorder.stop();
          }
        }, duration + (isSafari ? 500 : 100)); // Extra buffer for Safari

      } catch (error) {
        console.error('❌ Recording setup failed:', error);
        if (recordingStarted && mediaRecorder.state === 'recording') {
          mediaRecorder.stop();
        }
        reject(error);
      }
    };

    video.onerror = () => {
      const errorMsg = 'Video playback failed during recording.';
      console.error('❌', errorMsg);
      if (recordingStarted && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
      }
      reject(new Error(errorMsg));
    };

    // Start the recording process
    startRecording().catch(reject);
  });
}

/**
 * Convert WebM audio to MP3 using lamejs (optional)
 */
export async function convertWebMToMp3(webmBlob: Blob): Promise<Blob> {
  // This would use the existing MP3 conversion logic from utils/mp3.ts
  // For now, we'll return the WebM blob as-is since MP3 conversion is complex
  console.log('🎵 MP3 conversion not implemented yet, returning WebM');
  return webmBlob;
}