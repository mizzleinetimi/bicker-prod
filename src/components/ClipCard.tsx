import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Play, Pause, Eye, Hash, Volume2, Loader2, AlertCircle, User } from 'lucide-react';
import BookmarkButton from './BookmarkButton';

interface ClipCardProps {
  clip: {
    id: string;
    slug: string;
    title: string;
    tags: string[];
    duration_s: number;
    created_at: string;
    views: number;
    file_url: string;
    file_url_mp3?: string;
    username?: string;
  };
  variant?: 'default' | 'featured';
  showTrending?: boolean;
  onBookmarkChange?: (isBookmarked: boolean) => void;
}

import { isSafari } from '../utils/isSafari';

// Utility function to fetch file with CORS handling
const fetchFileWithCORS = async (url: string): Promise<Uint8Array> => {
  try {
    // First try direct fetch
    const response = await fetch(url, {
      mode: 'cors',
      credentials: 'omit'
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const arrayBuffer = await response.arrayBuffer();
    return new Uint8Array(arrayBuffer);
    
  } catch (directError) {
    // Try with CORS proxy
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
    
    const response = await fetch(proxyUrl);
    
    if (!response.ok) {
      throw new Error(`Proxy HTTP ${response.status}: ${response.statusText}`);
    }
    
    const arrayBuffer = await response.arrayBuffer();
    return new Uint8Array(arrayBuffer);
  }
};

const ClipCard: React.FC<ClipCardProps> = ({ 
  clip, 
  variant = 'default',
  showTrending = false,
  onBookmarkChange
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioBlobUrl, setAudioBlobUrl] = useState<string>('');
  const [audioLoaded, setAudioLoaded] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  
  const audioRef = useRef<HTMLAudioElement>(null);
  const animationFrameRef = useRef<number>();

  // Load audio when component mounts
  useEffect(() => {
    const loadAudio = async () => {
      const chosenUrl = clip.file_url_mp3 ?? clip.file_url;
      if (chosenUrl.includes('/pending/')) {
        setAudioError('Clip is still processing…');
        return;
      }
      if (!chosenUrl || audioLoaded) return;
      
      try {
        setIsLoading(true);
        setAudioError(null);
        
        const audioData = await fetchFileWithCORS(chosenUrl);
        const mime = chosenUrl.endsWith('.mp3') ? 'audio/mpeg' : 'audio/webm';
        const audioBlob = new Blob([audioData], { type: mime });
        const blobUrl = URL.createObjectURL(audioBlob);
        setAudioBlobUrl(blobUrl);
        setAudioLoaded(true);
      } catch (error) {
        console.error('Failed to load audio for card:', error);
        const errorMsg = isSafari 
          ? 'Audio preview not available in Safari'
          : 'Audio preview unavailable';
        setAudioError(errorMsg);
      } finally {
        setIsLoading(false);
      }
    };

    loadAudio();

    // Cleanup function
    return () => {
      if (audioBlobUrl && audioBlobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(audioBlobUrl);
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [clip.file_url, audioLoaded, audioBlobUrl]);

  // Update progress during playback
  const updateProgress = () => {
    const audio = audioRef.current;
    if (audio && isPlaying && duration > 0) {
      const currentProgress = (audio.currentTime / duration) * 100;
      setProgress(currentProgress);
      animationFrameRef.current = requestAnimationFrame(updateProgress);
    }
  };

  // Handle audio events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      setDuration(audio.duration);
    };

    const handleTimeUpdate = () => {
      if (duration > 0) {
        const currentProgress = (audio.currentTime / duration) * 100;
        setProgress(currentProgress);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };

    const handleError = () => {
      setIsPlaying(false);
      setProgress(0);
      setAudioError('Playback failed');
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };

    const handleCanPlay = () => {
      setAudioError(null);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      updateProgress();
    };

    const handlePause = () => {
      setIsPlaying(false);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
    };
  }, [audioBlobUrl, duration, isPlaying]);

  const handlePlayClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!audioRef.current || !audioBlobUrl) {
      if (audioError) return;
      setAudioError('Audio not ready');
      return;
    }

    const audio = audioRef.current;

    try {
      if (isPlaying) {
        audio.pause();
      } else {
        // Pause any other playing audio on the page
        const allAudio = document.querySelectorAll('audio');
        allAudio.forEach(a => {
          if (a !== audio && !a.paused) {
            a.pause();
          }
        });

        audio.currentTime = 0; // Start from beginning
        setProgress(0);
        await audio.play();
      }
    } catch (error) {
      console.error('Audio playback failed:', error);
      setIsPlaying(false);
      setProgress(0);
      setAudioError(isSafari ? 'Safari playback limited' : 'Playback failed');
    }
  };

  const formatViews = (views: number): string => {
    if (views >= 1000000) return `${(views / 1000000).toFixed(1)}M`;
    if (views >= 1000) return `${(views / 1000).toFixed(1)}K`;
    return views.toString();
  };

  const getCardClasses = () => {
    const baseClasses = "group relative overflow-hidden transition-all duration-300 ease-out block";
    
    if (variant === 'featured') {
      return `${baseClasses} bg-gray-900 rounded-2xl shadow-xl hover:shadow-2xl border-2 border-gray-700 hover:border-bickqr-red/50 hover:scale-[1.02] hover:-translate-y-1`;
    }
    
    return `${baseClasses} bg-gray-900 rounded-xl shadow-lg hover:shadow-xl border border-gray-700 hover:border-gray-600 hover:scale-[1.01] hover:-translate-y-0.5`;
  };

  const getPlayButtonContent = () => {
    // Responsive icon sizes
    const iconSize = variant === 'featured' 
      ? 'w-5 h-5 sm:w-6 h-6 md:w-7 h-7 text-white' 
      : 'w-4 h-4 sm:w-5 h-5 md:w-6 h-6 text-black';
    
    if (isLoading) {
      return <Loader2 className={`${iconSize} animate-spin`} />;
    }
    
    if (audioError) {
      return <AlertCircle className={iconSize} />;
    }
    
    if (isPlaying) {
      return <Pause className={`${iconSize} transform transition-transform duration-200 ${isHovered ? 'scale-110' : 'scale-100'}`} />;
    }
    
    return <Play className={`${iconSize} transform transition-transform duration-200 ${isHovered ? 'scale-110' : 'scale-100'}`} />;
  };

  const getPlayButtonClasses = () => {
    const baseClasses = "relative flex items-center justify-center rounded-full transition-all duration-300 ease-out border-2 shadow-lg";
    
    // Responsive sizing - smaller on mobile, larger on desktop
    const sizeClasses = variant === 'featured' 
      ? 'w-10 h-10 sm:w-12 h-12 md:w-14 h-14 lg:w-16 h-16' 
      : 'w-8 h-8 sm:w-10 h-10 md:w-12 h-12 lg:w-14 h-14';
    
    if (audioError) {
      return `${baseClasses} ${sizeClasses} bg-gray-700 border-gray-600 cursor-not-allowed shadow-gray-800/50`;
    }
    
    if (isLoading) {
      return `${baseClasses} ${sizeClasses} bg-gray-800 border-gray-600 shadow-gray-800/50`;
    }
    
    if (isPlaying) {
      const playingClasses = variant === 'featured' 
        ? 'bg-gradient-to-br from-bickqr-red to-bickqr-red-hover border-bickqr-red shadow-bickqr-red/40' 
        : 'bg-gradient-to-br from-bickqr-yellow to-yellow-500 border-bickqr-yellow shadow-bickqr-yellow/40';
      return `${baseClasses} ${sizeClasses} ${playingClasses} scale-110 shadow-xl`;
    }
    
    const defaultClasses = variant === 'featured' 
      ? 'bg-gradient-to-br from-bickqr-red to-bickqr-red-hover border-bickqr-red/30 hover:border-bickqr-red shadow-bickqr-red/20 hover:shadow-bickqr-red/40' 
      : 'bg-gradient-to-br from-bickqr-yellow to-yellow-500 border-bickqr-yellow/30 hover:border-bickqr-yellow shadow-bickqr-yellow/20 hover:shadow-bickqr-yellow/40';
    
    return `${baseClasses} ${sizeClasses} ${defaultClasses} ${isHovered ? 'scale-110 shadow-xl' : 'scale-100'} hover:shadow-xl`;
  };

  return (
    <>
      {/* Hidden audio element */}
      {audioBlobUrl && (
        <audio
          ref={audioRef}
          src={audioBlobUrl}
          preload="metadata"
          style={{ display: 'none' }}
        />
      )}
      
      <Link
        to={`/b/${clip.slug}`}
        className={getCardClasses()}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Dynamic playback progress overlay */}
        <div 
          className="absolute inset-0 bg-gradient-to-r from-bickqr-red/20 via-bickqr-yellow/20 to-bickqr-red/20 transition-all duration-300 ease-out"
          style={{
            width: `${progress}%`,
            opacity: isPlaying ? 0.8 : 0,
            transform: `scaleX(${progress / 100})`,
            transformOrigin: 'left center'
          }}
        />
        
        {/* Subtle background gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-bickqr-red/3 via-transparent to-bickqr-yellow/3 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        
        <div className={`relative z-10 ${variant === 'featured' ? 'p-4 sm:p-5 md:p-6' : 'p-3 sm:p-4 md:p-5'}`}>
          {/* Main content row */}
          <div className="flex items-start justify-between gap-2 sm:gap-3 md:gap-4">
            {/* Left side - Content */}
            <div className="flex-1 min-w-0 space-y-2 sm:space-y-3">
              {/* Title */}
              <h3 className={`
                font-bold leading-tight group-hover:text-bickqr-yellow transition-colors duration-300 line-clamp-2
                ${variant === 'featured' ? 'text-sm sm:text-base md:text-lg lg:text-xl text-white' : 'text-xs sm:text-sm md:text-base lg:text-lg text-white'}
              `}>
                {clip.title}
              </h3>
              
              {/* Creator info */}
              {clip.username && (
                <div className="flex items-center gap-1 sm:gap-2">
                  <User className="w-2 h-2 sm:w-3 h-3 text-gray-500" />
                  <span className="text-xs text-gray-500 group-hover:text-gray-400 transition-colors duration-200">
                    by {clip.username}
                  </span>
                </div>
              )}
              
              {/* Tags */}
              {clip.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 sm:gap-2">
                  {clip.tags.slice(0, 3).map((tag, index) => (
                    <span
                      key={tag}
                      className={`
                        inline-flex items-center gap-1 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full text-xs font-medium transition-all duration-200 border
                        ${index === 0 
                          ? 'bg-bickqr-red/10 text-bickqr-yellow border-bickqr-yellow/30 hover:border-bickqr-yellow/50' 
                          : 'bg-gray-800/80 text-gray-300 border-gray-700 hover:border-gray-600 hover:text-white'
                        }
                        group-hover:scale-105
                      `}
                    >
                      <Hash className="w-1.5 h-1.5 sm:w-2.5 h-2.5" />
                      <span className="text-xs">{tag}</span>
                    </span>
                  ))}
                  {clip.tags.length > 3 && (
                    <span className="px-2 py-0.5 sm:px-3 sm:py-1 bg-gray-800/60 text-gray-400 rounded-full border border-gray-700 text-xs">
                      +{clip.tags.length - 3}
                    </span>
                  )}
                </div>
              )}
              
              {/* Stats row - removed creation date */}
              <div className="flex items-center gap-2 sm:gap-3 md:gap-5 text-xs sm:text-sm text-gray-400">
                {/* Views */}
                <div className="flex items-center gap-1 sm:gap-2 group/stat">
                  <div className="p-0.5 sm:p-1 rounded-full bg-gray-800 border border-gray-700 group-hover/stat:bg-bickqr-red/20 group-hover/stat:border-bickqr-red/30 transition-all duration-200">
                    <Eye className="w-2 h-2 sm:w-3.5 h-3.5 group-hover/stat:text-bickqr-red transition-colors duration-200" />
                  </div>
                  <span className="font-medium group-hover/stat:text-white transition-colors duration-200">
                    {formatViews(clip.views)}
                  </span>
                </div>
                
                {/* Duration */}
                <div className="flex items-center gap-1 sm:gap-2 group/stat">
                  <div className="p-0.5 sm:p-1 rounded-full bg-gray-800 border border-gray-700 group-hover/stat:bg-bickqr-yellow/20 group-hover/stat:border-bickqr-yellow/30 transition-all duration-200">
                    <Volume2 className="w-2 h-2 sm:w-3.5 h-3.5 group-hover/stat:text-bickqr-yellow transition-colors duration-200" />
                  </div>
                  <span className="font-medium group-hover/stat:text-white transition-colors duration-200">
                    {clip.duration_s}s
                  </span>
                </div>
              </div>
            </div>
            
            {/* Right side - Controls */}
            <div className="flex-shrink-0 flex flex-col items-center gap-2 sm:gap-3">
              {/* Bookmark button */}
              <BookmarkButton 
                clipId={clip.id} 
                size="sm"
                onBookmarkChange={onBookmarkChange}
              />
              
              {/* Enhanced playable button with responsive sizing */}
              <div className="relative">
                <button
                  onClick={handlePlayClick}
                  disabled={isLoading || audioError !== null}
                  className={getPlayButtonClasses()}
                  title={
                    audioError ? audioError :
                    isLoading ? 'Loading audio...' :
                    isPlaying ? 'Pause preview' : 'Play preview'
                  }
                >
                  {getPlayButtonContent()}
                  
                  {/* Enhanced inner glow effect */}
                  {!audioError && !isLoading && (
                    <div className={`
                      absolute inset-2 sm:inset-3 rounded-full transition-all duration-300
                      ${isHovered || isPlaying 
                        ? 'bg-white/20 opacity-100 scale-100' 
                        : 'bg-white/10 opacity-0 scale-90'
                      }
                    `} />
                  )}
                  
                  {/* Enhanced playing indicator ring with pulse */}
                  {isPlaying && (
                    <>
                      <div className="absolute inset-0 rounded-full border-2 border-white/40 animate-pulse" />
                      <div className="absolute -inset-1 rounded-full border border-white/20 animate-ping" />
                    </>
                  )}
                  
                  {/* Hover glow effect */}
                  {isHovered && !audioError && !isLoading && (
                    <div className={`
                      absolute -inset-1 sm:-inset-2 rounded-full blur-md transition-opacity duration-300
                      ${variant === 'featured' 
                        ? 'bg-bickqr-red/30' 
                        : 'bg-bickqr-yellow/30'
                      }
                    `} />
                  )}
                </button>
                
                {/* Trending indicator */}
                {showTrending && (
                  <div className="absolute -top-1 -right-1 sm:-top-2 sm:-right-2 w-4 h-4 sm:w-6 h-6 bg-gradient-to-br from-orange-500 to-red-500 rounded-full flex items-center justify-center border-2 border-gray-900 shadow-lg">
                    <span className="text-xs text-white font-bold">🔥</span>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* Progress indicator bar at bottom */}
          {isPlaying && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-800/50">
              <div 
                className="h-full bg-gradient-to-r from-bickqr-red via-bickqr-yellow to-bickqr-red transition-all duration-100 ease-linear"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
          
          {/* Hover overlay effect */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-xl" />
        </div>
        
        {/* Bottom accent line */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-bickqr-red via-bickqr-yellow to-bickqr-red opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-b-xl" />
      </Link>
    </>
  );
};

export default ClipCard;