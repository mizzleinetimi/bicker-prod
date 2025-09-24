import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Upload, Play, Pause, Download, Trash2, GripVertical, Plus, Volume2, AlertCircle, Loader2, Zap, Shuffle } from 'lucide-react';
import Header from '../components/Header';
import RebixTimeline from '../components/RebixTimeline';
import { getClipBySlug, Clip } from '../lib/supabase';
import { getCurrentUser } from '../lib/auth';
import { createRebix } from '../lib/rebixService';
import type { User } from '@supabase/supabase-js';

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

const Rebix: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  
  // State management
  const [originalBick, setOriginalBick] = useState<Clip | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [audioClips, setAudioClips] = useState<AudioClip[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState('');
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState('');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  
  // Audio preview state
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewAudio, setPreviewAudio] = useState<HTMLAudioElement | null>(null);
  const [totalDuration, setTotalDuration] = useState(0);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Detect Safari browser
  const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

  // Initialize audio context
  const getAudioContext = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioContextRef.current;
  };

  // Load original Bick and check authentication
  useEffect(() => {
    const initializeRebix = async () => {
      try {
        setLoading(true);
        setError(null);

        // Check authentication first
        const currentUser = await getCurrentUser();
        if (!currentUser) {
          setError('Please sign in to create a Rebix');
          return;
        }
        setUser(currentUser);

        // Load original Bick
        if (!slug) {
          setError('No Bick specified for Rebix');
          return;
        }

        const bick = await getClipBySlug(slug);
        if (!bick) {
          setError('Original Bick not found');
          return;
        }

        setOriginalBick(bick);
        setTitle(`Rebix of ${bick.title}`);
        setTags(bick.tags.join(', '));

        // Load original audio as first clip
        await loadOriginalAudio(bick);

      } catch (err) {
        console.error('Error initializing Rebix:', err);
        setError('Failed to load Rebix. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    initializeRebix();
  }, [slug]);

  // Load original audio file
  const loadOriginalAudio = async (bick: Clip) => {
    try {
      console.log('🎵 Loading original audio for Rebix:', bick.file_url);
      
      const response = await fetch(bick.file_url, {
        mode: 'cors',
        credentials: 'omit'
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch original audio: ${response.status}`);
      }
      
      const arrayBuffer = await response.arrayBuffer();
      const audioContext = getAudioContext();
      
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }
      
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
      
      const originalClip: AudioClip = {
        id: 'original',
        name: `Original: ${bick.title}`,
        file: null,
        audioBuffer,
        duration: audioBuffer.duration,
        startTime: 0,
        endTime: Math.min(audioBuffer.duration, 10),
        isOriginal: true
      };
      
      setAudioClips([originalClip]);
      updateTotalDuration([originalClip]);
      
      console.log('✅ Original audio loaded successfully');
      
    } catch (error) {
      console.error('❌ Failed to load original audio:', error);
      setError('Failed to load original audio. Please try again.');
    }
  };

  // Handle file upload
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsProcessing(true);
    setProcessingStep('Processing uploaded audio...');

    try {
      const audioContext = getAudioContext();
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      for (const file of Array.from(files)) {
        // Validate file
        if (!file.type.startsWith('audio/') && !file.type.startsWith('video/')) {
          console.warn('Skipping non-audio/video file:', file.name);
          continue;
        }

        if (file.size > 30 * 1024 * 1024) { // 30MB limit
          console.warn('Skipping large file:', file.name);
          continue;
        }

        try {
          const arrayBuffer = await file.arrayBuffer();
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
          
          const newClip: AudioClip = {
            id: crypto.randomUUID(),
            name: file.name,
            file,
            audioBuffer,
            duration: audioBuffer.duration,
            startTime: 0,
            endTime: Math.min(audioBuffer.duration, 10),
            isOriginal: false,
            blobUrl: URL.createObjectURL(file)
          };

          setAudioClips(prev => {
            const updated = [...prev, newClip];
            updateTotalDuration(updated);
            return updated;
          });

        } catch (clipError) {
          console.error('Failed to process clip:', file.name, clipError);
        }
      }

    } catch (error) {
      console.error('Error processing uploads:', error);
      setError('Failed to process uploaded files. Please try again.');
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
      // Clear the input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Update total duration
  const updateTotalDuration = (clips: AudioClip[]) => {
    const total = clips.reduce((sum, clip) => sum + (clip.endTime - clip.startTime), 0);
    setTotalDuration(total);
  };

  // Handle clip reordering
  const handleReorderClips = (startIndex: number, endIndex: number) => {
    const result = Array.from(audioClips);
    const [removed] = result.splice(startIndex, 1);
    result.splice(endIndex, 0, removed);
    setAudioClips(result);
  };

  // Handle clip removal
  const handleRemoveClip = (clipId: string) => {
    setAudioClips(prev => {
      const updated = prev.filter(clip => clip.id !== clipId);
      updateTotalDuration(updated);
      return updated;
    });
  };

  // Handle clip trim update
  const handleClipTrimUpdate = (clipId: string, startTime: number, endTime: number) => {
    setAudioClips(prev => {
      const updated = prev.map(clip => 
        clip.id === clipId 
          ? { ...clip, startTime, endTime }
          : clip
      );
      updateTotalDuration(updated);
      return updated;
    });
  };

  // Preview combined audio
  const handlePreview = async () => {
    if (isPlaying) {
      previewAudio?.pause();
      setIsPlaying(false);
      return;
    }

    try {
      setIsProcessing(true);
      setProcessingStep('Generating preview...');

      const audioContext = getAudioContext();
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      // Calculate total samples needed
      const sampleRate = audioContext.sampleRate;
      let totalSamples = 0;
      
      for (const clip of audioClips) {
        const clipDuration = clip.endTime - clip.startTime;
        totalSamples += Math.floor(clipDuration * sampleRate);
      }

      // Create output buffer
      const outputBuffer = audioContext.createBuffer(1, totalSamples, sampleRate);
      const outputData = outputBuffer.getChannelData(0);
      
      let currentOffset = 0;
      
      // Combine all clips
      for (const clip of audioClips) {
        if (!clip.audioBuffer) continue;
        
        const startSample = Math.floor(clip.startTime * sampleRate);
        const endSample = Math.floor(clip.endTime * sampleRate);
        const clipLength = endSample - startSample;
        
        const sourceData = clip.audioBuffer.getChannelData(0);
        
        for (let i = 0; i < clipLength && currentOffset + i < totalSamples; i++) {
          if (startSample + i < sourceData.length) {
            outputData[currentOffset + i] = sourceData[startSample + i];
          }
        }
        
        currentOffset += clipLength;
      }

      // Convert to WAV blob for preview
      const wavBlob = audioBufferToWav(outputBuffer);
      const audioUrl = URL.createObjectURL(wavBlob);
      
      const audio = new Audio(audioUrl);
      audio.onended = () => {
        setIsPlaying(false);
        URL.revokeObjectURL(audioUrl);
      };
      
      setPreviewAudio(audio);
      await audio.play();
      setIsPlaying(true);

    } catch (error) {
      console.error('Preview failed:', error);
      setError('Failed to generate preview. Please try again.');
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
    }
  };

  // Create final Rebix
  const handleCreateRebix = async () => {
    if (!originalBick || !user) return;

    if (!title.trim() || !tags.trim() || !rightsConfirmed) {
      setError('Please fill in all required fields and confirm rights');
      return;
    }

    if (totalDuration > 10) {
      setError('Total duration cannot exceed 10 seconds');
      return;
    }

    if (audioClips.length === 0) {
      setError('Please add at least one audio clip');
      return;
    }

    setIsProcessing(true);
    setProcessingStep('Creating your Rebix...');

    try {
      const tagsArray = tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
      
      const result = await createRebix({
        audioClips,
        title: title.trim(),
        tags: tagsArray,
        originalBickId: originalBick.id
      });

      if (result.success && result.clip) {
        console.log('🎉 Rebix created successfully');
        navigate(`/b/${result.clip.slug}`);
      } else {
        setError(result.error || 'Failed to create Rebix');
      }

    } catch (error) {
      console.error('Rebix creation failed:', error);
      setError('Failed to create Rebix. Please try again.');
    } finally {
      setIsProcessing(false);
      setProcessingStep('');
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

  // Loading state
  if (loading) {
    return (
      <>
        <Header />
        <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white flex items-center justify-center">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-bickqr-yellow border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-white/70">Loading Rebix studio...</p>
          </div>
        </div>
      </>
    );
  }

  // Error state
  if (error && !originalBick) {
    return (
      <>
        <Header />
        <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white">
          <div className="container mx-auto px-6 py-8">
            <Link 
              to="/explore" 
              className="inline-flex items-center gap-2 text-gray-400 hover:text-white transition-colors duration-200 mb-6 group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform duration-200" />
              Back to Explore
            </Link>
            
            <div className="max-w-md mx-auto text-center">
              <div className="bg-gray-900/80 backdrop-blur-sm rounded-2xl p-6 border border-gray-800">
                <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
                <h1 className="text-lg font-bold mb-2 text-red-400">Rebix Error</h1>
                <p className="text-gray-400 text-sm mb-4">{error}</p>
                <Link to="/explore" className="btn-primary text-sm">
                  Browse Bicks
                </Link>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Header />
      
      <div className="min-h-screen bg-gradient-to-br from-bickqr-dark via-gray-900 to-bickqr-dark text-white">
        <div className="container mx-auto px-6 py-8">
          <div className="max-w-7xl mx-auto">
            {/* Enhanced Header */}
            <div className="mb-8">
              <Link 
                to={`/b/${slug}`}
                className="inline-flex items-center gap-2 text-gray-400 hover:text-white transition-colors duration-200 mb-6 group"
              >
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform duration-200" />
                Back to Original Bick
              </Link>
              
              <div className="flex items-center gap-4 mb-6">
                <div className="flex items-center gap-3 px-6 py-3 bg-gradient-to-r from-purple-600/20 to-bickqr-red/20 backdrop-blur-sm rounded-2xl border border-purple-500/30">
                  <Shuffle className="w-6 h-6 text-purple-400" />
                  <h1 className="text-3xl md:text-4xl font-bold text-white">
                    Rebix Studio
                  </h1>
                  <Zap className="w-6 h-6 text-bickqr-yellow" />
                </div>
              </div>
              
              {originalBick && (
                <div className="flex flex-wrap items-center gap-4">
                  <div className="px-4 py-2 bg-gray-900/50 backdrop-blur-sm rounded-xl border border-gray-700/30">
                    <span className="text-gray-300">
                      Remixing: <span className="font-semibold text-white">{originalBick.title}</span>
                    </span>
                  </div>
                  
                  <div className="px-4 py-2 bg-gradient-to-r from-purple-600/10 to-bickqr-yellow/10 backdrop-blur-sm rounded-xl border border-purple-500/20">
                    <span className="text-purple-400 font-medium">
                      Duration: {totalDuration.toFixed(1)}s / 10s
                    </span>
                  </div>

                  <div className="px-4 py-2 bg-gradient-to-r from-green-600/10 to-blue-600/10 backdrop-blur-sm rounded-xl border border-green-500/20">
                    <span className="text-green-400 font-medium">
                      {audioClips.length} clip{audioClips.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Safari Notice */}
            {isSafari && (
              <div className="mb-6 p-4 bg-blue-900/50 border border-blue-500 rounded-xl text-blue-200">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg">🍎</span>
                  <span className="font-semibold">Safari User</span>
                </div>
                <p className="text-sm">
                  For best results with Rebix, please use <strong>MP3 audio files</strong>. 
                  Consider using Chrome or Firefox for full feature support.
                </p>
              </div>
            )}

            {/* Error Display */}
            {error && (
              <div className="mb-6 p-4 bg-red-900/50 border border-red-500 rounded-xl text-red-200">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span className="text-sm">{error}</span>
                </div>
              </div>
            )}

            {/* Processing Status */}
            {isProcessing && (
              <div className="mb-6 p-4 bg-blue-900/50 border border-blue-500 rounded-xl text-blue-200">
                <div className="flex items-center gap-3">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-400"></div>
                  <span>{processingStep || 'Processing...'}</span>
                </div>
              </div>
            )}

            {/* Main Content */}
            <div className="grid lg:grid-cols-4 gap-8">
              {/* Timeline and Clips - Takes up more space */}
              <div className="lg:col-span-3 space-y-6">
                {/* Upload Section */}
                <div className="bg-gray-900/80 backdrop-blur-sm rounded-2xl p-6 border border-gray-800">
                  <div className="flex items-center gap-3 mb-4">
                    <Upload className="w-5 h-5 text-purple-400" />
                    <h2 className="text-xl font-bold text-white">Add Audio Clips</h2>
                  </div>
                  
                  <div className="space-y-4">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={isSafari ? ".mp3,.mp4" : ".mp3,.wav,.ogg,.m4a,.mp4"}
                      multiple
                      onChange={handleFileUpload}
                      className="file-input-red w-full"
                      disabled={isProcessing}
                    />
                    
                    <p className="text-sm text-gray-400">
                      Upload audio files to add to your Rebix. 
                      {isSafari ? ' MP3/MP4 only for Safari.' : ' Multiple formats supported.'}
                    </p>

                    <div className="flex items-center gap-4 text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-purple-500 rounded"></div>
                        <span className="text-gray-400">New Clips</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-bickqr-red rounded"></div>
                        <span className="text-gray-400">Original Bick</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Enhanced Timeline */}
                <div className="bg-gray-900/80 backdrop-blur-sm rounded-2xl p-6 border border-gray-800">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <Volume2 className="w-5 h-5 text-purple-400" />
                      <h2 className="text-xl font-bold text-white">Visual Timeline Editor</h2>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-gray-400">
                        {audioClips.length} clip{audioClips.length !== 1 ? 's' : ''}
                      </span>
                      <button
                        onClick={handlePreview}
                        disabled={isProcessing || audioClips.length === 0}
                        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 disabled:from-gray-700 disabled:to-gray-800 disabled:cursor-not-allowed text-white rounded-xl transition-all duration-200 shadow-lg"
                      >
                        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        {isPlaying ? 'Stop Preview' : 'Preview Rebix'}
                      </button>
                    </div>
                  </div>

                  <RebixTimeline
                    clips={audioClips}
                    onReorder={handleReorderClips}
                    onRemove={handleRemoveClip}
                    onTrimUpdate={handleClipTrimUpdate}
                    disabled={isProcessing}
                    maxDuration={10}
                  />
                </div>
              </div>

              {/* Settings Panel - Compact sidebar */}
              <div className="space-y-6">
                {/* Rebix Details */}
                <div className="bg-gray-900/80 backdrop-blur-sm rounded-2xl p-6 border border-gray-800">
                  <h2 className="text-xl font-bold mb-4 text-white">Rebix Details</h2>
                  
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="rebixTitle" className="block text-sm font-medium text-white mb-2">
                        Title *
                      </label>
                      <input
                        id="rebixTitle"
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Give your Rebix a title..."
                        className="w-full px-3 py-2 bg-gray-800 text-white rounded-xl border border-gray-700 focus:border-purple-500 focus:outline-none"
                        required
                        disabled={isProcessing}
                        maxLength={100}
                      />
                    </div>

                    <div>
                      <label htmlFor="rebixTags" className="block text-sm font-medium text-white mb-2">
                        Tags *
                      </label>
                      <input
                        id="rebixTags"
                        type="text"
                        value={tags}
                        onChange={(e) => setTags(e.target.value)}
                        placeholder="remix, mashup, creative"
                        className="w-full px-3 py-2 bg-gray-800 text-white rounded-xl border border-gray-700 focus:border-purple-500 focus:outline-none"
                        required
                        disabled={isProcessing}
                      />
                      <p className="text-xs text-gray-400 mt-1">
                        Comma separated, max 10 tags
                      </p>
                    </div>

                    <div className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        id="rebix-rights-checkbox"
                        checked={rightsConfirmed}
                        onChange={(e) => setRightsConfirmed(e.target.checked)}
                        className="w-4 h-4 text-purple-600 bg-gray-800 border-gray-600 rounded focus:ring-purple-500 focus:ring-offset-gray-900 mt-0.5"
                        required
                        disabled={isProcessing}
                      />
                      <label htmlFor="rebix-rights-checkbox" className="text-sm text-gray-300">
                        I confirm I have rights to use all audio content in this Rebix
                      </label>
                    </div>
                  </div>
                </div>

                {/* Duration Info */}
                <div className="bg-gray-900/80 backdrop-blur-sm rounded-2xl p-6 border border-gray-800">
                  <h3 className="text-lg font-semibold mb-3 text-white">Duration Info</h3>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Current:</span>
                      <span className={totalDuration > 10 ? 'text-red-400 font-medium' : 'text-green-400 font-medium'}>
                        {totalDuration.toFixed(1)}s
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Maximum:</span>
                      <span className="text-gray-300 font-medium">10.0s</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Remaining:</span>
                      <span className="text-gray-300 font-medium">
                        {Math.max(0, 10 - totalDuration).toFixed(1)}s
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-gray-700 rounded-full h-2 mt-3">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          totalDuration > 10 
                            ? 'bg-gradient-to-r from-green-500 via-yellow-500 to-red-500' 
                            : 'bg-gradient-to-r from-green-500 to-green-400'
                        }`}
                        style={{ width: `${Math.min((totalDuration / 10) * 100, 100)}%` }}
                      />
                    </div>
                  </div>

                  {totalDuration > 10 && (
                    <div className="mt-3 p-2 bg-red-900/50 border border-red-500/30 rounded-lg">
                      <p className="text-red-300 text-xs">
                        Duration exceeds 10 seconds. Please trim your clips.
                      </p>
                    </div>
                  )}
                </div>

                {/* Create Button */}
                <button
                  onClick={handleCreateRebix}
                  disabled={
                    !title.trim() || 
                    !tags.trim() || 
                    !rightsConfirmed || 
                    totalDuration > 10 || 
                    audioClips.length === 0 || 
                    isProcessing
                  }
                  className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-bickqr-red hover:from-purple-700 hover:to-bickqr-red-hover shadow-lg hover:shadow-xl transition-all duration-200"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating Rebix...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      Create Rebix
                    </>
                  )}
                </button>

                {/* Quick Tips */}
                <div className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-4 border border-gray-700/50">
                  <h4 className="text-sm font-semibold text-white mb-2">💡 Quick Tips</h4>
                  <ul className="text-xs text-gray-400 space-y-1">
                    <li>• Drag clips to reorder them</li>
                    <li>• Drag clip edges to trim</li>
                    <li>• Use zoom to see more detail</li>
                    <li>• Preview individual clips</li>
                    <li>• Keep under 10 seconds total</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Rebix;