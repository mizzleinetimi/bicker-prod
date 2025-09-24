import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Play, Pause, Scissors, Upload, Volume2, VolumeX } from 'lucide-react';
import { createAudioClip } from '../lib/audioClipService';
import { useNavigate } from 'react-router-dom';
import AudioWaveform from './AudioWaveform';

interface AudioEditorProps {
  isOpen: boolean;
  onClose: () => void;
  audioFile: File | null;
}

const AudioEditor: React.FC<AudioEditorProps> = ({ isOpen, onClose, audioFile }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(10);
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const [objectUrl, setObjectUrl] = useState<string>('');
  const [processingStep, setProcessingStep] = useState<string>('');
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);
  const navigate = useNavigate();

  // Detect Safari browser
  const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

  // Effect to create/revoke object URL and reset audio states when audioFile changes
  useEffect(() => {
    if (audioFile) {
      const newUrl = URL.createObjectURL(audioFile);
      setObjectUrl(newUrl);
      console.log('🎵 Created Object URL for audio:', {
        fileName: audioFile.name,
        fileSize: audioFile.size,
        fileType: audioFile.type,
        objectUrl: newUrl,
        isSafari
      });

      // Reset states for the new audio
      setDuration(0);
      setCurrentTime(0);
      setStartTime(0);
      setEndTime(10);
      setAudioReady(false);
      setIsPlaying(false);
      setError(null);
      setProcessingStep('');

      return () => {
        console.log('🧹 Revoking Object URL:', newUrl);
        URL.revokeObjectURL(newUrl);
        setObjectUrl('');
      };
    } else {
      if (objectUrl) {
         URL.revokeObjectURL(objectUrl);
      }
      setObjectUrl('');
      setAudioReady(false);
      setDuration(0);
      setCurrentTime(0);
      setStartTime(0);
      setEndTime(10);
      setIsPlaying(false);
    }
  }, [audioFile, isSafari]);

  // Memoized timeupdate handler
  const handleTimeUpdateCallback = useCallback(() => {
    if (audioRef.current) {
      const audio = audioRef.current;
      setCurrentTime(audio.currentTime);

      if (isPlaying && audio.currentTime >= endTime) {
        audio.pause();
      }
    }
  }, [endTime, isPlaying]);

  // Effect for audio event listeners
  useEffect(() => {
    const audio = audioRef.current;

    if (!audio || !objectUrl) {
      if (!objectUrl) setAudioReady(false);
      return;
    }

    const handleLoadedMetadata = () => {
      console.log('📋 Audio metadata loaded:', {
        duration: audio.duration,
        readyState: audio.readyState,
        isSafari
      });
      
      if (audio.duration && audio.duration !== Infinity && audio.duration > 0) {
        setDuration(audio.duration);
        const newEndTime = Math.min(10, audio.duration);
        setEndTime(newEndTime);
        setStartTime(0);
        setCurrentTime(0);
        if (audioRef.current) audioRef.current.currentTime = 0;
        setAudioReady(true);
        console.log('✅ Audio ready for editing');
      } else {
        console.warn('❌ Audio has invalid duration:', audio.duration);
        setError('Audio has an invalid or zero duration. Try a different file.');
        setAudioReady(false);
        setDuration(0);
      }
    };

    const handleCanPlay = () => {
      console.log('🎵 Audio can play, readyState:', audio.readyState);
      if (audio.duration && audio.duration !== Infinity && audio.duration > 0) {
        if (!audioReady || duration !== audio.duration) {
            setDuration(audio.duration);
            setEndTime(prevEndTime => Math.min(prevEndTime, audio.duration));
        }
        setAudioReady(true);
      } else if (!audioReady) {
        setError('Audio cannot be played or has invalid duration.');
        setAudioReady(false);
      }
    };

    const handlePlay = () => {
      console.log('▶️ Audio started playing');
      setIsPlaying(true);
    };

    const handlePause = () => {
      console.log('⏸️ Audio paused');
      setIsPlaying(false);
    };

    const handleError = (e: Event) => {
      console.error('❌ Audio error:', audio.error, e);
      let message = 'Failed to load audio.';
      if (audio.error) {
        switch (audio.error.code) {
          case MediaError.MEDIA_ERR_ABORTED: message = 'Audio loading aborted.'; break;
          case MediaError.MEDIA_ERR_NETWORK: message = 'A network error occurred while fetching the audio.'; break;
          case MediaError.MEDIA_ERR_DECODE: message = 'Audio decoding error. The file might be corrupted or in an unsupported format.'; break;
          case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED: 
            message = isSafari 
              ? 'Audio format not supported in Safari. Please try MP3 format.'
              : 'Audio format not supported. Please try a different file type (e.g., MP3, WAV).'; 
            break;
          default: message = 'An unknown error occurred while loading the audio.';
        }
      }
      setError(message + ' Please try a different file.');
      setAudioReady(false);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('timeupdate', handleTimeUpdateCallback);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('error', handleError);

    // Safari requires explicit load() call in some cases
    if (isSafari && audio.readyState === 0) {
      console.log('🍎 Safari: Explicitly calling audio.load()');
      audio.load();
    }

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('timeupdate', handleTimeUpdateCallback);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('error', handleError);
    };
  }, [objectUrl, handleTimeUpdateCallback, audioReady, duration, isSafari]);

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      console.log('📝 Audio editor opened');
      setTitle('');
      setTags('');
      setRightsConfirmed(false);
      setIsProcessing(false);
      setProcessingStep('');

      if (!audioFile) {
        setStartTime(0);
        setEndTime(10);
        setDuration(0);
        setCurrentTime(0);
        setAudioReady(false);
        setIsPlaying(false);
        setError(null);
        if (audioRef.current) {
            audioRef.current.currentTime = 0;
        }
      }
    } else {
      console.log('📝 Audio editor closed');
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
    }
  }, [isOpen, audioFile]);

  const togglePlay = async () => {
    if (!audioRef.current || !audioReady) {
      console.log('❌ Cannot play: audio not ready');
      setError('Audio is not ready to play. Please wait for it to load or try a different file.');
      return;
    }
    
    const audio = audioRef.current;
    console.log('🎮 Toggle play requested, current state:', { isPlaying, currentTime: audio.currentTime });
    
    try {
      if (isPlaying) {
        console.log('⏸️ Pausing audio...');
        audio.pause();
      } else {
        if (audio.currentTime < startTime || audio.currentTime >= endTime) {
          console.log('⏰ Setting audio time to start:', startTime);
          audio.currentTime = startTime;
          
          // Safari sometimes needs a small delay after seeking
          if (isSafari) {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
        }
        if (audio.currentTime >= audio.duration && audio.duration > 0) {
            audio.currentTime = startTime;
            if (isSafari) {
              await new Promise(resolve => setTimeout(resolve, 100));
            }
        }
        console.log('▶️ Playing audio...');
        
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          await playPromise;
        }
      }
    } catch (err: any) {
      console.error('❌ Play/pause failed:', err);
      let errorMessage = 'Failed to play audio.';
      
      if (err.name === 'NotAllowedError') {
        errorMessage = isSafari 
          ? 'Safari requires user interaction to play audio. Please click the play button.'
          : 'Browser blocked audio playback. Please interact with the page first.';
      } else if (err.name === 'NotSupportedError') {
        errorMessage = isSafari
          ? 'Audio format not supported in Safari. Please use MP3 format.'
          : 'Audio format not supported by your browser.';
      }
      
      setError(errorMessage);
      setIsPlaying(false);
    }
  };

  const handleSeek = useCallback((time: number) => {
    if (audioRef.current && audioReady) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  }, [audioReady]);

  const handleAutoTrim = () => {
    console.log('✂️ Auto-trim requested');
    if (duration > 0 && audioRef.current) {
      const clipDurationTarget = Math.min(10, duration);
      setStartTime(0);
      setEndTime(clipDurationTarget);
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      if (isPlaying) audioRef.current.pause();
      console.log('✅ Auto-trim completed:', { startTime: 0, endTime: clipDurationTarget });
    }
  };

  const handleStartTimeChange = useCallback((value: number) => {
    if (duration <= 0) return;
    const newStartTime = Math.max(0, Math.min(value, duration - 0.1));
    console.log('⏰ Start time changed:', { from: startTime, to: newStartTime });
    setStartTime(newStartTime);
    if (endTime <= newStartTime) {
      setEndTime(Math.min(newStartTime + Math.min(10, duration - newStartTime), duration));
    }
  }, [duration, startTime, endTime]);

  const handleEndTimeChange = useCallback((value: number) => {
    if (duration <= 0) return;
    const maxClipDuration = 10;
    const newEndTime = Math.max(
        startTime + 0.1,
        Math.min(value, duration, startTime + maxClipDuration)
    );
    console.log('⏰ End time changed:', { from: endTime, to: newEndTime });
    setEndTime(newEndTime);
  }, [duration, startTime, endTime]);

  const toggleMute = () => {
    if (audioRef.current) {
      const newMuted = !isMuted;
      audioRef.current.muted = newMuted;
      setIsMuted(newMuted);
    }
  };

  const updateVolume = (val: number) => {
    const newVol = Math.max(0, Math.min(1, val));
    setVolume(newVol);
    if (audioRef.current) {
      audioRef.current.volume = newVol;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    updateVolume(parseFloat(e.target.value));
  };

  const handleVolumeTap = (e: React.MouseEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const rect = input.getBoundingClientRect();
    const tapX = e.clientX - rect.left;
    const ratio = tapX / rect.width;
    const min = parseFloat(input.min || '0');
    const max = parseFloat(input.max || '1');
    updateVolume(min + ratio * (max - min));
  };

  const handleCreateBick = async () => {
    console.log('🚀 Create Bick button clicked');
    console.log('📋 Current state:', {
      hasAudioFile: !!audioFile,
      title: title.trim(),
      tags: tags.trim(),
      rightsConfirmed,
      audioReady,
      startTime,
      endTime,
      clipDuration: endTime - startTime,
      isSafari
    });

    if (!audioFile || !title.trim() || !tags.trim() || !rightsConfirmed || !audioReady) {
        const missingItems = [];
        if (!audioFile) missingItems.push('audio file');
        if (!title.trim()) missingItems.push('title');
        if (!tags.trim()) missingItems.push('tags');
        if (!rightsConfirmed) missingItems.push('rights confirmation');
        if (!audioReady) missingItems.push('audio ready state');
        
        const errorMsg = `Please ensure the following are set: ${missingItems.join(', ')}`;
        console.error('❌ Validation failed:', errorMsg);
        setError(errorMsg);
        return;
    }
    
    setIsProcessing(true);
    setError(null);
    setProcessingStep('Processing audio clip...');
    console.log('⏳ Starting audio clip creation process...');
    
    try {
      const tagsArray = tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0).slice(0, 10);
      console.log('📝 Processed tags:', tagsArray);
      
      const result = await createAudioClip({ 
        audioFile, 
        startTime, 
        endTime, 
        title: title.trim(), 
        tags: tagsArray 
      });
      
      if (result.success && result.clip) {
        console.log('🎉 Audio clip created successfully, navigating to:', `/b/${result.clip.slug}`);
        setProcessingStep('Complete! Redirecting...');
        navigate(`/b/${result.clip.slug}`);
        onClose();
      } else {
        console.error('❌ Audio clip creation failed:', result.error);
        setError(result.error || 'Failed to create audio clip');
      }
    } catch (err: any) {
      console.error('💥 Unexpected error during audio clip creation:', err);
      let errorMessage = 'An unexpected error occurred during audio clip creation';
      
      if (err instanceof Error) {
        errorMessage = err.message;
      }
      
      setError(errorMessage);
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
      console.log('⏹️ Audio clip creation process finished');
    }
  };

  if (!isOpen) return null;

  const clipDuration = Math.max(0, endTime - startTime);
  const isValidClip = clipDuration >= 0.1 && clipDuration <= 10.05;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 rounded-2xl shadow-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-white">Edit Your Audio Clip</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors" disabled={isProcessing}>
              <X className="w-6 h-6" />
            </button>
          </div>

          {isSafari && (
            <div className="mb-6 p-4 bg-blue-900/50 border border-blue-500 rounded-xl text-blue-200">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">🍎</span>
                <span className="font-semibold">Safari Detected</span>
              </div>
              <p className="text-sm">
                For best results, use MP3 files. Some features may work better in Chrome or Firefox.
              </p>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 bg-red-900/50 border border-red-500 rounded-xl text-red-200">
              {error}
            </div>
          )}

          {isProcessing && (
            <div className="mb-6 p-4 bg-blue-900/50 border border-blue-500 rounded-xl text-blue-200">
              <div className="flex items-center gap-3">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-400"></div>
                <span>{processingStep || 'Processing your audio clip...'}</span>
              </div>
            </div>
          )}

          {objectUrl && (
            <div className="mb-6">
              {/* Audio Controls */}
              <div className="mb-4 flex items-center gap-4">
                <button
                  onClick={togglePlay}
                  className="btn-primary flex items-center gap-2"
                  disabled={isProcessing || !audioReady}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {isPlaying ? 'Pause' : 'Play Preview'}
                </button>
                
                <button
                  onClick={handleAutoTrim}
                  className="btn-secondary flex items-center gap-2"
                  disabled={isProcessing || !audioReady || duration <= 0}
                >
                  <Scissors className="w-4 h-4" />
                  Auto-Trim (10s)
                </button>

                {/* Volume Controls */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleMute}
                    className="p-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors"
                    disabled={isProcessing || !audioReady}
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={volume}
                    onChange={handleVolumeChange}
                    onClick={handleVolumeTap}
                    disabled={isProcessing || !audioReady}
                    className="w-20"
                  />
                </div>
                
                {audioReady && duration > 0 && (
                  <span className="text-sm text-gray-400">
                    {duration.toFixed(1)}s total
                  </span>
                )}
                
                {!audioReady && audioFile && (
                  <span className="text-sm text-yellow-400">
                    {isSafari ? 'Loading audio (Safari)...' : 'Loading audio...'}
                  </span>
                )}
              </div>

              {/* Audio Waveform */}
              {audioReady && duration > 0 && (
                <div className="mt-6">
                  <AudioWaveform
                    audioRef={audioRef}
                    startTime={startTime}
                    endTime={endTime}
                    onStartTimeChange={handleStartTimeChange}
                    onEndTimeChange={handleEndTimeChange}
                    onSeek={handleSeek}
                    isPlaying={isPlaying}
                    onTogglePlay={togglePlay}
                    disabled={isProcessing}
                    maxDuration={10}
                  />
                </div>
              )}

              {/* Hidden audio element */}
              <audio
                ref={audioRef}
                src={objectUrl}
                preload="metadata"
                style={{ display: 'none' }}
              />
            </div>
          )}

          <div className="space-y-4 mt-6">
            <div>
              <label htmlFor="clipTitle" className="block text-sm font-medium text-white mb-2">
                Title *
              </label>
              <input
                id="clipTitle"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Give your audio clip a catchy title..."
                className="w-full px-3 py-2 bg-gray-800 text-white rounded-xl border border-gray-700 focus:border-bickqr-yellow focus:outline-none"
                required
                disabled={isProcessing}
                maxLength={100}
              />
            </div>

            <div>
              <label htmlFor="clipTags" className="block text-sm font-medium text-white mb-2">
                Tags *
              </label>
              <input
                id="clipTags"
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="funny, music, voice (comma separated)"
                className="w-full px-3 py-2 bg-gray-800 text-white rounded-xl border border-gray-700 focus:border-bickqr-yellow focus:outline-none"
                required
                disabled={isProcessing}
              />
              <p className="text-xs text-gray-400 mt-1">
                Separate tags with commas. Max 10 tags. Required for discoverability.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="rights-checkbox"
                checked={rightsConfirmed}
                onChange={(e) => setRightsConfirmed(e.target.checked)}
                className="w-4 h-4 text-bickqr-red bg-gray-800 border-gray-600 rounded focus:ring-bickqr-red focus:ring-offset-gray-900"
                required
                disabled={isProcessing}
              />
              <label htmlFor="rights-checkbox" className="text-sm text-gray-300">
                I confirm I own the rights to this content or have permission to use it
              </label>
            </div>

            <button
              onClick={handleCreateBick}
              disabled={!title.trim() || !tags.trim() || !rightsConfirmed || !isValidClip || isProcessing || !audioReady}
              className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isProcessing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Creating Audio Clip...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Create Audio Clip
                </>
              )}
            </button>
            
            {!isValidClip && audioReady && duration > 0 && (
              <p className="text-red-400 text-sm text-center">
                Clip duration must be between 0.1 and 10 seconds. Current: {clipDuration.toFixed(1)}s
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AudioEditor;