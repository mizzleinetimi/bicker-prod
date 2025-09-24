import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Share2, Copy, Download, Play, Pause, Eye, Calendar, AlertCircle, Volume2, SkipBack, SkipForward, Repeat, ExternalLink, Shuffle } from 'lucide-react';
import Logo from '../components/Logo';
import BookmarkButton from '../components/BookmarkButton';
import { getClipBySlug, incrementViews, Clip } from '../lib/supabase';
import { fetchAndDecode, audioBufferToMp3, download } from '../utils/mp3';
import { shareWithWatermark, downloadOriginal } from '../utils/shareWithWatermark';
import { getCurrentUser } from '../lib/auth';

import { isSafari } from '../utils/isSafari';

// Utility function to fetch file with CORS handling
const fetchFileWithCORS = async (url: string): Promise<Uint8Array> => {
  console.log('📥 Fetching audio file for playback:', url);
  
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
    console.log('✅ Audio file fetched successfully, size:', arrayBuffer.byteLength);
    return new Uint8Array(arrayBuffer);
    
  } catch (directError) {
    console.log('⚠️ Direct fetch failed, trying CORS proxy:', directError);
    
    // Try with CORS proxy
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
    
    try {
      const response = await fetch(proxyUrl);
      
      if (!response.ok) {
        throw new Error(`Proxy HTTP ${response.status}: ${response.statusText}`);
      }
      
      const arrayBuffer = await response.arrayBuffer();
      console.log('✅ Proxy fetch successful, size:', arrayBuffer.byteLength);
      return new Uint8Array(arrayBuffer);
      
    } catch (proxyError) {
      console.error('❌ Both direct and proxy fetch failed:', proxyError);
      throw new Error('Unable to load audio file for playback.');
    }
  }
};

// Generate MP4 URL from clip ID
const generateMp4Url = (clipId: string): string => {
  return `https://acsxebdxirvmhrbedyvr.supabase.co/storage/v1/object/public/clips/mp4/${clipId}.mp4`;
};

const BickPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [bick, setBick] = useState<Clip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const [hasIncrementedViews, setHasIncrementedViews] = useState(false);
  const [audioBlobUrl, setAudioBlobUrl] = useState<string>('');
  const [audioLoading, setAudioLoading] = useState(false);
  const [mp3Loading, setMp3Loading] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  
  // Audio player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isLooping, setIsLooping] = useState(true); // Default to ON
  
  const audioRef = useRef<HTMLAudioElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchBick = async () => {
      if (!slug) return;
      
      try {
        setLoading(true);
        
        // Check authentication
        const user = await getCurrentUser();
        setIsAuthenticated(!!user);
        
        const clip = await getClipBySlug(slug);
        
        if (!clip) {
          setError('Bick not found');
          return;
        }
        
        setBick(clip);
        
        // Increment views (only once per page load)
        if (!hasIncrementedViews) {
          await incrementViews(clip.id);
          setHasIncrementedViews(true);
          // Update local state to reflect the view increment
          setBick(prev => prev ? { ...prev, views: prev.views + 1 } : null);
        }

        // Choose best playback source
        const audioUrl = clip.file_url_mp3 ?? clip.file_url;
        if (audioUrl.includes('/pending/')) {
          setAudioError('Clip is still processing…');
          return;
        }

        if (audioUrl) {
          console.log('🎵 Loading audio file for playback...', { isSafari });
          setAudioLoading(true);
          setAudioError(null);
          
          try {
            const audioData = await fetchFileWithCORS(audioUrl);
            const currentMime = audioUrl.endsWith('.mp3') ? 'audio/mpeg' : 'audio/webm';
            const audioBlob = new Blob([audioData], { type: currentMime });
            const blobUrl = URL.createObjectURL(audioBlob);
            setAudioBlobUrl(blobUrl);
            console.log('✅ Audio blob URL created for playback');
          } catch (audioError) {
            console.error('❌ Failed to load audio for playback:', audioError);
            console.error('❌ Failed to load WebM audio for playback:', audioError);
            const errorMsg = isSafari 
              ? 'Audio playback may be limited in Safari. Try downloading the file instead.'
              : 'Failed to load audio. Please try again.';
            setAudioError(errorMsg);
          } finally {
            setAudioLoading(false);
          }
        } else {
          console.error('❌ WebM audio URL (file_url) is missing for this clip.');
          setAudioError('Audio file is not available for this Bick.');
          setAudioBlobUrl(''); // Ensure no audio attempts to play
        }
      } catch (err) {
        console.error('Error fetching bick:', err);
        setError('Failed to load Bick');
      } finally {
        setLoading(false);
      }
    };

    fetchBick();

    // Cleanup function to revoke blob URL
    return () => {
      if (audioBlobUrl && audioBlobUrl.startsWith('blob:')) {
        console.log('🧹 Revoking audio blob URL');
        URL.revokeObjectURL(audioBlobUrl);
      }
    };
  }, [slug, hasIncrementedViews]);

  // Audio event handlers
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      setDuration(audio.duration);
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const handleEnded = () => {
      if (isLooping) {
        audio.currentTime = 0;
        audio.play();
      } else {
        setIsPlaying(false);
        setCurrentTime(0);
      }
    };

    const handlePlay = () => {
      setIsPlaying(true);
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    const handleError = () => {
      setAudioError('Playback failed');
      setIsPlaying(false);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('error', handleError);
    };
  }, [audioBlobUrl, isLooping]);

  // Clean up blob URL when component unmounts or bick changes
  useEffect(() => {
    return () => {
      if (audioBlobUrl && audioBlobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(audioBlobUrl);
      }
    };
  }, [audioBlobUrl]);

  const togglePlayPause = async () => {
    if (!audioRef.current || !audioBlobUrl) return;
    
    try {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        await audioRef.current.play();
      }
    } catch (error) {
      console.error('Audio playback failed:', error);
      setAudioError(isSafari ? 'Safari playback limited' : 'Playback failed');
    }
  };

  const handleProgressClick = (e: React.MouseEvent) => {
    if (!audioRef.current || !progressRef.current || !duration) return;
    
    const rect = progressRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newTime = (clickX / rect.width) * duration;
    
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const skipBackward = () => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 5);
  };

  const skipForward = () => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = Math.min(duration, audioRef.current.currentTime + 5);
  };

  const formatTime = (time: number): string => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const generateMP3File = async (): Promise<File> => {
    if (!bick) throw new Error('No bick data available');

    // If we have a stored MP3 URL, fetch it directly
    if (bick.file_url_mp3) {
      console.log('📥 Fetching existing MP3 file...');
      const audioData = await fetchFileWithCORS(bick.file_url_mp3);
      const mp3Blob = new Blob([audioData], { type: 'audio/mpeg' });
      return new File([mp3Blob], `${bick.title}.mp3`, { type: 'audio/mpeg' });
    }

    // Otherwise, convert WebM to MP3 on the client
    console.log('🎵 Converting WebM to MP3 for sharing...');
    
    if (isSafari) {
      throw new Error('MP3 conversion is not supported in Safari. Please use Chrome or Firefox for sharing MP3 files.');
    }
    
    const audioBuffer = await fetchAndDecode(bick.file_url);
    const mp3Blob = await audioBufferToMp3(audioBuffer);
    return new File([mp3Blob], `${bick.title}.mp3`, { type: 'audio/mpeg' });
  };

  const handleShare = async () => {
    if (!bick) return;
    
    setShareLoading(true);
    try {
      // Check if we have a pre-converted MP4 file first
      const mp4Url = generateMp4Url(bick.id);
      
      try {
        // Test if MP4 file exists
        const response = await fetch(mp4Url, { method: 'HEAD' });
        if (response.ok) {
          console.log('🎵 Using pre-converted MP4 for sharing...');
          await shareWithWatermark(mp4Url, bick.id);
          return;
        }
      } catch (mp4Error) {
        console.log('⚠️ Pre-converted MP4 not available, falling back to WebM conversion');
      }
      
      // Fallback: Use existing MP3 URL or convert WebM
      let mp3Url = bick.file_url_mp3;
      
      if (!mp3Url) {
        // Convert WebM to MP3 first if no MP3 URL exists
        if (isSafari) {
          throw new Error('MP3 sharing is not supported in Safari. Please use Chrome or Firefox.');
        }
        
        console.log('🎵 Converting WebM to MP3 for watermarking...');
        const audioBuffer = await fetchAndDecode(bick.file_url);
        const mp3Blob = await audioBufferToMp3(audioBuffer);
        mp3Url = URL.createObjectURL(mp3Blob);
      }
      
      // Share with watermark
      await shareWithWatermark(mp3Url, bick.id);
      
      // Clean up temporary URL if created
      if (!bick.file_url_mp3 && mp3Url) {
        URL.revokeObjectURL(mp3Url);
      }
      
    } catch (err: any) {
      console.error('❌ Share failed:', err);
      
      // If user cancelled, don't show error
      if (err.name === 'AbortError') {
        return;
      }
      
      // For other errors, fall back to copy link
      console.log('🔄 Falling back to copy link...');
      handleCopyLink();
    } finally {
      setShareLoading(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      const shareUrl = `${window.location.origin}/b/${bick?.slug}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.log('Failed to copy link');
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = `${window.location.origin}/b/${bick?.slug}`;
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
      } catch (fallbackErr) {
        console.log('Fallback copy also failed');
      }
      document.body.removeChild(textArea);
    }
  };

  const handleDownloadMP4 = () => {
    if (!bick) return;
    
    // Use the pre-converted MP4 file from the external worker
    const mp4Url = generateMp4Url(bick.id);
    console.log('💾 Downloading pre-converted MP4:', mp4Url);
    downloadOriginal(mp4Url, `${bick.title}.mp4`);
  };

  const handleDownloadMP3 = async () => {
    if (!bick) return;

    // If we have a stored MP3 URL, use it directly (no watermark for downloads)
    if (bick.file_url_mp3) {
      downloadOriginal(bick.file_url_mp3, `${bick.title}.mp3`);
      return;
    }

    // Otherwise, convert WebM to MP3 on the client (no watermark for downloads)
    setMp3Loading(true);
    try {
      console.log('🎵 Converting WebM to MP3...');
      
      if (isSafari) {
        // Safari has limited support for client-side conversion
        throw new Error('MP3 conversion is not supported in Safari. Please download the MP4 version or use Chrome/Firefox.');
      }
      
      const audioBuffer = await fetchAndDecode(bick.file_url);
      const mp3Blob = await audioBufferToMp3(audioBuffer);
      download(mp3Blob, `${bick.title}.mp3`);
      console.log('✅ MP3 conversion and download complete');
    } catch (err: any) {
      console.error('❌ MP3 conversion failed:', err);
      const errorMsg = isSafari 
        ? 'MP3 conversion is not supported in Safari. Please download the MP4 version instead.'
        : 'Failed to convert to MP3. Please try downloading the MP4 version instead.';
      setError(errorMsg);
    } finally {
      setMp3Loading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bickqr-dark text-white flex items-center justify-center">
        <div className="text-center">
          <div className="relative w-12 h-12 mx-auto mb-4">
            <div className="absolute inset-0 rounded-full border-2 border-gray-700"></div>
            <div className="absolute inset-0 rounded-full border-2 border-bickqr-red border-t-transparent animate-spin"></div>
          </div>
          <p className="text-gray-400 text-sm">Loading your Bick...</p>
        </div>
      </div>
    );
  }

  if (error || !bick) {
    return (
      <div className="min-h-screen bg-bickqr-dark text-white">
        <div className="container mx-auto px-6 py-8">
          <Link to="/" className="inline-block mb-8">
            <Logo size="md" />
          </Link>
          
          <div className="max-w-sm mx-auto text-center">
            <div className="bg-gray-900/80 backdrop-blur-sm rounded-2xl p-6 border border-gray-800">
              <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
              <h1 className="text-lg font-bold mb-2 text-red-400">Oops!</h1>
              <p className="text-gray-400 text-sm mb-4">{error || 'Bick not found'}</p>
              <Link to="/explore" className="btn-primary text-sm">
                Browse Other Bicks
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bickqr-dark text-white">
      <div className="container mx-auto px-6 py-8">
        <Link to="/" className="inline-block mb-8">
          <Logo size="md" />
        </Link>

        <div className="max-w-sm mx-auto">
          {/* Modern Minimalist Cassette Player */}
          <div className="relative">
            {/* Main Cassette Body */}
            <div className="bg-gray-900/95 backdrop-blur-sm rounded-3xl shadow-2xl border border-gray-800/50 overflow-hidden">
              
              {/* Title Section */}
              <div className="bg-gray-800/80 backdrop-blur-sm px-4 py-3 border-b border-gray-700/50">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h1 className="text-base font-bold text-white mb-1 line-clamp-2">{bick.title}</h1>
                    <div className="flex items-center justify-between text-xs text-gray-400">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1">
                          <Eye className="w-3 h-3" />
                          {bick.views.toLocaleString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <Volume2 className="w-3 h-3" />
                          {bick.duration_s}s
                        </span>
                      </div>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(bick.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  
                  {/* Bookmark button in header */}
                  <BookmarkButton 
                    clipId={bick.id} 
                    size="sm"
                  />
                </div>
              </div>

              {/* Cassette Player Area */}
              <div className="p-4">
                {/* Safari Notice */}
                {isSafari && (
                  <div className="mb-3 p-2 bg-blue-900/20 border border-blue-500/20 rounded-xl text-blue-200 text-xs">
                    <span className="font-medium">🍎 Safari:</span> Limited audio support
                  </div>
                )}

                {/* Cassette Reels and Play Button */}
                <div className="flex items-center justify-between mb-4">
                  {/* Left Reel */}
                  <div className="relative">
                    <div className={`w-8 h-8 rounded-full border border-gray-600/50 bg-gray-800/50 ${isPlaying ? 'animate-spin' : ''}`}>
                      <div className="w-full h-full rounded-full bg-gradient-to-br from-gray-700 to-gray-800 flex items-center justify-center">
                        <div className="w-1 h-1 rounded-full bg-gray-500"></div>
                      </div>
                    </div>
                  </div>

                  {/* Enhanced Center Play Button */}
                  <button
                    onClick={togglePlayPause}
                    disabled={!audioBlobUrl || audioError !== null || audioLoading}
                    className="group relative w-14 h-14 bg-gradient-to-br from-bickqr-red via-bickqr-red to-bickqr-red-hover hover:from-bickqr-red-hover hover:via-bickqr-red hover:to-bickqr-red rounded-full transition-all duration-300 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed border border-bickqr-red/30 hover:border-bickqr-red hover:scale-105 hover:shadow-xl hover:shadow-bickqr-red/20"
                  >
                    {/* Outer glow ring */}
                    <div className="absolute -inset-1 bg-gradient-to-br from-bickqr-red/20 to-bickqr-red-hover/20 rounded-full blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                    
                    {/* Inner content */}
                    <div className="relative z-10 w-full h-full flex items-center justify-center">
                      {audioLoading ? (
                        <div className="relative w-5 h-5">
                          <div className="absolute inset-0 rounded-full border border-white/30"></div>
                          <div className="absolute inset-0 rounded-full border border-white border-t-transparent animate-spin"></div>
                        </div>
                      ) : isPlaying ? (
                        <Pause className="w-6 h-6 text-white drop-shadow-sm" />
                      ) : (
                        <Play className="w-6 h-6 text-white ml-0.5 drop-shadow-sm" />
                      )}
                    </div>
                    
                    {/* Playing indicator rings */}
                    {isPlaying && (
                      <>
                        <div className="absolute inset-0 rounded-full border border-white/40 animate-pulse"></div>
                        <div className="absolute -inset-1 rounded-full border border-white/20 animate-ping"></div>
                      </>
                    )}
                    
                    {/* Inner highlight */}
                    <div className="absolute inset-2 sm:inset-3 rounded-full bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                  </button>

                  {/* Right Reel */}
                  <div className="relative">
                    <div className={`w-8 h-8 rounded-full border border-gray-600/50 bg-gray-800/50 ${isPlaying ? 'animate-spin' : ''}`}>
                      <div className="w-full h-full rounded-full bg-gradient-to-br from-gray-700 to-gray-800 flex items-center justify-center">
                        <div className="w-1 h-1 rounded-full bg-gray-500"></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Progress and Time Display */}
                {!audioError && !audioLoading && (
                  <div className="space-y-2 mb-4">
                    {/* Time Display */}
                    <div className="text-center">
                      <div className="inline-block bg-black/60 backdrop-blur-sm rounded-lg px-2 py-1 border border-gray-700/50">
                        <div className="font-mono text-bickqr-yellow text-xs">
                          {formatTime(currentTime)} / {formatTime(duration)}
                        </div>
                      </div>
                    </div>
                    
                    {/* Progress Bar */}
                    <div
                      ref={progressRef}
                      onClick={handleProgressClick}
                      className="relative h-1.5 bg-gray-800/80 rounded-full cursor-pointer border border-gray-700/30 overflow-hidden"
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-bickqr-red to-bickqr-yellow rounded-full transition-all duration-100"
                        style={{ width: duration ? `${(currentTime / duration) * 100}%` : '0%' }}
                      />
                    </div>
                  </div>
                )}

                {/* Error Display */}
                {audioError && (
                  <div className="text-center py-2 mb-4">
                    <AlertCircle className="w-4 h-4 text-red-400 mx-auto mb-1" />
                    <span className="text-red-400 text-xs">{audioError}</span>
                  </div>
                )}

                {/* Secondary Controls */}
                <div className="flex items-center justify-center gap-2 mb-4">
                  <button
                    onClick={skipBackward}
                    className="p-1.5 bg-gray-800/60 hover:bg-gray-700/60 rounded-lg transition-colors border border-gray-700/30"
                    title="Back 5s"
                  >
                    <SkipBack className="w-3 h-3 text-gray-300" />
                  </button>
                  
                  <button
                    onClick={() => setIsLooping(!isLooping)}
                    className={`p-1.5 rounded-lg transition-colors border ${
                      isLooping 
                        ? 'bg-bickqr-yellow/20 text-bickqr-yellow border-bickqr-yellow/30' 
                        : 'bg-gray-800/60 hover:bg-gray-700/60 text-gray-300 border-gray-700/30'
                    }`}
                    title="Loop"
                  >
                    <Repeat className="w-3 h-3" />
                  </button>
                  
                  <button
                    onClick={skipForward}
                    className="p-1.5 bg-gray-800/60 hover:bg-gray-700/60 rounded-lg transition-colors border border-gray-700/30"
                    title="Forward 5s"
                  >
                    <SkipForward className="w-3 h-3 text-gray-300" />
                  </button>
                </div>

                {/* Integrated Action Buttons */}
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <button
                    onClick={handleShare}
                    disabled={shareLoading}
                    className="flex items-center justify-center gap-1.5 p-2 bg-blue-600/80 hover:bg-blue-600 disabled:bg-blue-800/50 disabled:cursor-not-allowed text-white text-xs font-medium rounded-xl transition-colors border border-blue-500/30"
                    title="Share watermarked MP3"
                  >
                    {shareLoading ? (
                      <div className="relative w-3 h-3">
                        <div className="absolute inset-0 rounded-full border border-white/30"></div>
                        <div className="absolute inset-0 rounded-full border border-white border-t-transparent animate-spin"></div>
                      </div>
                    ) : (
                      <Share2 className="w-3 h-3" />
                    )}
                    {shareLoading ? 'Preparing...' : 'Share'}
                  </button>
                  
                  <button
                    onClick={handleCopyLink}
                    className="flex items-center justify-center gap-1.5 p-2 bg-gray-700/80 hover:bg-gray-700 text-white text-xs font-medium rounded-xl transition-colors border border-gray-600/30"
                  >
                    <Copy className="w-3 h-3" />
                    {copySuccess ? 'Copied!' : 'Copy'}
                  </button>
                  
                  <button
                    onClick={handleDownloadMP4}
                    className="flex items-center justify-center gap-1.5 p-2 bg-green-600/80 hover:bg-green-600 text-white text-xs font-medium rounded-xl transition-colors border border-green-500/30"
                    title="Download pre-converted MP4 (no watermark)"
                  >
                    <Download className="w-3 h-3" />
                    MP4
                  </button>

                  <button
                    onClick={handleDownloadMP3}
                    disabled={mp3Loading}
                    className="flex items-center justify-center gap-1.5 p-2 bg-purple-600/80 hover:bg-purple-600 disabled:bg-purple-800/50 disabled:cursor-not-allowed text-white text-xs font-medium rounded-xl transition-colors border border-purple-500/30"
                    title="Download original MP3 (no watermark)"
                  >
                    {mp3Loading ? (
                      <div className="relative w-3 h-3">
                        <div className="absolute inset-0 rounded-full border border-white/30"></div>
                        <div className="absolute inset-0 rounded-full border border-white border-t-transparent animate-spin"></div>
                      </div>
                    ) : (
                      <Download className="w-3 h-3" />
                    )}
                    MP3
                  </button>
                </div>

                {/* Rebix Button - Only show for authenticated users */}
                {isAuthenticated && (
                  <Link
                    to={`/rebix/${slug}`}
                    className="w-full flex items-center justify-center gap-1.5 p-2 bg-gradient-to-r from-purple-600/80 to-bickqr-red/80 hover:from-purple-600 hover:to-bickqr-red text-white text-xs font-medium rounded-xl transition-colors border border-purple-500/30"
                    title="Create a Rebix with this Bick"
                  >
                    <Shuffle className="w-3 h-3" />
                    Create Rebix
                  </Link>
                )}

                {/* Hidden audio element */}
                {audioBlobUrl && (
                  <audio
                    ref={audioRef}
                    src={audioBlobUrl}
                    preload="metadata"
                    loop={isLooping}
                    volume={volume}
                    style={{ display: 'none' }}
                  />
                )}
              </div>
            </div>

            {/* Tags - Clean layout below cassette */}
            {bick.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 justify-center">
                {bick.tags.map((tag, index) => (
                  <Link
                    key={tag}
                    to={`/tag/${tag}`}
                    className={`px-2 py-1 rounded-full text-xs font-medium transition-all duration-200 ${
                      index === 0 
                        ? 'bg-bickqr-red/10 text-bickqr-yellow border border-bickqr-yellow/20 hover:border-bickqr-yellow/40' 
                        : 'bg-gray-800/60 text-gray-300 border border-gray-700/40 hover:border-gray-600/60 hover:text-white'
                    }`}
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="mt-6 text-center">
            <div className="flex items-center justify-center gap-2 text-gray-400 mb-2 text-xs">
              <span>Made with</span>
              <Logo size="sm" showText={false} />
              <span className="font-medium text-bickqr-yellow">Bickqr</span>
            </div>
            
            <Link 
              to="/explore" 
              className="text-bickqr-yellow hover:text-bickqr-red transition-colors text-xs"
            >
              Discover more Bicks →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BickPage;