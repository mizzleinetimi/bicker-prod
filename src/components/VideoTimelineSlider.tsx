import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Play, Pause, SkipBack, SkipForward } from 'lucide-react';

interface VideoTimelineSliderProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  startTime: number;
  endTime: number;
  onStartTimeChange: (time: number) => void;
  onEndTimeChange: (time: number) => void;
  onSeek: (time: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  disabled?: boolean;
  maxDuration?: number;
}

interface VideoMetadata {
  duration: number;
  width: number;
  height: number;
  loaded: boolean;
}

const VideoTimelineSlider: React.FC<VideoTimelineSliderProps> = ({
  videoRef,
  startTime,
  endTime,
  onStartTimeChange,
  onEndTimeChange,
  onSeek,
  isPlaying,
  onTogglePlay,
  disabled = false,
  maxDuration = 10
}) => {
  const [currentTime, setCurrentTime] = useState(0);
  const [isDragging, setIsDragging] = useState<'start' | 'end' | 'current' | null>(null);
  const [videoMetadata, setVideoMetadata] = useState<VideoMetadata>({
    duration: 0,
    width: 0,
    height: 0,
    loaded: false
  });
  const [startTimeInput, setStartTimeInput] = useState('00:00:00.000');
  const [endTimeInput, setEndTimeInput] = useState('00:00:10.000');
  const [currentTimeInput, setCurrentTimeInput] = useState('00:00:00.000');
  const [thumbnails, setThumbnails] = useState<{ [key: number]: string }>({});
  const [hoveredTime, setHoveredTime] = useState<number | null>(null);
  const [inputErrors, setInputErrors] = useState<{ start?: string; end?: string; current?: string }>({});

  const sliderRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number>();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const thumbnailCacheRef = useRef<{ [key: number]: string }>({});

  // Format time to HH:MM:SS.ms
  const formatTime = useCallback((seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 1000);
    
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
  }, []);

  // Parse time from HH:MM:SS.ms format
  const parseTime = useCallback((timeString: string): number => {
    const parts = timeString.split(':');
    if (parts.length !== 3) return 0;
    
    const hours = parseInt(parts[0], 10) || 0;
    const minutes = parseInt(parts[1], 10) || 0;
    const secondsParts = parts[2].split('.');
    const seconds = parseInt(secondsParts[0], 10) || 0;
    const ms = parseInt(secondsParts[1]?.padEnd(3, '0').slice(0, 3), 10) || 0;
    
    return hours * 3600 + minutes * 60 + seconds + ms / 1000;
  }, []);

  // Validate time input
  const validateTime = useCallback((time: number, type: 'start' | 'end' | 'current'): string | null => {
    if (isNaN(time) || time < 0) return 'Invalid time format';
    if (time > videoMetadata.duration) return 'Time exceeds video duration';
    
    if (type === 'start') {
      if (time >= endTime) return 'Start time must be before end time';
    } else if (type === 'end') {
      if (time <= startTime) return 'End time must be after start time';
      if (time - startTime > maxDuration) return `Duration cannot exceed ${maxDuration} seconds`;
    }
    
    return null;
  }, [videoMetadata.duration, startTime, endTime, maxDuration]);

  // Generate thumbnail at specific time
  const generateThumbnail = useCallback(async (time: number): Promise<string> => {
    if (!videoRef.current || !canvasRef.current || !videoMetadata.loaded) return '';
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // Check cache first
    const cacheKey = Math.floor(time * 10) / 10; // Cache every 0.1 seconds
    if (thumbnailCacheRef.current[cacheKey]) {
      return thumbnailCacheRef.current[cacheKey];
    }

    return new Promise((resolve) => {
      const originalTime = video.currentTime;
      
      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked);
        
        // Set canvas size
        canvas.width = 160;
        canvas.height = 90;
        
        // Draw video frame
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Convert to data URL
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        
        // Cache the thumbnail
        thumbnailCacheRef.current[cacheKey] = dataUrl;
        
        // Restore original time
        video.currentTime = originalTime;
        
        resolve(dataUrl);
      };
      
      video.addEventListener('seeked', onSeeked);
      video.currentTime = time;
    });
  }, [videoRef, videoMetadata.loaded]);

  // Update video metadata when video loads
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      setVideoMetadata({
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
        loaded: true
      });
    };

    const handleTimeUpdate = () => {
      if (!isDragging) {
        setCurrentTime(video.currentTime);
      }
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('timeupdate', handleTimeUpdate);

    // If video is already loaded
    if (video.readyState >= 1) {
      handleLoadedMetadata();
    }

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [videoRef, isDragging]);

  // Update input fields when times change
  useEffect(() => {
    setStartTimeInput(formatTime(startTime));
  }, [startTime, formatTime]);

  useEffect(() => {
    setEndTimeInput(formatTime(endTime));
  }, [endTime, formatTime]);

  useEffect(() => {
    setCurrentTimeInput(formatTime(currentTime));
  }, [currentTime, formatTime]);

  // High-frequency time updates during playback
  useEffect(() => {
    if (isPlaying && !isDragging) {
      const updateTime = () => {
        if (videoRef.current) {
          setCurrentTime(videoRef.current.currentTime);
        }
        animationFrameRef.current = requestAnimationFrame(updateTime);
      };
      animationFrameRef.current = requestAnimationFrame(updateTime);
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isPlaying, isDragging, videoRef]);

  // Calculate positions
  const getTimeFromPosition = useCallback((clientX: number): number => {
    if (!sliderRef.current) return 0;
    
    const rect = sliderRef.current.getBoundingClientRect();
    const position = (clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(videoMetadata.duration, position * videoMetadata.duration));
  }, [videoMetadata.duration]);

  const getPositionFromTime = useCallback((time: number): number => {
    if (videoMetadata.duration === 0) return 0;
    return (time / videoMetadata.duration) * 100;
  }, [videoMetadata.duration]);

  // Mouse event handlers
  const handleMouseDown = useCallback((e: React.MouseEvent, type: 'start' | 'end' | 'current') => {
    if (disabled) return;
    
    e.preventDefault();
    setIsDragging(type);
    
    const handleMouseMove = (e: MouseEvent) => {
      const time = getTimeFromPosition(e.clientX);
      
      if (type === 'start') {
        const maxStart = Math.min(endTime - 0.1, videoMetadata.duration - 0.1);
        const newStartTime = Math.max(0, Math.min(time, maxStart));
        onStartTimeChange(newStartTime);
      } else if (type === 'end') {
        const minEnd = Math.max(startTime + 0.1, 0.1);
        const maxEnd = Math.min(startTime + maxDuration, videoMetadata.duration);
        const newEndTime = Math.max(minEnd, Math.min(time, maxEnd));
        onEndTimeChange(newEndTime);
      } else if (type === 'current') {
        const newTime = Math.max(0, Math.min(time, videoMetadata.duration));
        setCurrentTime(newTime);
        onSeek(newTime);
      }
    };
    
    const handleMouseUp = () => {
      setIsDragging(null);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [disabled, getTimeFromPosition, startTime, endTime, videoMetadata.duration, maxDuration, onStartTimeChange, onEndTimeChange, onSeek]);

  // Slider click handler
  const handleSliderClick = useCallback((e: React.MouseEvent) => {
    if (disabled || isDragging) return;
    
    const time = getTimeFromPosition(e.clientX);
    setCurrentTime(time);
    onSeek(time);
  }, [disabled, isDragging, getTimeFromPosition, onSeek]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (disabled || document.activeElement?.tagName === 'INPUT') return;
      
      const step = e.shiftKey ? 1 : 0.1; // Frame-by-frame with shift
      
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          const newTime = Math.max(0, currentTime - step);
          setCurrentTime(newTime);
          onSeek(newTime);
          break;
        case 'ArrowRight':
          e.preventDefault();
          const nextTime = Math.min(videoMetadata.duration, currentTime + step);
          setCurrentTime(nextTime);
          onSeek(nextTime);
          break;
        case ' ':
          e.preventDefault();
          onTogglePlay();
          break;
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [disabled, currentTime, videoMetadata.duration, onSeek, onTogglePlay]);

  // Handle input changes
  const handleTimeInputChange = useCallback((value: string, type: 'start' | 'end' | 'current') => {
    const time = parseTime(value);
    const error = validateTime(time, type);
    
    setInputErrors(prev => ({ ...prev, [type]: error || undefined }));
    
    if (!error) {
      if (type === 'start') {
        onStartTimeChange(time);
      } else if (type === 'end') {
        onEndTimeChange(time);
      } else if (type === 'current') {
        setCurrentTime(time);
        onSeek(time);
      }
    }
    
    // Update input field regardless of validation
    if (type === 'start') {
      setStartTimeInput(value);
    } else if (type === 'end') {
      setEndTimeInput(value);
    } else if (type === 'current') {
      setCurrentTimeInput(value);
    }
  }, [parseTime, validateTime, onStartTimeChange, onEndTimeChange, onSeek]);

  // Generate tick marks
  const tickMarks = useMemo(() => {
    if (videoMetadata.duration === 0) return [];
    
    const ticks = [];
    const interval = 5; // 5 second intervals
    
    for (let i = 0; i <= videoMetadata.duration; i += interval) {
      ticks.push({
        time: i,
        position: getPositionFromTime(i),
        label: formatTime(i)
      });
    }
    
    return ticks;
  }, [videoMetadata.duration, getPositionFromTime, formatTime]);

  // Handle hover for thumbnails
  const handleMouseMove = useCallback(async (e: React.MouseEvent) => {
    if (!sliderRef.current || disabled) return;
    
    const time = getTimeFromPosition(e.clientX);
    setHoveredTime(time);
    
    // Generate thumbnail if not cached
    if (videoMetadata.loaded && !thumbnails[Math.floor(time)]) {
      try {
        const thumbnail = await generateThumbnail(time);
        if (thumbnail) {
          setThumbnails(prev => ({ ...prev, [Math.floor(time)]: thumbnail }));
        }
      } catch (error) {
        console.warn('Failed to generate thumbnail:', error);
      }
    }
  }, [disabled, getTimeFromPosition, videoMetadata.loaded, thumbnails, generateThumbnail]);

  const handleMouseLeave = useCallback(() => {
    setHoveredTime(null);
  }, []);

  if (!videoMetadata.loaded) {
    return (
      <div className="w-full p-4 bg-gray-800 rounded-xl">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-700 rounded mb-4"></div>
          <div className="h-8 bg-gray-700 rounded mb-2"></div>
          <div className="flex gap-2">
            <div className="h-8 bg-gray-700 rounded flex-1"></div>
            <div className="h-8 bg-gray-700 rounded flex-1"></div>
            <div className="h-8 bg-gray-700 rounded flex-1"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full p-4 bg-gray-800 rounded-xl space-y-4">
      {/* Hidden canvas for thumbnail generation */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      
      {/* Control buttons */}
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={() => {
            const newTime = Math.max(0, currentTime - 1);
            setCurrentTime(newTime);
            onSeek(newTime);
          }}
          disabled={disabled}
          className="p-2 bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 disabled:cursor-not-allowed rounded-lg transition-colors"
          title="Skip back 1 second"
        >
          <SkipBack className="w-4 h-4" />
        </button>
        
        <button
          onClick={onTogglePlay}
          disabled={disabled}
          className="p-2 bg-bickqr-red hover:bg-bickqr-red-hover disabled:bg-gray-800 disabled:cursor-not-allowed rounded-lg transition-colors"
          title={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>
        
        <button
          onClick={() => {
            const newTime = Math.min(videoMetadata.duration, currentTime + 1);
            setCurrentTime(newTime);
            onSeek(newTime);
          }}
          disabled={disabled}
          className="p-2 bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 disabled:cursor-not-allowed rounded-lg transition-colors"
          title="Skip forward 1 second"
        >
          <SkipForward className="w-4 h-4" />
        </button>
        
        <div className="ml-4 text-sm text-gray-400">
          Duration: {formatTime(videoMetadata.duration)}
        </div>
      </div>

      {/* Timeline slider */}
      <div className="relative">
        {/* Thumbnail preview */}
        {hoveredTime !== null && thumbnails[Math.floor(hoveredTime)] && (
          <div
            className="absolute bottom-full mb-2 pointer-events-none z-10"
            style={{
              left: `${getPositionFromTime(hoveredTime)}%`,
              transform: 'translateX(-50%)'
            }}
          >
            <div className="bg-black rounded-lg p-2 shadow-lg">
              <img
                src={thumbnails[Math.floor(hoveredTime)]}
                alt="Preview"
                className="w-32 h-18 rounded"
              />
              <div className="text-xs text-white text-center mt-1">
                {formatTime(hoveredTime)}
              </div>
            </div>
          </div>
        )}
        
        {/* Main slider track */}
        <div
          ref={sliderRef}
          className="relative h-12 bg-gray-700 rounded-lg cursor-pointer select-none"
          onClick={handleSliderClick}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          {/* Tick marks */}
          {tickMarks.map((tick) => (
            <div
              key={tick.time}
              className="absolute top-0 bottom-0 w-px bg-gray-600"
              style={{ left: `${tick.position}%` }}
            >
              <div className="absolute top-full mt-1 text-xs text-gray-400 transform -translate-x-1/2 whitespace-nowrap">
                {tick.time % 10 === 0 ? tick.label.slice(-8) : ''}
              </div>
            </div>
          ))}
          
          {/* Selected range highlight */}
          <div
            className="absolute top-1 bottom-1 bg-gradient-to-r from-bickqr-red to-bickqr-yellow rounded opacity-50"
            style={{
              left: `${getPositionFromTime(startTime)}%`,
              width: `${getPositionFromTime(endTime) - getPositionFromTime(startTime)}%`
            }}
          />
          
          {/* Progress bar */}
          <div
            className="absolute top-1 bottom-1 bg-white rounded opacity-30"
            style={{
              left: '0%',
              width: `${getPositionFromTime(currentTime)}%`
            }}
          />
          
          {/* Start time handle */}
          <div
            className="absolute top-1/2 w-4 h-8 bg-bickqr-red rounded cursor-ew-resize transform -translate-y-1/2 -translate-x-1/2 hover:scale-110 transition-transform shadow-lg"
            style={{ left: `${getPositionFromTime(startTime)}%` }}
            onMouseDown={(e) => handleMouseDown(e, 'start')}
            title={`Start: ${formatTime(startTime)}`}
          >
            <div className="absolute top-full mt-1 text-xs text-bickqr-red transform -translate-x-1/2 left-1/2 whitespace-nowrap">
              Start
            </div>
          </div>
          
          {/* End time handle */}
          <div
            className="absolute top-1/2 w-4 h-8 bg-bickqr-yellow rounded cursor-ew-resize transform -translate-y-1/2 -translate-x-1/2 hover:scale-110 transition-transform shadow-lg"
            style={{ left: `${getPositionFromTime(endTime)}%` }}
            onMouseDown={(e) => handleMouseDown(e, 'end')}
            title={`End: ${formatTime(endTime)}`}
          >
            <div className="absolute top-full mt-1 text-xs text-bickqr-yellow transform -translate-x-1/2 left-1/2 whitespace-nowrap">
              End
            </div>
          </div>
          
          {/* Current time handle */}
          <div
            className="absolute top-0 bottom-0 w-1 bg-white cursor-ew-resize transform -translate-x-1/2 hover:w-2 transition-all shadow-lg"
            style={{ left: `${getPositionFromTime(currentTime)}%` }}
            onMouseDown={(e) => handleMouseDown(e, 'current')}
            title={`Current: ${formatTime(currentTime)}`}
          />
        </div>
      </div>

      {/* Time input fields */}
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-white mb-1">
            Start Time
          </label>
          <input
            type="text"
            value={startTimeInput}
            onChange={(e) => handleTimeInputChange(e.target.value, 'start')}
            placeholder="00:00:00.000"
            disabled={disabled}
            className={`w-full px-3 py-2 bg-gray-700 text-white rounded-lg border ${
              inputErrors.start ? 'border-red-500' : 'border-gray-600'
            } focus:border-bickqr-red focus:outline-none font-mono text-sm`}
          />
          {inputErrors.start && (
            <p className="text-red-400 text-xs mt-1">{inputErrors.start}</p>
          )}
        </div>
        
        <div>
          <label className="block text-sm font-medium text-white mb-1">
            Current Time
          </label>
          <input
            type="text"
            value={currentTimeInput}
            onChange={(e) => handleTimeInputChange(e.target.value, 'current')}
            placeholder="00:00:00.000"
            disabled={disabled}
            className={`w-full px-3 py-2 bg-gray-700 text-white rounded-lg border ${
              inputErrors.current ? 'border-red-500' : 'border-gray-600'
            } focus:border-white focus:outline-none font-mono text-sm`}
          />
          {inputErrors.current && (
            <p className="text-red-400 text-xs mt-1">{inputErrors.current}</p>
          )}
        </div>
        
        <div>
          <label className="block text-sm font-medium text-white mb-1">
            End Time
          </label>
          <input
            type="text"
            value={endTimeInput}
            onChange={(e) => handleTimeInputChange(e.target.value, 'end')}
            placeholder="00:00:10.000"
            disabled={disabled}
            className={`w-full px-3 py-2 bg-gray-700 text-white rounded-lg border ${
              inputErrors.end ? 'border-red-500' : 'border-gray-600'
            } focus:border-bickqr-yellow focus:outline-none font-mono text-sm`}
          />
          {inputErrors.end && (
            <p className="text-red-400 text-xs mt-1">{inputErrors.end}</p>
          )}
        </div>
      </div>

      {/* Duration info */}
      <div className="flex justify-between text-sm text-gray-400">
        <span>
          Selected: {formatTime(endTime - startTime)} 
          <span className={endTime - startTime > maxDuration ? 'text-red-400 ml-1' : 'text-green-400 ml-1'}>
            ({endTime - startTime > maxDuration ? 'Too long' : 'Valid'})
          </span>
        </span>
        <span>Max: {formatTime(maxDuration)}</span>
      </div>

      {/* Keyboard shortcuts help */}
      <div className="text-xs text-gray-500 border-t border-gray-700 pt-2">
        <strong>Keyboard shortcuts:</strong> ← → (0.1s steps) | Shift + ← → (1s steps) | Space (play/pause)
      </div>
    </div>
  );
};

export default VideoTimelineSlider;