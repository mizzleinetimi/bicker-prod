import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Play, Pause, SkipBack, SkipForward } from 'lucide-react';

interface AudioWaveformProps {
  audioRef: React.RefObject<HTMLAudioElement>;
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

interface AudioMetadata {
  duration: number;
  loaded: boolean;
}

const AudioWaveform: React.FC<AudioWaveformProps> = ({
  audioRef,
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
  const [audioMetadata, setAudioMetadata] = useState<AudioMetadata>({
    duration: 0,
    loaded: false
  });
  const [startTimeInput, setStartTimeInput] = useState('00:00:00.000');
  const [endTimeInput, setEndTimeInput] = useState('00:00:10.000');
  const [currentTimeInput, setCurrentTimeInput] = useState('00:00:00.000');
  const [inputErrors, setInputErrors] = useState<{ start?: string; end?: string; current?: string }>({});

  const sliderRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number>();

  // Format time to HH:MM:SS.ms
  const formatTime = useCallback((seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 1000);
    
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
  }, []);

  // Parse time string. Accepts either HH:MM:SS.ms or plain seconds (e.g. "12.3")
  const parseTime = useCallback((timeString: string): number => {
    if (!timeString) return 0;
    if (!timeString.includes(':')) {
      // Plain seconds
      const sec = parseFloat(timeString);
      return isNaN(sec) ? 0 : sec;
    }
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
    if (time > audioMetadata.duration) return 'Time exceeds audio duration';
    
    if (type === 'start') {
      if (time >= endTime) return 'Start time must be before end time';
    } else if (type === 'end') {
      if (time <= startTime) return 'End time must be after start time';
      if (time - startTime > maxDuration) return `Duration cannot exceed ${maxDuration} seconds`;
    }
    
    return null;
  }, [audioMetadata.duration, startTime, endTime, maxDuration]);

  // Update audio metadata when audio loads
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      setAudioMetadata({
        duration: audio.duration,
        loaded: true
      });
    };

    const handleTimeUpdate = () => {
      if (!isDragging) {
        setCurrentTime(audio.currentTime);
      }
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);

    // If audio is already loaded
    if (audio.readyState >= 1) {
      handleLoadedMetadata();
    }

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [audioRef, isDragging]);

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
        if (audioRef.current) {
          setCurrentTime(audioRef.current.currentTime);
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
  }, [isPlaying, isDragging, audioRef]);

  // Calculate positions
  const getTimeFromPosition = useCallback((clientX: number): number => {
    if (!sliderRef.current) return 0;
    
    const rect = sliderRef.current.getBoundingClientRect();
    const position = (clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(audioMetadata.duration, position * audioMetadata.duration));
  }, [audioMetadata.duration]);

  const getPositionFromTime = useCallback((time: number): number => {
    if (audioMetadata.duration === 0) return 0;
    return (time / audioMetadata.duration) * 100;
  }, [audioMetadata.duration]);

  // Drag update helper used by both mouse and touch
  const dragMove = (
    clientX: number,
    type: 'start' | 'end' | 'current',
  ) => {
    const time = getTimeFromPosition(clientX);
    if (type === 'start') {
      const maxStart = Math.min(endTime - 0.1, audioMetadata.duration - 0.1);
      const newStartTime = Math.max(0, Math.min(time, maxStart));
      onStartTimeChange(newStartTime);
    } else if (type === 'end') {
      const minEnd = Math.max(startTime + 0.1, 0.1);
      const maxEnd = Math.min(startTime + maxDuration, audioMetadata.duration);
      const newEndTime = Math.max(minEnd, Math.min(time, maxEnd));
      onEndTimeChange(newEndTime);
    } else {
      const newTime = Math.max(0, Math.min(time, audioMetadata.duration));
      setCurrentTime(newTime);
      onSeek(newTime);
    }
  };

  // Mouse event handlers
  const handleMouseDown = useCallback((e: React.MouseEvent, type: 'start' | 'end' | 'current') => {
    if (disabled) return;
    
    e.preventDefault();
    setIsDragging(type);
    
    const handleMouseMove = (e: MouseEvent) => {
      const time = getTimeFromPosition(e.clientX);
      
      if (type === 'start') {
        const maxStart = Math.min(endTime - 0.1, audioMetadata.duration - 0.1);
        const newStartTime = Math.max(0, Math.min(time, maxStart));
        onStartTimeChange(newStartTime);
      } else if (type === 'end') {
        const minEnd = Math.max(startTime + 0.1, 0.1);
        const maxEnd = Math.min(startTime + maxDuration, audioMetadata.duration);
        const newEndTime = Math.max(minEnd, Math.min(time, maxEnd));
        onEndTimeChange(newEndTime);
      } else if (type === 'current') {
        const newTime = Math.max(0, Math.min(time, audioMetadata.duration));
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
  }, [disabled, getTimeFromPosition, startTime, endTime, audioMetadata.duration, maxDuration, onStartTimeChange, onEndTimeChange, onSeek]);

  // Touch support for iOS Safari
  const handleTouchStart = useCallback((e: React.TouchEvent, type: 'start' | 'end' | 'current') => {
    if (disabled) return;
    e.preventDefault();
    setIsDragging(type);
    const move = (te: TouchEvent) => {
      dragMove(te.touches[0].clientX, type);
    };
    const end = () => {
      setIsDragging(null);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
    };
    document.addEventListener('touchmove', move);
    document.addEventListener('touchend', end);
  }, [disabled, dragMove]);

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
          const nextTime = Math.min(audioMetadata.duration, currentTime + step);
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
  }, [disabled, currentTime, audioMetadata.duration, onSeek, onTogglePlay]);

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
    if (audioMetadata.duration === 0) return [];
    
    const ticks = [];
    const interval = 5; // 5 second intervals
    
    for (let i = 0; i <= audioMetadata.duration; i += interval) {
      ticks.push({
        time: i,
        position: getPositionFromTime(i),
        label: formatTime(i)
      });
    }
    
    return ticks;
  }, [audioMetadata.duration, getPositionFromTime, formatTime]);

  if (!audioMetadata.loaded) {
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
            const newTime = Math.min(audioMetadata.duration, currentTime + 1);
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
          Duration: {formatTime(audioMetadata.duration)}
        </div>
      </div>

      {/* Waveform slider */}
      <div className="relative">
        {/* Main slider track */}
        <div
          ref={sliderRef}
          className="relative h-12 bg-gray-700 rounded-lg cursor-pointer select-none"
          onClick={handleSliderClick}
          onTouchStart={(e) => {handleSliderClick(e as unknown as React.MouseEvent)}}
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
onTouchStart={(e) => handleTouchStart(e, 'start')}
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
onTouchStart={(e) => handleTouchStart(e, 'end')}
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
onTouchStart={(e) => handleTouchStart(e, 'current')}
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

export default AudioWaveform;