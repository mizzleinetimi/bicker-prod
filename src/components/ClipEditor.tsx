import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Play, Pause, Scissors, Upload } from 'lucide-react';
import { createClip } from '../lib/clipService';
import { useNavigate } from 'react-router-dom';
import VideoTimelineSlider from './VideoTimelineSlider';

interface ClipEditorProps {
  isOpen: boolean;
  onClose: () => void;
  videoFile: File | null;
}

const ClipEditor: React.FC<ClipEditorProps> = ({ isOpen, onClose, videoFile }) => {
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
  const [videoReady, setVideoReady] = useState(false);
  const [objectUrl, setObjectUrl] = useState<string>('');
  const [processingStep, setProcessingStep] = useState<string>('');
  const [userInteracted, setUserInteracted] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const navigate = useNavigate();

  // Detect Safari browser
  const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

  // Effect to create/revoke object URL and reset video states when videoFile changes
  useEffect(() => {
    if (videoFile) {
      const newUrl = URL.createObjectURL(videoFile);
      setObjectUrl(newUrl);
      console.log('🎬 Created Object URL for video:', {
        fileName: videoFile.name,
        fileSize: videoFile.size,
        fileType: videoFile.type,
        objectUrl: newUrl,
        isSafari
      });

      // Reset states for the new video
      setDuration(0);
      setCurrentTime(0);
      setStartTime(0);
      setEndTime(10);
      setVideoReady(false);
      setIsPlaying(false);
      setError(null);
      setProcessingStep('');
      setUserInteracted(false);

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
      setVideoReady(false);
      setDuration(0);
      setCurrentTime(0);
      setStartTime(0);
      setEndTime(10);
      setIsPlaying(false);
      setUserInteracted(false);
    }
  }, [videoFile, isSafari]);

  // Memoized timeupdate handler
  const handleTimeUpdateCallback = useCallback(() => {
    if (videoRef.current) {
      const video = videoRef.current;
      setCurrentTime(video.currentTime);

      if (isPlaying && video.currentTime >= endTime) {
        video.pause();
      }
    }
  }, [endTime, isPlaying]);

  // Effect for video event listeners
  useEffect(() => {
    const video = videoRef.current;

    if (!video || !objectUrl) {
      if (!objectUrl) setVideoReady(false);
      return;
    }

    const handleLoadedMetadata = () => {
      console.log('📋 Video metadata loaded:', {
        duration: video.duration,
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
        readyState: video.readyState,
        isSafari
      });
      
      if (video.duration && video.duration !== Infinity && video.duration > 0) {
        setDuration(video.duration);
        const newEndTime = Math.min(10, video.duration);
        setEndTime(newEndTime);
        setStartTime(0);
        setCurrentTime(0);
        if (videoRef.current) videoRef.current.currentTime = 0;
        setVideoReady(true);
        console.log('✅ Video ready for editing');
      } else {
        console.warn('❌ Video has invalid duration:', video.duration);
        setError('Video has an invalid or zero duration. Try a different file.');
        setVideoReady(false);
        setDuration(0);
      }
    };

    const handleCanPlay = () => {
      console.log('🎥 Video can play, readyState:', video.readyState);
      if (video.duration && video.duration !== Infinity && video.duration > 0) {
        if (!videoReady || duration !== video.duration) {
            setDuration(video.duration);
            setEndTime(prevEndTime => Math.min(prevEndTime, video.duration));
        }
        setVideoReady(true);
      } else if (!videoReady) {
        setError('Video cannot be played or has invalid duration.');
        setVideoReady(false);
      }
    };

    const handlePlay = () => {
      console.log('▶️ Video started playing');
      setIsPlaying(true);
    };

    const handlePause = () => {
      console.log('⏸️ Video paused');
      setIsPlaying(false);
    };

    const handleError = (e: Event) => {
      console.error('❌ Video error:', video.error, e);
      let message = 'Failed to load video.';
      if (video.error) {
        switch (video.error.code) {
          case MediaError.MEDIA_ERR_ABORTED: message = 'Video loading aborted.'; break;
          case MediaError.MEDIA_ERR_NETWORK: message = 'A network error occurred while fetching the video.'; break;
          case MediaError.MEDIA_ERR_DECODE: message = 'Video decoding error. The file might be corrupted or in an unsupported format.'; break;
          case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED: 
            message = isSafari 
              ? 'Video format not supported in Safari. Please try MP4 format with H.264 codec.'
              : 'Video format not supported. Please try a different file type (e.g., MP4, WebM).'; 
            break;
          default: message = 'An unknown error occurred while loading the video.';
        }
      }
      setError(message + ' Please try a different file.');
      setVideoReady(false);
    };

    // Safari-specific event handling
    const handleLoadStart = () => {
      console.log('🔄 Video load started (Safari compatibility)');
    };

    const handleSeeked = () => {
      console.log('⏰ Video seeked successfully');
    };

    video.addEventListener('loadstart', handleLoadStart);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('timeupdate', handleTimeUpdateCallback);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('error', handleError);
    video.addEventListener('seeked', handleSeeked);

    // Safari requires explicit load() call in some cases
    if (isSafari && video.readyState === 0) {
      console.log('🍎 Safari: Explicitly calling video.load()');
      video.load();
    }

    return () => {
      video.removeEventListener('loadstart', handleLoadStart);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('timeupdate', handleTimeUpdateCallback);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('error', handleError);
      video.removeEventListener('seeked', handleSeeked);
    };
  }, [objectUrl, handleTimeUpdateCallback, videoReady, duration, isSafari]);

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      console.log('📝 Clip editor opened');
      setTitle('');
      setTags('');
      setRightsConfirmed(false);
      setIsProcessing(false);
      setProcessingStep('');
      setUserInteracted(false);

      if (!videoFile) {
        setStartTime(0);
        setEndTime(10);
        setDuration(0);
        setCurrentTime(0);
        setVideoReady(false);
        setIsPlaying(false);
        setError(null);
        if (videoRef.current) {
            videoRef.current.currentTime = 0;
        }
      }
    } else {
      console.log('📝 Clip editor closed');
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
    }
  }, [isOpen, videoFile]);

  const togglePlay = async () => {
    if (!videoRef.current || !videoReady) {
      console.log('❌ Cannot play: video not ready');
      setError('Video is not ready to play. Please wait for it to load or try a different file.');
      return;
    }
    
    const video = videoRef.current;
    console.log('🎮 Toggle play requested, current state:', { isPlaying, currentTime: video.currentTime });
    
    // Mark user interaction for Safari autoplay policy
    if (!userInteracted) {
      setUserInteracted(true);
    }
    
    try {
      if (isPlaying) {
        console.log('⏸️ Pausing video...');
        video.pause();
      } else {
        if (video.currentTime < startTime || video.currentTime >= endTime) {
          console.log('⏰ Setting video time to start:', startTime);
          video.currentTime = startTime;
          
          // Safari sometimes needs a small delay after seeking
          if (isSafari) {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
        }
        if (video.currentTime >= video.duration && video.duration > 0) {
            video.currentTime = startTime;
            if (isSafari) {
              await new Promise(resolve => setTimeout(resolve, 100));
            }
        }
        console.log('▶️ Playing video...');
        
        // Safari requires user gesture for play
        const playPromise = video.play();
        if (playPromise !== undefined) {
          await playPromise;
        }
      }
    } catch (err: any) {
      console.error('❌ Play/pause failed:', err);
      let errorMessage = 'Failed to play video.';
      
      if (err.name === 'NotAllowedError') {
        errorMessage = isSafari 
          ? 'Safari requires user interaction to play video. Please click the play button.'
          : 'Browser blocked video playback. Please interact with the page first.';
      } else if (err.name === 'NotSupportedError') {
        errorMessage = isSafari
          ? 'Video format not supported in Safari. Please use MP4 with H.264 codec.'
          : 'Video format not supported by your browser.';
      }
      
      setError(errorMessage);
      setIsPlaying(false);
    }
  };

  const handleSeek = useCallback((time: number) => {
    if (videoRef.current && videoReady) {
      videoRef.current.currentTime = time;
      setCurrentTime(time);
    }
  }, [videoReady]);

  const handleAutoTrim = () => {
    console.log('✂️ Auto-trim requested');
    if (duration > 0 && videoRef.current) {
      const clipDurationTarget = Math.min(10, duration);
      setStartTime(0);
      setEndTime(clipDurationTarget);
      videoRef.current.currentTime = 0;
      setCurrentTime(0);
      if (isPlaying) videoRef.current.pause();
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

  const handleCreateBick = async () => {
    console.log('🚀 Create Bick button clicked');
    console.log('📋 Current state:', {
      hasVideoFile: !!videoFile,
      title: title.trim(),
      tags: tags.trim(),
      rightsConfirmed,
      videoReady,
      startTime,
      endTime,
      clipDuration: endTime - startTime,
      isSafari
    });

    if (!videoFile || !title.trim() || !tags.trim() || !rightsConfirmed || !videoReady) {
        const missingItems = [];
        if (!videoFile) missingItems.push('video file');
        if (!title.trim()) missingItems.push('title');
        if (!tags.trim()) missingItems.push('tags');
        if (!rightsConfirmed) missingItems.push('rights confirmation');
        if (!videoReady) missingItems.push('video ready state');
        
        const errorMsg = `Please ensure the following are set: ${missingItems.join(', ')}`;
        console.error('❌ Validation failed:', errorMsg);
        setError(errorMsg);
        return;
    }
    
    setIsProcessing(true);
    setError(null);
    setProcessingStep(isSafari ? 'Processing audio (Safari mode)...' : 'Extracting audio from video...');
    console.log('⏳ Starting clip creation process...');
    
    try {
      const tagsArray = tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0).slice(0, 10);
      console.log('📝 Processed tags:', tagsArray);
      
      const result = await createClip({ 
        videoFile, 
        startTime, 
        endTime, 
        title: title.trim(), 
        tags: tagsArray 
      });
      
      if (result.success && result.clip) {
        console.log('🎉 Clip created successfully, navigating to:', `/b/${result.clip.slug}`);
        setProcessingStep('Complete! Redirecting...');
        navigate(`/b/${result.clip.slug}`);
        onClose();
      } else {
        console.error('❌ Clip creation failed:', result.error);
        setError(result.error || 'Failed to create clip');
      }
    } catch (err: any) {
      console.error('💥 Unexpected error during clip creation:', err);
      let errorMessage = 'An unexpected error occurred during clip creation';
      
      if (err instanceof Error) {
        errorMessage = err.message;
      }
      
      // Safari-specific error handling
      if (isSafari && errorMessage.includes('MediaRecorder')) {
        errorMessage = 'Safari has limited audio recording support. Please try using Chrome or Firefox for best results.';
      }
      
      setError(errorMessage);
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
      console.log('⏹️ Clip creation process finished');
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
            <h2 className="text-2xl font-bold text-white">Create Your Bick</h2>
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
                For best results, use MP4 files with H.264 codec. Some features may work better in Chrome or Firefox.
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
                <span>{processingStep || 'Processing your Bick...'}</span>
              </div>
            </div>
          )}

          {objectUrl && (
            <div className="mb-6">
              <video
                ref={videoRef}
                src={objectUrl}
                className="w-full rounded-xl bg-black"
                controls={false}
                preload="metadata"
                playsInline
                muted={false}
                style={{ maxHeight: '300px' }}
                onContextMenu={(e) => e.preventDefault()}
                // Safari-specific attributes
                webkit-playsinline="true"
                x-webkit-airplay="allow"
              />
              
              <div className="mt-4 flex items-center gap-4">
                <button
                  onClick={togglePlay}
                  className="btn-primary flex items-center gap-2"
                  disabled={isProcessing || !videoReady}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {isPlaying ? 'Pause' : 'Play Preview'}
                </button>
                
                <button
                  onClick={handleAutoTrim}
                  className="btn-secondary flex items-center gap-2"
                  disabled={isProcessing || !videoReady || duration <= 0}
                >
                  <Scissors className="w-4 h-4" />
                  Auto-Trim (10s)
                </button>
                
                {videoReady && duration > 0 && (
                  <span className="text-sm text-gray-400">
                    {duration.toFixed(1)}s total
                  </span>
                )}
                
                {!videoReady && videoFile && (
                  <span className="text-sm text-yellow-400">
                    {isSafari ? 'Loading video (Safari)...' : 'Loading video...'}
                  </span>
                )}
              </div>

              {/* Advanced Timeline Slider */}
              {videoReady && duration > 0 && (
                <div className="mt-6">
                  <VideoTimelineSlider
                    videoRef={videoRef}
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
                placeholder="Give your Bick a catchy title..."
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
                placeholder="funny, meme, viral (comma separated)"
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
              disabled={!title.trim() || !tags.trim() || !rightsConfirmed || !isValidClip || isProcessing || !videoReady}
              className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isProcessing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Creating Bick...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Create Bick
                </>
              )}
            </button>
            
            {!isValidClip && videoReady && duration > 0 && (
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

export default ClipEditor;