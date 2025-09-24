import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

import WaveSurfer from 'wavesurfer.js';
import RegionsPlugin from 'wavesurfer.js/plugins/regions';

interface InfoResponse {
  audio_url?: string;
  title: string;
  duration: number;
  uploader: string;
  thumbnail: string;
}

const App: React.FC = () => {

  // Inject handle styles directly to override library defaults
  useEffect(() => {
    const style = document.createElement('style');
    style.innerHTML = `
      /* FINAL handle styles */
      .ws-region {
        border: 2px dashed rgba(13, 110, 253, 0.7) !important;
      }
      .ws-handle {
        width: 14px !important;
        height: 100% !important;
        top: 0 !important;
        background-color: #0d6efd !important;
        cursor: col-resize;
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);
  const waveRef = useRef<WaveSurfer>(null!); // Assert non-null
  const regionRef = useRef<any>(null);
  const lastLoadWasPreviewRef = useRef(false);
  const fallbackTriedRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [url, setUrl] = useState('');
  const [info, setInfo] = useState<InfoResponse | null>(null);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(10);
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState('');
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(false); // Add loading state
  const [zoom, setZoom] = useState(50); // Start at 1 (default zoom)
  const [isLooping, setIsLooping] = useState(false);

  const fetchInfo = async () => {
    setStatus('Fetching info…');
    setIsLoading(true);
    try {
      const res = await fetch(`/info?url=${encodeURIComponent(url)}`);
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setInfo(data);
      setTitle(data.title || '');
      setStatus('Info loaded');
    } catch (err: any) {
      setStatus(`Error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // create/recreate wavesurfer when info or input url changes
  useEffect(() => {
    if (info) {
      // Recreate instance for the new source so backend can switch appropriately (TikTok/mp4 => MediaElement)
      if (waveRef.current) {
        try { waveRef.current.destroy(); } catch {}
        // @ts-expect-error reset ref for recreation
        waveRef.current = null;
      }
      const isTikTokSrc = /tiktok\.com/i.test(url) || /tiktok\.com/i.test(info.audio_url || '');
      const ua = navigator.userAgent || '';
      const isSafari = /safari/i.test(ua) && !/chrome|chromium|crios/i.test(ua);
      const isWebM = /\.webm(\?|$)/i.test(info.audio_url || '') || /mime=audio%2Fwebm/i.test(info.audio_url || '');
      const mediaLikelyMp4 = /\.(mp4|m4v)(\?|$)/i.test(info.audio_url || '') || /mime_type=video_mp4/i.test(info.audio_url || '');
      const forcePreview = isTikTokSrc || isSafari || isWebM;
      const useMediaElement = forcePreview || mediaLikelyMp4;

      waveRef.current = WaveSurfer.create({
        container: '#wave',
        waveColor: '#ddd', // Lighter for visibility
        progressColor: '#06f',
        cursorColor: '#000',
        height: 100, // Taller for easier interaction
        interact: true,
        backend: useMediaElement ? 'MediaElement' as const : 'WebAudio' as const,
        media: { crossOrigin: 'anonymous' as const },
      });

      const wsRegions = waveRef.current.registerPlugin(RegionsPlugin.create());

      wsRegions.on('region-updated', (region) => {
        const maxDuration = 10;
        if (region.end - region.start > maxDuration) {
          region.setOptions({ end: region.start + maxDuration });
        }
        setStart(region.start);
        setEnd(region.end);
      });
      
      wsRegions.on('region-created', (region: any) => {
        const allRegions = wsRegions.getRegions();
        if (allRegions.length > 1) {
          allRegions[0].remove();
        }
        setStart(region.start);
        setEnd(region.end);
      });

      waveRef.current.once('ready', () => {
        const dur = waveRef.current!.getDuration() || info.duration;
        const endPos = Math.min(10, dur);
        setEnd(endPos);
        const r = wsRegions.addRegion({
          start: 0,
          end: endPos,
          color: 'rgba(0,123,255,0.2)',
          drag: true,
          resize: true,
        });
        regionRef.current = r;
      });

      // Decide source: For TikTok or missing audio_url, use preview on original URL
      const shouldUsePreview = forcePreview || !info.audio_url;
      const srcBase = shouldUsePreview ? url : (info.audio_url || url);
      const loadUrl = shouldUsePreview
        ? `/preview?url=${encodeURIComponent(srcBase)}`
        : `/audio?url=${encodeURIComponent(srcBase)}`;
      lastLoadWasPreviewRef.current = shouldUsePreview;
      fallbackTriedRef.current = false;
      setStatus('Loading audio…');
      waveRef.current.load(loadUrl);
      waveRef.current.setOptions({ minPxPerSec: zoom });
    }

    if (waveRef.current) {
      const onPlay = () => setIsPlaying(true);
      const onPause = () => setIsPlaying(false);
      const onError = (e: any) => {
        const msg = e?.message || String(e || 'unknown');
        setStatus(`WaveSurfer error: ${msg}`);
        // Fallback: if preview failed and we have a direct audio_url, try /audio once
        if (info && lastLoadWasPreviewRef.current && !fallbackTriedRef.current && info.audio_url) {
          fallbackTriedRef.current = true;
          const fbUrl = `/audio?url=${encodeURIComponent(info.audio_url)}`;
          try {
            setStatus('Preview failed, retrying direct audio…');
            waveRef.current.load(fbUrl);
          } catch {}
        }
      };
      const onDecode = () => setStatus('Decoded');
      waveRef.current.on('play', onPlay);
      waveRef.current.on('pause', onPause);
      waveRef.current.on('error', onError);
      waveRef.current.on('decode', onDecode); // basic signal

      waveRef.current.on('finish', () => {
        if (isLooping && regionRef.current) {
          waveRef.current.seekTo(regionRef.current.start / waveRef.current.getDuration());
          waveRef.current.play();
        } else {
          setIsPlaying(false);
          setIsLooping(false);
        }
      });

      waveRef.current?.on('timeupdate', () => {
        if (waveRef.current && isLooping && regionRef.current) {
          const current = waveRef.current.getCurrentTime();
          if (current >= regionRef.current.end) {
            waveRef.current.seekTo(regionRef.current.start / waveRef.current.getDuration());
          }
        }
      });

      return () => {
        if (waveRef.current) {
          waveRef.current.un('play', onPlay);
          waveRef.current.un('pause', onPause);
          waveRef.current.un('error', onError);
          waveRef.current.un('decode', onDecode);
        }
      };
    }
  }, [info, url]);

  // Fix zoom with useEffect
  useEffect(() => {
    if (waveRef.current) {
      waveRef.current.setOptions({ minPxPerSec: zoom });
    }
  }, [zoom]);

  const handlePlayPause = () => {
    if (waveRef.current && regionRef.current) {
      setIsLooping(!isPlaying); // Toggle looping with play
      if (isPlaying) {
        waveRef.current.pause();
        setIsPlaying(false);
      } else {
        waveRef.current.seekTo(regionRef.current.start / waveRef.current.getDuration());
        waveRef.current.play();
        setIsPlaying(true);
      }
    }
  };

  const download = async () => {
    if (!info) return;
    setStatus('Downloading and uploading…');
    setIsLoading(true);
    try {
      const res = await fetch('/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, start: Number(start), duration: end - start, title, tags: tags.split(',').map(t=>t.trim()).filter(Boolean) })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setStatus('✅ Uploaded!');
    } catch (err: any) {
      setStatus(`Error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="container">
      <h1>Bickqr Link Uploader</h1>
      <input
        type="text"
        placeholder="Paste YouTube or TikTok URL"
        value={url}
        onChange={e => setUrl(e.target.value)}
      />
      <button onClick={fetchInfo} disabled={isLoading}>{isLoading ? 'Loading...' : 'Get Info'}</button>
      {info && (
        <div className="info">
          <img src={info.thumbnail} alt="thumb" style={{ maxWidth: 320, margin: 'auto', display: 'block', borderRadius: '8px' }} />
          
          <div id="wave" style={{ border: '1px solid #333', borderRadius: '4px', marginTop: '1rem', marginBottom: '1rem', cursor: 'pointer' }}></div>
          <p style={{textAlign: 'center', fontSize: '0.8rem', color: '#888'}}>Click waveform to play/pause, or drag to create a new selection.</p>
          
          <p style={{textAlign: 'center'}}>Total Duration: {info.duration}s</p>
          <p style={{textAlign: 'center', fontWeight: 'bold'}}>Selected: {start.toFixed(2)}s - {end.toFixed(2)}s ({(end - start).toFixed(2)}s)</p>

          <label htmlFor="title-input" style={{display: 'block', marginTop: '1rem'}}>Title</label>
          <input 
            id="title-input"
            type="text" 
            value={title} 
            onChange={e => setTitle(e.target.value)} 
            style={{ width: '100%', marginBottom: '1rem', padding: '8px', boxSizing: 'border-box' }}
          />

          <label htmlFor="tags-input" style={{display: 'block', marginTop: '1rem'}}>Tags (comma-separated)</label>
          <input 
            id="tags-input"
            type="text" 
            value={tags} 
            onChange={e => setTags(e.target.value)} 
            style={{ width: '100%', marginBottom: '1rem', padding: '8px', boxSizing: 'border-box' }}
          />
          
          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={() => waveRef.current?.isPlaying() ? waveRef.current?.pause() : waveRef.current?.play()}>
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button onClick={() => setIsLooping(!isLooping)} style={{flex: 1, padding: '10px'}}>
              {isLooping ? 'Stop Looping' : 'Loop Region'}
            </button>
            <button onClick={download} disabled={isLoading || (end - start > 10) || (end - start <= 0)} style={{flex: 2, padding: '10px'}}>
              {`Trim & Upload (${(end - start).toFixed(1)}s)`}
            </button>
          </div>
          {(end - start > 10) && <p style={{color: 'red', textAlign: 'center'}}>Clip cannot be longer than 10 seconds.</p>}
          {(end - start <= 0) && <p style={{color: 'red', textAlign: 'center'}}>Please select a region to trim.</p>}
          <p>Drag the blue region to select up to 10s. Use zoom for precision.</p>
          <button onClick={() => setZoom(z => Math.max(10, z - 20))}>Zoom Out</button>
          <button onClick={() => setZoom(z => z + 20)}>Zoom In</button>
          <p>Start: {start.toFixed(2)}s | End: {end.toFixed(2)}s | Duration: {(end - start).toFixed(2)}s</p>
          {(end - start) > 10 && <p style={{color: 'red'}}>Duration exceeds 10s - adjusting...</p>}
        </div>
      )}
      <p>{status}</p>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
