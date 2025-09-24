
import { fileURLToPath } from 'url';
import path from 'path';
import { config as dotenvConfig } from 'dotenv';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenvConfig({ path: path.resolve(__dirname, '../../.env') });
import express from 'express';
import cors from 'cors';
import { spawn } from 'child_process';

import os from 'os';
import fs from 'fs/promises';
import { createClient } from '@supabase/supabase-js';
import ytdl from 'youtube-dl-exec';
import ffmpegPath from 'ffmpeg-static';
import { Readable, pipeline } from 'stream';

const PORT = 4000;

// Environment variables – expect same ones you use in main app
const {
  VITE_SUPABASE_URL: SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: SUPABASE_ANON_KEY,
} = process.env as Record<string, string>;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn('⚠️  Missing Supabase env vars; uploads will fail');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const app = express();
app.use(cors());
app.use(express.json());

// proxy audio to avoid CORS
app.get('/audio', async (req, res) => {
  const target = req.query.url as string | undefined;
  if (!target) return res.status(400).send('url query param required');
  try {
    const headers: Record<string, string> = {};
    const range = req.headers.range as string | undefined;
    if (range) headers['range'] = range;
    // Forward UA and set referer/origin to the target host (some CDNs require this)
    const ua = (req.headers['user-agent'] as string) || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
    headers['user-agent'] = ua;
    headers['accept'] = '*/*';
    if (req.headers['accept-language']) headers['accept-language'] = String(req.headers['accept-language']);
    try {
      const u = new URL(target);
      const origin = `${u.protocol}//${u.host}`;
      headers['referer'] = origin + '/';
      headers['origin'] = origin;
    } catch {}
    console.log('[audio] proxy ->', target, headers);
    const fetchRes = await fetch(target, { headers });
    res.status(fetchRes.status);
    // copy headers except problematic ones
    fetchRes.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'set-cookie') return;
      res.setHeader(key, value);
    });
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (fetchRes.body) {
      const nodeStream = Readable.fromWeb(fetchRes.body as any);
      pipeline(nodeStream, res, (err) => {
        if (err) {
          console.error('audio proxy pipeline error', err);
          if (!res.headersSent) res.status(500);
          res.end();
        }
      });
    } else {
      res.end();
    }
  } catch (err: any) {
    console.error('audio proxy error', err);
    res.status(500).send('audio proxy error');
  }
});

// Transcode remote media to MP3 preview (robust for TikTok)
app.get('/preview', async (req, res) => {
  const target = req.query.url as string | undefined;
  if (!target) return res.status(400).send('url query param required');
  if (!ffmpegPath) return res.status(500).send('FFmpeg binary not found');
  try {
    console.log('[preview] target ->', target);
    const isTikTok = /tiktok\.com/i.test(target);
    const ua = (req.headers['user-agent'] as string) || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
    const addHeader = isTikTok
      ? [
          'Referer: https://www.tiktok.com/',
          'Origin: https://www.tiktok.com',
          `User-Agent: ${ua}`,
        ]
      : [`User-Agent: ${ua}`];

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');

    // Resolve a direct media URL with yt-dlp and have ffmpeg pull it
    let streamUrl = '';
    try {
      streamUrl = (await ytdl(target, { getUrl: true, format: 'bestaudio/best', noCheckCertificates: true, addHeader })) as unknown as string;
    } catch (e) {
      console.warn('[preview] getUrl bestaudio failed, trying mp4 with audio');
      try {
        const info: any = await ytdl(target, { dumpSingleJson: true, noCheckCertificates: true, addHeader });
        if (info && Array.isArray(info.formats)) {
          const isTikTok2 = /tiktok\.com/i.test(target);
          const formats = info.formats as any[];
          const audioOnly = formats.filter(f => (f.vcodec === 'none' || !f.vcodec) && f.acodec && f.acodec !== 'none' && f.url);
          audioOnly.sort((a, b) => ((b.abr ?? b.tbr ?? 0) - (a.abr ?? a.tbr ?? 0)));
          if (audioOnly[0]?.url) {
            streamUrl = audioOnly[0].url;
          } else {
            const mp4WithAudio = formats.filter(f => String(f.ext).toLowerCase() === 'mp4' && f.acodec && f.acodec !== 'none' && f.url)
              .sort((a, b) => ((b.tbr ?? 0) - (a.tbr ?? 0)));
            if (isTikTok2 && mp4WithAudio[0]?.url) {
              streamUrl = mp4WithAudio[0].url;
            } else if (formats[0]?.url) {
              streamUrl = formats[0].url;
            }
          }
        }
      } catch (e2) {
        console.error('[preview] failed to resolve URL via yt-dlp', e2);
      }
    }

    if (!streamUrl) {
      return res.status(502).send('Could not resolve stream URL');
    }
    console.log('[preview] ffmpeg pulling ->', streamUrl.slice(0, 128), '...');

    const ffArgs = [
      '-hide_banner', '-loglevel', 'error',
      // Reconnect options for flaky CDNs
      '-reconnect', '1',
      '-reconnect_streamed', '1',
      '-reconnect_delay_max', '2',
      // Forward headers
      '-headers', addHeader.join('\r\n'),
      '-i', streamUrl,
      '-vn',
      '-acodec', 'libmp3lame',
      '-b:a', '192k',
      '-f', 'mp3',
      'pipe:1',
    ];
    const ff = spawn(ffmpegPath as string, ffArgs);

    ff.on('error', (e) => {
      console.error('ffmpeg spawn error', e);
      if (!res.headersSent) res.status(500).end('ffmpeg failed');
    });
    ff.stderr.on('data', (d) => {
      console.warn('[ffmpeg]', d.toString());
    });
    ff.on('close', (code) => {
      if (code !== 0) {
        console.error('ffmpeg exited with code', code);
        if (!res.headersSent) res.status(500);
      }
      res.end();
    });

    ff.stdout.pipe(res);
  } catch (err) {
    console.error('preview error', err);
    res.status(500).send('preview error');
  }
});

// Helper to run yt-dlp and get JSON metadata
app.get('/info', async (req, res) => {
  const url = req.query.url as string | undefined;
  if (!url) return res.status(400).json({ error: 'url parameter required' });
  try {
    const isTikTok = /tiktok\.com/i.test(url);
    const ua = (req.headers['user-agent'] as string) || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
    const addHeader = isTikTok
      ? [
          'Referer: https://www.tiktok.com/',
          'Origin: https://www.tiktok.com',
          `User-Agent: ${ua}`,
        ]
      : [`User-Agent: ${ua}`];
    const info: any = await ytdl(url, {
      dumpSingleJson: true,
      skipDownload: true,
      noCheckCertificates: true,
      addHeader,
    });
    let audioUrl = '';
    try {
      audioUrl = (await ytdl(url, { getUrl: true, format: 'bestaudio/best', noCheckCertificates: true, addHeader })) as unknown as string;
    } catch (err) {
      console.error('Failed to get audio URL for:', url, err);
    }
    // Fallback: try to pick a usable audio URL from formats
    if ((!audioUrl || !audioUrl.trim()) && info && Array.isArray(info.formats)) {
      try {
        const formats = info.formats as any[];
        // Prefer true audio-only first
        const audioOnly = formats.filter(f => (f.vcodec === 'none' || !f.vcodec) && f.acodec && f.acodec !== 'none' && f.url);
        audioOnly.sort((a, b) => ((b.abr ?? b.tbr ?? 0) - (a.abr ?? a.tbr ?? 0)));
        if (audioOnly[0]?.url) {
          audioUrl = audioOnly[0].url as string;
        } else {
          // For TikTok, prefer mp4 with audio (most reliable for playback)
          const mp4WithAudio = formats
            .filter(f => String(f.ext).toLowerCase() === 'mp4' && f.acodec && f.acodec !== 'none' && f.url)
            .sort((a, b) => ((b.tbr ?? 0) - (a.tbr ?? 0)));
          if (isTikTok && mp4WithAudio[0]?.url) {
            audioUrl = mp4WithAudio[0].url as string;
          } else {
            const prefExt = ['m4a', 'mp3', 'webm', 'ogg', 'mp4'];
            const candidates = formats.filter(f => f.url);
            const preferred = candidates.find(f => prefExt.includes(String(f.ext || '').toLowerCase()));
            audioUrl = (preferred?.url || candidates[0]?.url || '') as string;
          }
        }
      } catch (e) {
        console.warn('Could not derive audio URL from formats');
      }
    }
    res.json({ title: info.title, duration: info.duration, uploader: info.uploader, thumbnail: info.thumbnail, audio_url: (audioUrl || '').trim() });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch info', details: (err as Error).message });
  }
});

interface DownloadBody {
  url: string;
  start: number; // seconds
  duration: number; // seconds (max 10)
  title?: string;
  tags?: string[];
}

app.post('/download', async (req, res) => {
  const { url, start, duration, title, tags } = req.body as DownloadBody;
  if (!url || start == null || duration == null) return res.status(400).json({ error: 'url, start, duration required' });
  if (duration > 10) return res.status(400).json({ error: 'duration > 10s not allowed' }); // Updated to 10s to match main app constraints
  let tmpDir: string | undefined;
  try {
    // 1. Download best audio to a temp file via yt-dlp
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bqz-'));
    const audioPath = path.join(tmpDir, 'audio.mp3');
    const isTikTok = /tiktok\.com/i.test(url);
    const addHeader = isTikTok
      ? [
          'Referer: https://www.tiktok.com/',
          'Origin: https://www.tiktok.com',
          'User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
        ]
      : undefined;
    await ytdl(url, {
      extractAudio: true,
      audioFormat: 'mp3',
      format: 'bestaudio/best',
      noCheckCertificates: true,
      output: audioPath,
      quiet: true,
      addHeader,
    });

    // 2. Trim via ffmpeg into mp3
    const trimmedPath = path.join(tmpDir, 'trim.mp3');
    await new Promise<void>((resolve, reject) => {
      const ff = spawn(ffmpegPath as string, [
        '-i', audioPath,
        '-ss', `${start}`,
        '-t', `${duration}`,
        '-acodec', 'libmp3lame',
        '-y', trimmedPath,
      ]);
      ff.stderr.on('data', () => {});
      ff.on('close', code => (code === 0 ? resolve() : reject(new Error('ffmpeg failed'))));
    });

    // Add watermark (concatenate a short tone or snippet)
    const watermarkedPath = path.join(tmpDir, 'watermarked.mp3');
    const watermarkFile = path.join(__dirname, 'watermark.mp3');
    
    // Check if watermark file exists, if not skip watermarking
    try {
      await fs.access(watermarkFile);
      await new Promise<void>((resolve, reject) => {
        const ff = spawn(ffmpegPath as string, [
          '-i', trimmedPath,
          '-i', watermarkFile,
          '-filter_complex', 'concat=n=2:v=0:a=1',
          '-y', watermarkedPath,
        ]);
        ff.on('close', code => (code === 0 ? resolve() : reject(new Error('Watermark ffmpeg failed'))));
      });
    } catch (err) {
      console.log('⚠️  Watermark file not found, skipping watermarking');
      // Copy trimmed file to watermarked path
      await fs.copyFile(trimmedPath, watermarkedPath);
    }

    // Generate unique slug based on title
    let baseSlug = (title || 'untitled').toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim() || 'untitled';
    let slug = baseSlug;
    let attempts = 0;
    while (attempts < 10) {
      const { data: existing } = await supabase.from('clips').select('id').eq('slug', slug).single();
      if (!existing) break;
      attempts++;
      slug = `${baseSlug}-${attempts}`;
    }
    if (attempts >= 10) throw new Error('Could not generate unique slug');

    // 3. Upload to Supabase storage
    const fileBuf = await fs.readFile(watermarkedPath);
    const fileName = `${slug}.mp3`; // Use new slug for filename
    const { data, error } = await supabase.storage.from('clips').upload(fileName, fileBuf, {
      contentType: 'audio/mpeg',
      upsert: false,
    });
    if (error) throw error;

    // 4. Insert database row
    const insertRes = await supabase.from('clips').insert({
      title: title || fileName,
      slug, // Use the unique slug
      file_url_mp3: data?.path ? `${SUPABASE_URL}/storage/v1/object/public/clips/${data.path}` : null, // Updated bucket path if needed
      duration_s: duration,
      tags: tags && tags.length ? tags : ['from-link'],
    }).select('*').single();

    res.json({ message: 'uploaded', clip: insertRes.data });
  } catch (err: any) {
    console.error('Download error:', err);
    res.status(500).json({ error: err.message || 'Failed to process video' });
  } finally {
    if (typeof tmpDir === 'string' && tmpDir) {
      try {
        await fs.rm(tmpDir, { recursive: true, force: true });
      } catch (e) {
        console.warn('Failed to cleanup temp dir', e);
      }
    }
  }
});

app.listen(PORT, () => console.log(`▶️  API listening on http://localhost:${PORT}`));
