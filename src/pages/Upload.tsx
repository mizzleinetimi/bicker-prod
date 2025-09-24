import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Upload as UploadIcon, Video, Music, AlertCircle, FileAudio, FileVideo, ArrowRight } from 'lucide-react';
import Header from '../components/Header';
import ClipEditor from '../components/ClipEditor';
import AudioEditor from '../components/AudioEditor';
import { getCurrentUser, canCreateAnonymousBick, getAnonymousBickCount, onAuthStateChange } from '../lib/auth';
import { User } from '@supabase/supabase-js';

const Upload: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileType, setFileType] = useState<'video' | 'audio' | null>(null);
  const [isVideoEditorOpen, setIsVideoEditorOpen] = useState(false);
  const [isAudioEditorOpen, setIsAudioEditorOpen] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);

  // Detect Safari browser
  const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

  // Initialize user state and listen for auth changes
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const currentUser = await getCurrentUser();
        setUser(currentUser);
        
        // If user is not authenticated and has exhausted free bicks, show auth prompt
        if (!currentUser && !canCreateAnonymousBick()) {
          setShowAuthPrompt(true);
        }
      } catch (error) {
        console.error('Error getting current user:', error);
        setUser(null);
        
        // Check if anonymous user has exhausted free bicks
        if (!canCreateAnonymousBick()) {
          setShowAuthPrompt(true);
        }
      } finally {
        setIsLoadingUser(false);
      }
    };

    initializeAuth();

    // Listen for auth state changes
    const { data: { subscription } } = onAuthStateChange((user) => {
      setUser(user);
      setIsLoadingUser(false);
      
      // Reset auth prompt when user signs in
      if (user) {
        setShowAuthPrompt(false);
        setFileError(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const validateFile = (file: File): { type: 'video' | 'audio' | null; error: string | null } => {
    // Check file size (30MB limit)
    const maxSize = 30 * 1024 * 1024; // 30MB in bytes
    if (file.size > maxSize) {
      return { type: null, error: 'File size must be less than 30MB' };
    }

    // Normalise name (some mobile sources may lack it)
    const safeName = (file.name || '').toLowerCase();

    // Check for video files
    const videoTypes = ['video/mp4', 'video/quicktime', 'video/mov'];
    const isVideo = videoTypes.includes(file.type) || safeName.match(/\.(mp4|mov)$/);
    
    // Check for audio files
    const audioTypes = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/m4a'];
    const isAudio = audioTypes.includes(file.type) || safeName.match(/\.(mp3|wav|ogg|m4a)$/);

    if (isVideo) {
      // Safari-specific validation for video
      if (isSafari && file.type !== 'video/mp4') {
        return { type: null, error: 'Safari works best with MP4 files. Please convert your video to MP4 format.' };
      }
      return { type: 'video', error: null };
    }

    if (isAudio) {
      return { type: 'audio', error: null };
    }

    return { 
      type: null, 
      error: isSafari 
        ? 'Please select an MP4 video file or MP3 audio file for best Safari compatibility'
        : 'Please select a video file (MP4, MOV) or audio file (MP3, WAV, OGG, M4A)'
    };
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setFileError(null);
    
    if (file) {
      console.log('📁 File selected:', {
        name: file.name,
        type: file.type,
        size: file.size,
        isSafari
      });

      // Check if anonymous user can create more bicks
      if (!user && !canCreateAnonymousBick()) {
        setFileError(`You have reached the limit of 3 free bicks. Please sign up to create unlimited bicks!`);
        setShowAuthPrompt(true);
        // Clear the input
        event.target.value = '';
        return;
      }

      const { type, error } = validateFile(file);
      if (error) {
        setFileError(error);
        setSelectedFile(null);
        setFileType(null);
        // Clear the input
        event.target.value = '';
        return;
      }

      setSelectedFile(file);
      setFileType(type);
      
      if (type === 'video') {
        setIsVideoEditorOpen(true);
      } else if (type === 'audio') {
        setIsAudioEditorOpen(true);
      }
    }
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    
    const files = event.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      setFileError(null);
      
      // Check if anonymous user can create more bicks
      if (!user && !canCreateAnonymousBick()) {
        setFileError(`You have reached the limit of 3 free bicks. Please sign up to create unlimited bicks!`);
        setShowAuthPrompt(true);
        return;
      }
      
      const { type, error } = validateFile(file);
      if (error) {
        setFileError(error);
        return;
      }

      setSelectedFile(file);
      setFileType(type);
      
      if (type === 'video') {
        setIsVideoEditorOpen(true);
      } else if (type === 'audio') {
        setIsAudioEditorOpen(true);
      }
    }
  };

  const closeEditors = () => {
    setIsVideoEditorOpen(false);
    setIsAudioEditorOpen(false);
    setSelectedFile(null);
    setFileType(null);
    setFileError(null);
  };

  const handleAuthSuccess = () => {
    setShowAuthPrompt(false);
    setFileError(null);
  };

  // Show loading state while checking auth
  if (isLoadingUser) {
    return (
      <>
        <Header showAuthPrompt={showAuthPrompt} onAuthSuccess={handleAuthSuccess} />
        <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white flex items-center justify-center">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-bickqr-yellow border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-white/70">Loading...</p>
          </div>
        </div>
      </>
    );
  }

  const anonymousBickCount = getAnonymousBickCount();
  const remainingBicks = 3 - anonymousBickCount;
  const hasExhaustedFreeBicks = !user && !canCreateAnonymousBick();

  return (
    <>
      <Header showAuthPrompt={showAuthPrompt} onAuthSuccess={handleAuthSuccess} />
      
      <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white">
        {/* Subtle background elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-30">
          <div className="absolute top-20 left-10 w-1 h-1 bg-bickqr-yellow rounded-full animate-pulse"></div>
          <div className="absolute top-40 right-20 w-1 h-1 bg-bickqr-red rounded-full animate-pulse delay-1000"></div>
          <div className="absolute bottom-32 left-1/4 w-1 h-1 bg-bickqr-yellow rounded-full animate-pulse delay-500"></div>
          <div className="absolute bottom-20 right-10 w-1 h-1 bg-bickqr-red rounded-full animate-pulse delay-700"></div>
        </div>

        <div className="relative z-10 container mx-auto px-6 py-16">
          <div className="max-w-4xl mx-auto">
            {/* Enhanced header */}
            <div className="text-center mb-16">
              <h1 className="text-4xl md:text-5xl font-bold mb-6 leading-tight">
                Upload Your <span className="text-bickqr-red">Content</span>
              </h1>
              
              <p className="text-xl text-white/80 max-w-2xl mx-auto mb-8 leading-relaxed">
                Create shareable audio clips from videos or upload audio files directly. 
                Perfect for memes, reactions, and memorable moments.
              </p>

              {/* User Status */}
              {!user && (
                <div className="max-w-md mx-auto mb-8 p-4 bg-blue-900/50 border border-blue-500 rounded-xl text-blue-200">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">🎵</span>
                    <span className="font-semibold">Free User</span>
                  </div>
                  {hasExhaustedFreeBicks ? (
                    <p className="text-sm">
                      You have used all 3 free bicks. 
                      <button 
                        onClick={() => setShowAuthPrompt(true)} 
                        className="text-bickqr-yellow hover:text-bickqr-red transition-colors font-medium ml-1"
                      >
                        Sign up for unlimited!
                      </button>
                    </p>
                  ) : (
                    <p className="text-sm">
                      You have <strong>{remainingBicks}</strong> free bick{remainingBicks !== 1 ? 's' : ''} remaining. 
                      <button 
                        onClick={() => setShowAuthPrompt(true)} 
                        className="text-bickqr-yellow hover:text-bickqr-red transition-colors font-medium ml-1"
                      >
                        Sign up for unlimited!
                      </button>
                    </p>
                  )}
                </div>
              )}

              {/* Safari Notice */}
              {isSafari && (
                <div className="max-w-md mx-auto mb-8 p-4 bg-blue-900/50 border border-blue-500 rounded-xl text-blue-200">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">🍎</span>
                    <span className="font-semibold">Safari User</span>
                  </div>
                  <p className="text-sm">
                    For the best experience, please use <strong>MP4 videos</strong> and <strong>MP3 audio files</strong>. 
                    Consider using Chrome or Firefox for full feature support.
                  </p>
                </div>
              )}
            </div>

            {/* Show signup prompt if free bicks are exhausted */}
            {hasExhaustedFreeBicks && (
              <div className="max-w-2xl mx-auto mb-16">
                <div className="bg-gradient-to-r from-bickqr-red/20 to-bickqr-yellow/20 backdrop-blur-sm rounded-2xl p-8 border border-bickqr-yellow/30 text-center">
                  <h2 className="text-2xl font-bold mb-4 text-white">Free Limit Reached!</h2>
                  <p className="text-gray-300 mb-6">
                    You've used all 3 free bicks. Sign up now to create unlimited audio clips and unlock all features!
                  </p>
                  <button
                    onClick={() => setShowAuthPrompt(true)}
                    className="inline-flex items-center gap-2 bg-gradient-to-r from-bickqr-red to-bickqr-yellow text-white font-bold px-8 py-4 rounded-2xl hover:shadow-xl hover:scale-105 transition-all duration-200 text-lg"
                  >
                    Sign Up for Unlimited
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}

            {/* Upload Options - Only show if user can upload */}
            {(user || canCreateAnonymousBick()) && (
              <>
                <div className="grid md:grid-cols-2 gap-8 mb-16">
                  {/* Video Upload */}
                  <div className="bg-gray-900/80 backdrop-blur-sm rounded-2xl p-8 border border-gray-800 hover:border-gray-700 transition-all duration-300 group">
                    <div className="text-center mb-6">
                      <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-bickqr-red/20 to-bickqr-red/10 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                        <Video className="w-8 h-8 text-bickqr-red" />
                      </div>
                      <h3 className="text-2xl font-bold mb-2 text-white">From Video</h3>
                      <p className="text-gray-400 mb-6">
                        Extract audio clips from video files. Perfect for capturing funny moments, 
                        quotes, or sound effects from your favorite videos.
                      </p>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center gap-3 text-sm text-gray-300">
                        <FileVideo className="w-4 h-4 text-bickqr-red" />
                        <span>{isSafari ? 'MP4 format' : 'MP4, MOV formats'}</span>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-gray-300">
                        <ArrowRight className="w-4 h-4 text-bickqr-yellow" />
                        <span>Clip up to 10 seconds</span>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-gray-300">
                        <UploadIcon className="w-4 h-4 text-green-400" />
                        <span>30 MB max file size</span>
                      </div>
                    </div>
                  </div>

                  {/* Audio Upload */}
                  <div className="bg-gray-900/80 backdrop-blur-sm rounded-2xl p-8 border border-gray-800 hover:border-gray-700 transition-all duration-300 group">
                    <div className="text-center mb-6">
                      <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-bickqr-yellow/20 to-bickqr-yellow/10 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                        <Music className="w-8 h-8 text-bickqr-yellow" />
                      </div>
                      <h3 className="text-2xl font-bold mb-2 text-white">Direct Audio</h3>
                      <p className="text-gray-400 mb-6">
                        Upload audio files directly. Great for music clips, voice recordings, 
                        sound effects, or pre-edited audio content.
                      </p>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center gap-3 text-sm text-gray-300">
                        <FileAudio className="w-4 h-4 text-bickqr-yellow" />
                        <span>{isSafari ? 'MP3 format' : 'MP3, WAV, OGG, M4A formats'}</span>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-gray-300">
                        <ArrowRight className="w-4 h-4 text-bickqr-red" />
                        <span>Trim to 10 seconds max</span>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-gray-300">
                        <UploadIcon className="w-4 h-4 text-green-400" />
                        <span>30 MB max file size</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Unified Upload Area */}
                <div className="max-w-2xl mx-auto mb-16">
                  <div 
                    className="bg-gray-900/60 backdrop-blur-sm rounded-2xl p-12 border-2 border-dashed border-gray-700 hover:border-gray-600 transition-all duration-300 cursor-pointer group"
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                  >
                    <div className="text-center">
                      <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-bickqr-red/10 via-bickqr-yellow/10 to-bickqr-red/10 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                        <UploadIcon className="w-10 h-10 text-bickqr-yellow" />
                      </div>
                      
                      <input
                        type="file"
                        accept={isSafari ? ".mp4,.mp3" : ".mp4,.mov,.mp3,.wav,.ogg,.m4a"}
                        className="file-input-red w-full text-center text-lg"
                        id="fileInput"
                        onChange={handleFileChange}
                        disabled={hasExhaustedFreeBicks}
                      />
                      
                      <p className="mt-6 text-lg text-white/80 font-medium">
                        Choose a video or audio file
                      </p>
                      
                      <p className="mt-2 text-sm text-white/60">
                        30 MB max • {isSafari ? 'MP4/MP3 only' : 'Multiple formats supported'}
                      </p>
                      
                      {!user && !hasExhaustedFreeBicks && (
                        <p className="mt-2 text-sm text-bickqr-yellow">
                          {remainingBicks} free upload{remainingBicks !== 1 ? 's' : ''} remaining
                        </p>
                      )}
                      
                      <p className="mt-4 text-xs text-white/40">
                        Or drag and drop your file here
                      </p>
                    </div>
                  </div>

                  {/* File Error Display */}
                  {fileError && (
                    <div className="mt-4 p-4 bg-red-900/50 border border-red-500 rounded-xl text-red-200">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                        <span className="text-sm">{fileError}</span>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Features Grid - Always show */}
            <div className="grid md:grid-cols-3 gap-6 mb-16">
              <div className="text-center p-6 bg-gray-900/40 backdrop-blur-sm rounded-xl border border-gray-800">
                <div className="w-12 h-12 mx-auto mb-4 bg-bickqr-red/20 rounded-full flex items-center justify-center">
                  <Video className="w-6 h-6 text-bickqr-red" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Video Processing</h3>
                <p className="text-gray-400 text-sm">
                  Advanced timeline editor with precise trimming controls
                </p>
              </div>
              
              <div className="text-center p-6 bg-gray-900/40 backdrop-blur-sm rounded-xl border border-gray-800">
                <div className="w-12 h-12 mx-auto mb-4 bg-bickqr-yellow/20 rounded-full flex items-center justify-center">
                  <Music className="w-6 h-6 text-bickqr-yellow" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Audio Editing</h3>
                <p className="text-gray-400 text-sm">
                  Waveform visualization and precise audio trimming
                </p>
              </div>
              
              <div className="text-center p-6 bg-gray-900/40 backdrop-blur-sm rounded-xl border border-gray-800">
                <div className="w-12 h-12 mx-auto mb-4 bg-gradient-to-br from-bickqr-red/20 to-bickqr-yellow/20 rounded-full flex items-center justify-center">
                  <UploadIcon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Instant Sharing</h3>
                <p className="text-gray-400 text-sm">
                  Share anywhere with automatic format conversion
                </p>
              </div>
            </div>

            {/* Browse Section */}
            <div className="text-center">
              <h2 className="text-2xl font-bold mb-4">Need inspiration?</h2>
              <p className="text-white/70 mb-8">Check out what others are creating and sharing</p>
              
              <Link 
                to="/explore" 
                className="inline-flex items-center gap-2 bg-bickqr-yellow hover:bg-yellow-500 text-black font-semibold px-6 py-3 rounded-xl transition-all duration-200"
              >
                Browse Existing Bicks
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Editors - Only show if user can upload */}
      {(user || canCreateAnonymousBick()) && (
        <>
          <ClipEditor
            isOpen={isVideoEditorOpen}
            onClose={closeEditors}
            videoFile={fileType === 'video' ? selectedFile : null}
          />

          <AudioEditor
            isOpen={isAudioEditorOpen}
            onClose={closeEditors}
            audioFile={fileType === 'audio' ? selectedFile : null}
          />
        </>
      )}
    </>
  );
};

export default Upload;