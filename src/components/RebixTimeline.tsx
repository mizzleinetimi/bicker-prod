import React, { useState, useRef, useCallback, useEffect } from 'react';
import { GripVertical, Trash2, Volume2, Scissors, Play, Pause, RotateCcw } from 'lucide-react';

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

interface RebixTimelineProps {
  clips: AudioClip[];
  onReorder: (startIndex: number, endIndex: number) => void;
  onRemove: (clipId: string) => void;
  onTrimUpdate: (clipId: string, startTime: number, endTime: number) => void;
  disabled?: boolean;
  maxDuration: number;
}

interface DragState {
  isDragging: boolean;
  dragType: 'move' | 'trim-start' | 'trim-end' | null;
  clipId: string | null;
  startX: number;
  originalValue: number;
  clipIndex: number;
}

const RebixTimeline: React.FC<RebixTimelineProps> = ({
  clips,
  onReorder,
  onRemove,
  onTrimUpdate,
  disabled = false,
  maxDuration
}) => {
  const [draggedItem, setDraggedItem] = useState<number | null>(null);
  const [dragOverItem, setDragOverItem] = useState<number | null>(null);
  const [editingClip, setEditingClip] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    dragType: null,
    clipId: null,
    startX: 0,
    originalValue: 0,
    clipIndex: -1
  });
  const [playingClip, setPlayingClip] = useState<string | null>(null);
  const [currentPlayTime, setCurrentPlayTime] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(1);

  const timelineRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const TIMELINE_HEIGHT = 80;
  const PIXELS_PER_SECOND = 50 * zoomLevel;
  const HANDLE_WIDTH = 8;

  const formatTime = useCallback((seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(1);
    return `${mins}:${secs.padStart(4, '0')}`;
  }, []);

  const formatTimeShort = useCallback((seconds: number): string => {
    return `${seconds.toFixed(1)}s`;
  }, []);

  // Calculate cumulative timeline positions
  const getTimelinePositions = useCallback(() => {
    let currentPosition = 0;
    return clips.map(clip => {
      const clipDuration = clip.endTime - clip.startTime;
      const position = {
        start: currentPosition,
        end: currentPosition + clipDuration,
        duration: clipDuration
      };
      currentPosition += clipDuration;
      return position;
    });
  }, [clips]);

  const timelinePositions = getTimelinePositions();
  const totalDuration = timelinePositions.length > 0 
    ? timelinePositions[timelinePositions.length - 1].end 
    : 0;

  // Enhanced mouse event handlers for trimming
  const handleMouseDown = useCallback((e: React.MouseEvent, clipId: string, dragType: 'move' | 'trim-start' | 'trim-end') => {
    if (disabled) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    const clip = clips.find(c => c.id === clipId);
    const clipIndex = clips.findIndex(c => c.id === clipId);
    if (!clip || clipIndex === -1) return;

    setDragState({
      isDragging: true,
      dragType,
      clipId,
      startX: e.clientX,
      originalValue: dragType === 'trim-start' ? clip.startTime : clip.endTime,
      clipIndex
    });

    // Add global mouse event listeners
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    
    // Prevent text selection during drag
    document.body.style.userSelect = 'none';
  }, [disabled, clips]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!dragState.isDragging || !dragState.clipId) return;

    const clip = clips.find(c => c.id === dragState.clipId);
    if (!clip) return;

    const deltaX = e.clientX - dragState.startX;
    const deltaTime = deltaX / PIXELS_PER_SECOND;

    if (dragState.dragType === 'trim-start') {
      // Calculate new start time with constraints
      const newStartTime = Math.max(
        0, // Can't go before 0
        Math.min(
          dragState.originalValue + deltaTime,
          clip.endTime - 0.1, // Must be at least 0.1s before end
          clip.duration - 0.1 // Can't exceed original duration
        )
      );
      
      onTrimUpdate(dragState.clipId, newStartTime, clip.endTime);
      
    } else if (dragState.dragType === 'trim-end') {
      // Calculate new end time with constraints
      const newEndTime = Math.max(
        clip.startTime + 0.1, // Must be at least 0.1s after start
        Math.min(
          dragState.originalValue + deltaTime,
          clip.duration // Can't exceed original duration
        )
      );
      
      onTrimUpdate(dragState.clipId, clip.startTime, newEndTime);
      
    } else if (dragState.dragType === 'move') {
      // Handle clip reordering (future enhancement)
      // For now, we'll focus on trimming
    }
  }, [dragState, clips, onTrimUpdate, PIXELS_PER_SECOND]);

  const handleMouseUp = useCallback(() => {
    setDragState({
      isDragging: false,
      dragType: null,
      clipId: null,
      startX: 0,
      originalValue: 0,
      clipIndex: -1
    });

    // Remove global event listeners
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
    
    // Restore text selection
    document.body.style.userSelect = '';
  }, [handleMouseMove]);

  // Cleanup event listeners on unmount
  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
    };
  }, [handleMouseMove, handleMouseUp]);

  // Handle clip reordering via drag and drop
  const handleDragStart = (e: React.DragEvent, index: number) => {
    if (disabled) return;
    setDraggedItem(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    if (disabled) return;
    e.preventDefault();
    setDragOverItem(index);
  };

  const handleDragEnd = () => {
    if (disabled) return;
    if (draggedItem !== null && dragOverItem !== null && draggedItem !== dragOverItem) {
      onReorder(draggedItem, dragOverItem);
    }
    setDraggedItem(null);
    setDragOverItem(null);
  };

  // Play individual clip preview
  const handlePlayClip = async (clip: AudioClip) => {
    if (playingClip === clip.id) {
      audioRef.current?.pause();
      setPlayingClip(null);
      return;
    }

    if (!clip.blobUrl && !clip.audioBuffer) return;

    try {
      if (audioRef.current) {
        audioRef.current.pause();
      }

      let audioUrl = clip.blobUrl;
      if (!audioUrl && clip.audioBuffer) {
        // Convert AudioBuffer to blob for playback
        const wavBlob = audioBufferToWav(clip.audioBuffer);
        audioUrl = URL.createObjectURL(wavBlob);
      }

      if (audioUrl) {
        const audio = new Audio(audioUrl);
        audio.currentTime = clip.startTime;
        
        audio.ontimeupdate = () => {
          setCurrentPlayTime(audio.currentTime);
          if (audio.currentTime >= clip.endTime) {
            audio.pause();
            setPlayingClip(null);
          }
        };

        audio.onended = () => {
          setPlayingClip(null);
        };

        audioRef.current = audio;
        await audio.play();
        setPlayingClip(clip.id);
      }
    } catch (error) {
      console.error('Failed to play clip:', error);
    }
  };

  // Reset clip to full duration
  const handleResetClip = (clipId: string) => {
    const clip = clips.find(c => c.id === clipId);
    if (clip) {
      onTrimUpdate(clipId, 0, clip.duration);
    }
  };

  // Convert AudioBuffer to WAV blob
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

  if (clips.length === 0) {
    return (
      <div className="text-center py-12">
        <Volume2 className="w-12 h-12 text-gray-600 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-400 mb-2">No Audio Clips</h3>
        <p className="text-gray-500 text-sm">
          Upload audio files to start building your Rebix
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Timeline Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-400">Timeline View</span>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">Zoom:</span>
            <input
              type="range"
              min="0.5"
              max="3"
              step="0.1"
              value={zoomLevel}
              onChange={(e) => setZoomLevel(parseFloat(e.target.value))}
              className="w-20"
              disabled={disabled}
            />
            <span className="text-xs text-gray-500">{zoomLevel.toFixed(1)}x</span>
          </div>
        </div>
        
        <div className="text-sm text-gray-400">
          Total: <span className={totalDuration > maxDuration ? 'text-red-400' : 'text-green-400'}>
            {formatTime(totalDuration)}
          </span> / {formatTime(maxDuration)}
        </div>
      </div>

      {/* Visual Timeline */}
      <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
        <div className="mb-4">
          <h3 className="text-lg font-semibold text-white mb-2">Visual Timeline</h3>
          <p className="text-sm text-gray-400">
            Drag clips to reorder • <strong>Drag clip edges to trim audio</strong> • Click play to preview individual clips
          </p>
        </div>

        {/* Timeline Ruler */}
        <div className="relative mb-4">
          <div className="flex items-center text-xs text-gray-500 mb-2">
            {Array.from({ length: Math.ceil(Math.max(totalDuration, maxDuration)) + 1 }, (_, i) => (
              <div
                key={i}
                className="flex-shrink-0 text-center"
                style={{ width: `${PIXELS_PER_SECOND}px` }}
              >
                {i}s
              </div>
            ))}
          </div>
          
          {/* Max duration indicator */}
          <div className="relative h-1 bg-gray-700 rounded-full mb-4">
            <div
              className="absolute top-0 h-full bg-gradient-to-r from-green-500 to-yellow-500 rounded-full"
              style={{ width: `${maxDuration * PIXELS_PER_SECOND}px` }}
            />
            {totalDuration > maxDuration && (
              <div
                className="absolute top-0 h-full bg-red-500/50 rounded-full"
                style={{ 
                  left: `${maxDuration * PIXELS_PER_SECOND}px`,
                  width: `${(totalDuration - maxDuration) * PIXELS_PER_SECOND}px`
                }}
              />
            )}
          </div>
        </div>

        {/* Timeline Clips */}
        <div 
          ref={timelineRef}
          className="relative"
          style={{ height: `${TIMELINE_HEIGHT}px`, minWidth: `${Math.max(totalDuration, maxDuration) * PIXELS_PER_SECOND}px` }}
        >
          {clips.map((clip, index) => {
            const position = timelinePositions[index];
            const clipWidth = position.duration * PIXELS_PER_SECOND;
            const isOverDuration = position.end > maxDuration;
            const isBeingTrimmed = dragState.isDragging && dragState.clipId === clip.id;
            
            return (
              <div
                key={clip.id}
                className={`
                  absolute top-0 rounded-lg border-2 transition-all duration-200 cursor-move group
                  ${draggedItem === index ? 'opacity-50 scale-95 z-20' : 'z-10'}
                  ${dragOverItem === index && draggedItem !== index ? 'border-purple-500 shadow-lg shadow-purple-500/20' : ''}
                  ${isOverDuration ? 'border-red-500 bg-red-900/20' : clip.isOriginal ? 'border-bickqr-red bg-bickqr-red/10' : 'border-purple-500 bg-purple-900/20'}
                  ${disabled ? 'cursor-not-allowed opacity-50' : 'hover:shadow-lg'}
                  ${isBeingTrimmed ? 'shadow-xl shadow-purple-500/30 border-purple-400' : ''}
                `}
                style={{
                  left: `${position.start * PIXELS_PER_SECOND}px`,
                  width: `${clipWidth}px`,
                  height: `${TIMELINE_HEIGHT}px`
                }}
                draggable={!disabled && !isBeingTrimmed}
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragEnd={handleDragEnd}
              >
                {/* Clip Content */}
                <div className="relative w-full h-full p-2 flex flex-col justify-between">
                  {/* Clip Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 min-w-0">
                      <GripVertical className="w-3 h-3 text-gray-400 flex-shrink-0" />
                      <span className="text-xs font-medium text-white truncate">
                        {clip.name.length > 15 ? `${clip.name.substring(0, 15)}...` : clip.name}
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePlayClip(clip);
                        }}
                        className="p-1 bg-gray-700/80 hover:bg-gray-600 rounded text-white"
                        disabled={disabled}
                        title="Preview clip"
                      >
                        {playingClip === clip.id ? (
                          <Pause className="w-3 h-3" />
                        ) : (
                          <Play className="w-3 h-3" />
                        )}
                      </button>
                      
                      {!clip.isOriginal && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemove(clip.id);
                          }}
                          className="p-1 bg-red-600/80 hover:bg-red-600 rounded text-white"
                          disabled={disabled}
                          title="Remove clip"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Enhanced Waveform Representation */}
                  <div className="flex-1 flex items-center">
                    <div className="w-full h-6 bg-gray-700/50 rounded flex items-end justify-center gap-px px-1">
                      {Array.from({ length: Math.min(20, Math.floor(clipWidth / 4)) }, (_, i) => {
                        // Show trimmed portion differently
                        const progress = i / 20;
                        const actualTime = clip.startTime + (clip.endTime - clip.startTime) * progress;
                        const isInTrimmedRange = actualTime >= clip.startTime && actualTime <= clip.endTime;
                        
                        return (
                          <div
                            key={i}
                            className={`w-1 rounded-sm transition-all duration-200 ${
                              clip.isOriginal ? 'bg-bickqr-red' : 'bg-purple-400'
                            }`}
                            style={{ 
                              height: `${20 + Math.sin(i * 0.5) * 10}%`,
                              opacity: isInTrimmedRange ? (0.7 + Math.sin(i * 0.3) * 0.3) : 0.3
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Clip Footer */}
                  <div className="flex items-center justify-between text-xs text-gray-300">
                    <span>{formatTimeShort(position.duration)}</span>
                    {clip.isOriginal && (
                      <span className="px-1 py-0.5 bg-bickqr-red/30 text-bickqr-red rounded text-xs">
                        ORIG
                      </span>
                    )}
                  </div>
                </div>

                {/* Enhanced Trim Handles */}
                {clipWidth > 40 && (
                  <>
                    {/* Start Handle - Enhanced for better visibility */}
                    <div
                      className={`
                        absolute left-0 top-0 bottom-0 w-3 cursor-ew-resize transition-all duration-200 group/handle
                        ${isBeingTrimmed && dragState.dragType === 'trim-start' 
                          ? 'bg-purple-500/60 shadow-lg shadow-purple-500/50' 
                          : 'bg-white/20 hover:bg-white/40'
                        }
                      `}
                      onMouseDown={(e) => handleMouseDown(e, clip.id, 'trim-start')}
                      title="Drag to trim start of audio"
                    >
                      <div className={`
                        absolute left-0 top-1/2 transform -translate-y-1/2 w-1 h-8 rounded-r transition-all duration-200
                        ${isBeingTrimmed && dragState.dragType === 'trim-start' 
                          ? 'bg-purple-300 shadow-lg' 
                          : 'bg-white group-hover/handle:bg-purple-300'
                        }
                      `} />
                      {/* Visual indicator for trimming */}
                      <div className="absolute left-1 top-1 w-1 h-2 bg-current opacity-60 rounded" />
                      <div className="absolute left-1 bottom-1 w-1 h-2 bg-current opacity-60 rounded" />
                    </div>

                    {/* End Handle - Enhanced for better visibility */}
                    <div
                      className={`
                        absolute right-0 top-0 bottom-0 w-3 cursor-ew-resize transition-all duration-200 group/handle
                        ${isBeingTrimmed && dragState.dragType === 'trim-end' 
                          ? 'bg-purple-500/60 shadow-lg shadow-purple-500/50' 
                          : 'bg-white/20 hover:bg-white/40'
                        }
                      `}
                      onMouseDown={(e) => handleMouseDown(e, clip.id, 'trim-end')}
                      title="Drag to trim end of audio"
                    >
                      <div className={`
                        absolute right-0 top-1/2 transform -translate-y-1/2 w-1 h-8 rounded-l transition-all duration-200
                        ${isBeingTrimmed && dragState.dragType === 'trim-end' 
                          ? 'bg-purple-300 shadow-lg' 
                          : 'bg-white group-hover/handle:bg-purple-300'
                        }
                      `} />
                      {/* Visual indicator for trimming */}
                      <div className="absolute right-1 top-1 w-1 h-2 bg-current opacity-60 rounded" />
                      <div className="absolute right-1 bottom-1 w-1 h-2 bg-current opacity-60 rounded" />
                    </div>
                  </>
                )}

                {/* Playback Progress Indicator */}
                {playingClip === clip.id && (
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg"
                    style={{
                      left: `${((currentPlayTime - clip.startTime) / position.duration) * clipWidth}px`
                    }}
                  />
                )}

                {/* Trimming Visual Feedback */}
                {isBeingTrimmed && (
                  <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 px-2 py-1 bg-purple-600 text-white text-xs rounded shadow-lg">
                    {dragState.dragType === 'trim-start' ? 'Start' : 'End'}: {formatTimeShort(
                      dragState.dragType === 'trim-start' ? clip.startTime : clip.endTime
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Clip Details Panel */}
      <div className="space-y-3">
        <h3 className="text-lg font-semibold text-white">Clip Details</h3>
        
        {clips.map((clip, index) => {
          const position = timelinePositions[index];
          const isEditing = editingClip === clip.id;
          
          return (
            <div
              key={clip.id}
              className={`
                bg-gray-800/60 rounded-xl p-4 border transition-all duration-200
                ${isEditing ? 'border-purple-500 bg-purple-900/10' : 'border-gray-700'}
              `}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-white">
                    #{index + 1} {clip.name}
                  </span>
                  {clip.isOriginal && (
                    <span className="px-2 py-1 bg-bickqr-red/20 text-bickqr-red text-xs rounded-full border border-bickqr-red/30">
                      Original
                    </span>
                  )}
                </div>
                
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEditingClip(isEditing ? null : clip.id)}
                    className="p-2 bg-gray-700 hover:bg-gray-600 text-gray-300 hover:text-white rounded-lg transition-colors"
                    disabled={disabled}
                    title="Edit trim points"
                  >
                    <Scissors className="w-4 h-4" />
                  </button>
                  
                  <button
                    onClick={() => handleResetClip(clip.id)}
                    className="p-2 bg-gray-700 hover:bg-gray-600 text-gray-300 hover:text-white rounded-lg transition-colors"
                    disabled={disabled}
                    title="Reset to full duration"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  
                  <button
                    onClick={() => handlePlayClip(clip)}
                    className="p-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
                    disabled={disabled}
                    title="Preview clip"
                  >
                    {playingClip === clip.id ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-gray-400">Duration:</span>
                  <div className="text-white font-medium">{formatTime(position.duration)}</div>
                </div>
                <div>
                  <span className="text-gray-400">Full Length:</span>
                  <div className="text-white font-medium">{formatTime(clip.duration)}</div>
                </div>
                <div>
                  <span className="text-gray-400">Start:</span>
                  <div className="text-white font-medium">{formatTime(clip.startTime)}</div>
                </div>
                <div>
                  <span className="text-gray-400">End:</span>
                  <div className="text-white font-medium">{formatTime(clip.endTime)}</div>
                </div>
              </div>

              {/* Precision Trim Controls */}
              {isEditing && (
                <div className="mt-4 grid grid-cols-2 gap-4 p-4 bg-gray-900/50 rounded-lg border border-gray-600">
                  <div>
                    <label className="block text-xs text-gray-400 mb-2">Start Time (seconds)</label>
                    <input
                      type="number"
                      min="0"
                      max={clip.duration - 0.1}
                      step="0.1"
                      value={clip.startTime.toFixed(1)}
                      onChange={(e) => onTrimUpdate(clip.id, parseFloat(e.target.value), clip.endTime)}
                      className="w-full px-3 py-2 bg-gray-700 text-white rounded border border-gray-600 focus:border-purple-500 focus:outline-none"
                      disabled={disabled}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-2">End Time (seconds)</label>
                    <input
                      type="number"
                      min={clip.startTime + 0.1}
                      max={clip.duration}
                      step="0.1"
                      value={clip.endTime.toFixed(1)}
                      onChange={(e) => onTrimUpdate(clip.id, clip.startTime, parseFloat(e.target.value))}
                      className="w-full px-3 py-2 bg-gray-700 text-white rounded border border-gray-600 focus:border-purple-500 focus:outline-none"
                      disabled={disabled}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Timeline Summary */}
      <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
        <div className="flex items-center justify-between mb-2">
          <span className="text-gray-400">Final Rebix Duration:</span>
          <span className={`font-medium text-lg ${
            totalDuration > maxDuration ? 'text-red-400' : 'text-green-400'
          }`}>
            {formatTime(totalDuration)}
          </span>
        </div>
        
        <div className="w-full bg-gray-700 rounded-full h-2 mb-2">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              totalDuration > maxDuration 
                ? 'bg-gradient-to-r from-green-500 via-yellow-500 to-red-500' 
                : 'bg-gradient-to-r from-green-500 to-green-400'
            }`}
            style={{ width: `${Math.min((totalDuration / maxDuration) * 100, 100)}%` }}
          />
        </div>
        
        {totalDuration > maxDuration && (
          <div className="text-xs text-red-400 flex items-center gap-1">
            ⚠️ Duration exceeds {maxDuration}s limit by {formatTime(totalDuration - maxDuration)}
          </div>
        )}
      </div>

      {/* Enhanced Instructions */}
      <div className="bg-blue-900/20 border border-blue-500/30 rounded-xl p-4">
        <h4 className="text-sm font-semibold text-blue-300 mb-2">🎛️ Audio Trimming Instructions</h4>
        <ul className="text-xs text-blue-200 space-y-1">
          <li>• <strong>Drag the left edge</strong> of any clip to adjust the start point</li>
          <li>• <strong>Drag the right edge</strong> of any clip to adjust the end point</li>
          <li>• <strong>Drag the center</strong> of clips to reorder them</li>
          <li>• Use the zoom slider to see more detail for precise trimming</li>
          <li>• Click the play button on clips to preview your edits</li>
          <li>• Use the precision controls below for exact timing</li>
        </ul>
      </div>
    </div>
  );
};

export default RebixTimeline;