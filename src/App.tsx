import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  Settings,
  X,
  Plus,
  Trash2,
  Upload,
  QrCode,
  RotateCcw,
  Copy,
  Check,
  Sparkles,
  Heart,
  Download,
  Link2,
} from 'lucide-react';
import { DEFAULT_BIRTHDAY_CONFIG, type BirthdaySettings } from './birthdayConfig';
import { decodeShareDataFromUrl, encodeShareData, generateBirthdayConfigTs } from './shareCodec';
import { HeartQRCode } from './components/HeartQRCode';

const LOCAL_STORAGE_KEY = 'birthday_gift_saved_settings_v1';

const THEME_COLORS: Record<'pink' | 'blue' | 'purple', { c1: string; c2: string; seq: string }> = {
  pink: { c1: '#ff69b4', c2: '#ff1493', seq: '#ff69b4' },
  blue: { c1: '#38bdf8', c2: '#2563eb', seq: '#60a5fa' },
  purple: { c1: '#c084fc', c2: '#9333ea', seq: '#d8b4fe' },
};

interface Particle {
  x: number;
  y: number;
  tx: number;
  ty: number;
  size: number;
  alpha: number;
}

interface FloatingHeart {
  id: number;
  left: number;
  size: number;
  duration: number;
  emoji: string;
}

function loadInitialSettings(): { settings: BirthdaySettings; isSharedLink: boolean } {
  const fromUrl = decodeShareDataFromUrl();
  if (fromUrl) {
    return { settings: fromUrl, isSharedLink: true };
  }
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BirthdaySettings>;
      if (parsed && parsed.sequenceText) {
        return {
          settings: { ...DEFAULT_BIRTHDAY_CONFIG, ...parsed },
          isSharedLink: false,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { settings: DEFAULT_BIRTHDAY_CONFIG, isSharedLink: false };
}

export const App: React.FC = () => {
  const [{ settings: initialSettings, isSharedLink }] = useState(() => loadInitialSettings());

  const [settings, setSettings] = useState<BirthdaySettings>(initialSettings);
  const [draft, setDraft] = useState<BirthdaySettings>(initialSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showHint, setShowHint] = useState(!isSharedLink);
  const [runId, setRunId] = useState(1);

  const [bookVisible, setBookVisible] = useState(false);
  const [flippedCount, setFlippedCount] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [floatingHearts, setFloatingHearts] = useState<FloatingHeart[]>([]);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [useCleanGithubLink, setUseCleanGithubLink] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const matrixCanvasRef = useRef<HTMLCanvasElement>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const synthCtxRef = useRef<AudioContext | null>(null);
  const synthTimerRef = useRef<number | null>(null);

  const activeColor1 =
    settings.theme === 'custom' ? settings.matrixColor1 : THEME_COLORS[settings.theme].c1;
  const activeColor2 =
    settings.theme === 'custom' ? settings.matrixColor2 : THEME_COLORS[settings.theme].c2;
  const activeSeqColor =
    settings.theme === 'custom' ? settings.sequenceColor : THEME_COLORS[settings.theme].seq;

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const spawnHearts = useCallback(
    (count = 14) => {
      if (!settings.enableHeart) return;
      const emojis = ['❤️', '💖', '💕', '💗', '✨', '🎂'];
      const batch: FloatingHeart[] = Array.from({ length: count }, (_, idx) => ({
        id: Date.now() + Math.random() + idx,
        left: 8 + Math.random() * 84,
        size: 16 + Math.random() * 18,
        duration: 2.8 + Math.random() * 2.2,
        emoji: emojis[Math.floor(Math.random() * emojis.length)],
      }));
      setFloatingHearts((prev) => [...prev.slice(-30), ...batch]);
      window.setTimeout(() => {
        setFloatingHearts((prev) => prev.filter((h) => !batch.some((b) => b.id === h.id)));
      }, 5200);
    },
    [settings.enableHeart]
  );

  const stopMusic = useCallback(() => {
    if (audioRef.current) audioRef.current.pause();
    if (synthTimerRef.current) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (synthCtxRef.current) {
      synthCtxRef.current.close().catch(() => {});
      synthCtxRef.current = null;
    }
    setMusicPlaying(false);
  }, []);

  const startMusic = useCallback(
    (preset = settings.musicPreset, customUrl = settings.customAudioUrl) => {
      stopMusic();
      if (preset === 'custom' && customUrl) {
        const audio = new Audio(customUrl);
        audio.loop = true;
        audioRef.current = audio;
        audio
          .play()
          .then(() => setMusicPlaying(true))
          .catch(() => setMusicPlaying(false));
        return;
      }

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        synthCtxRef.current = ctx;

        const melodies: Record<string, number[]> = {
          'happy-birthday': [
            261.63, 261.63, 293.66, 261.63, 349.23, 329.63, 0,
            261.63, 261.63, 293.66, 261.63, 392.0, 349.23, 0,
            261.63, 261.63, 523.25, 440.0, 349.23, 329.63, 293.66, 0,
            466.16, 466.16, 440.0, 349.23, 392.0, 349.23, 0,
          ],
          'piano-dream': [
            523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 440.0,
            523.25, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25, 0,
          ],
          'music-box': [
            659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 659.25, 523.25,
            587.33, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 0,
          ],
        };

        const seq = melodies[preset] || melodies['happy-birthday'];
        let idx = 0;

        const playStep = () => {
          if (!synthCtxRef.current) return;
          const freq = seq[idx % seq.length];
          idx += 1;
          if (!freq) return;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = preset === 'music-box' ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, ctx.currentTime);
          gain.gain.setValueAtTime(0.001, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.085, ctx.currentTime + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + 0.52);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.55);
        };

        playStep();
        synthTimerRef.current = window.setInterval(playStep, 460);
        setMusicPlaying(true);
      } catch {
        setMusicPlaying(false);
      }
    },
    [settings.musicPreset, settings.customAudioUrl, stopMusic]
  );

  useEffect(() => () => stopMusic(), [stopMusic]);

  // 1. Matrix Rain Canvas
  useEffect(() => {
    const canvas = matrixCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const fontSize = 16;
    let drops: number[] = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const cols = Math.ceil(canvas.width / fontSize);
      const rows = Math.ceil(canvas.height / fontSize);
      drops = Array.from({ length: cols }, () => Math.random() * rows);
    };
    resize();
    window.addEventListener('resize', resize);

    const chars = (settings.matrixText || 'HAPPYBIRTHDAY').replace(/\s+/g, '') || 'HAPPYBIRTHDAY';
    let tick = 0;

    const draw = () => {
      tick += 1;
      if (tick % 2 === 0) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", monospace`;
        for (let i = 0; i < drops.length; i++) {
          const ch = chars[(i + Math.floor(Math.max(0, drops[i]))) % chars.length];
          const x = i * fontSize;
          const y = drops[i] * fontSize;
          ctx.fillStyle = i % 2 === 0 ? activeColor1 : activeColor2;
          ctx.fillText(ch, x, y);

          if (y > canvas.height && Math.random() > 0.95) {
            drops[i] = 0;
          }
          drops[i] += 1;
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [settings.matrixText, activeColor1, activeColor2]);

  // 2. Dot-Matrix Particle Morphing Countdown & Sequence Text
  useEffect(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setBookVisible(false);
    setFlippedCount(0);

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const shapeCanvas = document.createElement('canvas');
    const shapeCtx = shapeCanvas.getContext('2d');

    const sampleTextPoints = (text: string): { x: number; y: number }[] => {
      if (!shapeCtx) return [];
      shapeCanvas.width = width;
      shapeCanvas.height = height;
      shapeCtx.clearRect(0, 0, width, height);

      const isSingleChar = text.length <= 2;
      const baseFontSize = isSingleChar
        ? Math.min(width * 0.42, height * 0.45, 300)
        : Math.min((width * 0.84) / Math.max(text.length * 0.62, 1), height * 0.24, 155);

      shapeCtx.fillStyle = '#ffffff';
      shapeCtx.font = `900 ${Math.round(baseFontSize)}px "Plus Jakarta Sans", Arial, sans-serif`;
      shapeCtx.textAlign = 'center';
      shapeCtx.textBaseline = 'middle';
      shapeCtx.fillText(text, width / 2, height / 2);

      const gap = width < 640 ? 6 : 8;
      const imgData = shapeCtx.getImageData(0, 0, width, height).data;
      const pts: { x: number; y: number }[] = [];
      for (let y = 0; y < height; y += gap) {
        for (let x = 0; x < width; x += gap) {
          if (imgData[(y * width + x) * 4 + 3] > 140) {
            pts.push({ x, y });
          }
        }
      }
      return pts;
    };

    const particles: Particle[] = [];
    const setTargetText = (word: string) => {
      const pts = sampleTextPoints(word);
      while (particles.length < pts.length) {
        particles.push({
          x: width / 2 + (Math.random() - 0.5) * width * 0.6,
          y: height / 2 + (Math.random() - 0.5) * height * 0.6,
          tx: width / 2,
          ty: height / 2,
          size: width < 640 ? 2.4 : 3.2,
          alpha: 0.95,
        });
      }
      for (let i = 0; i < particles.length; i++) {
        if (i < pts.length) {
          particles[i].tx = pts[i].x;
          particles[i].ty = pts[i].y;
          particles[i].alpha = 1;
        } else {
          particles[i].tx = Math.random() * width;
          particles[i].ty = Math.random() * height;
          particles[i].alpha = 0.08;
        }
      }
    };

    const countdownWords = Array.from({ length: settings.countdownSeconds }, (_, i) =>
      String(settings.countdownSeconds - i)
    );
    const seqWords = settings.sequenceText
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    const timeline = [...countdownWords, ...(seqWords.length ? seqWords : ['HAPPY', 'BIRTHDAY', '❤'])];

    let stepIndex = 0;
    let finished = false;
    setTargetText(timeline[0]);

    const timers: number[] = [];
    let elapsed = 0;
    for (let i = 1; i < timeline.length; i++) {
      elapsed += i <= countdownWords.length ? 950 : 1450;
      const word = timeline[i];
      timers.push(
        window.setTimeout(() => {
          stepIndex = i;
          setTargetText(word);
          if (word.includes('❤') || word.includes('♥')) {
            spawnHearts(18);
          }
        }, elapsed)
      );
    }

    timers.push(
      window.setTimeout(() => {
        finished = true;
        for (const p of particles) {
          p.tx = Math.random() * width;
          p.ty = Math.random() * height;
          p.alpha = 0;
        }
        if (settings.enableBook) {
          setBookVisible(true);
          spawnHearts(16);
        }
      }, elapsed + 1700)
    );

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.x += (p.tx - p.x) * 0.12;
        p.y += (p.ty - p.y) * 0.12;
        if (finished && p.alpha <= 0.02) continue;

        ctx.save();
        ctx.globalAlpha = finished ? Math.max(0, p.alpha) : p.alpha;
        ctx.fillStyle = activeSeqColor;
        ctx.shadowColor = activeSeqColor;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (!finished || stepIndex < timeline.length) {
        rafId = requestAnimationFrame(render);
      }
    };
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('resize', onResize);
    };
  }, [
    runId,
    settings.countdownSeconds,
    settings.sequenceText,
    settings.enableBook,
    activeSeqColor,
    spawnHearts,
  ]);

  // 3. Typewriter caption for opened book spread
  const currentCaption =
    flippedCount > 0 && flippedCount <= settings.pages.length
      ? settings.pages[flippedCount - 1]?.caption || ''
      : '';

  useEffect(() => {
    if (!bookVisible || !currentCaption) {
      setTypedText('');
      return;
    }
    let idx = 0;
    setTypedText('');
    const id = window.setInterval(() => {
      idx += 1;
      setTypedText(currentCaption.slice(0, idx));
      if (idx >= currentCaption.length) window.clearInterval(id);
    }, 34);
    return () => window.clearInterval(id);
  }, [bookVisible, currentCaption]);

  const handleFlipForward = () => {
    if (flippedCount < settings.pages.length) {
      const next = flippedCount + 1;
      setFlippedCount(next);
      spawnHearts(next === settings.pages.length ? 22 : 8);
    }
  };

  const handleFlipBackward = () => {
    if (flippedCount > 0) setFlippedCount((c) => c - 1);
  };

  const handleApplySettings = () => {
    setSettings(draft);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore quota error if large local images
    }
    setSettingsOpen(false);
    setShowHint(false);
    setRunId((r) => r + 1);
    if (musicPlaying) {
      startMusic(draft.musicPreset, draft.customAudioUrl);
    }
    notify('🎉 Đã áp dụng & lưu lời chúc!');
  };

  const handleDownloadGithubConfig = () => {
    const content = generateBirthdayConfigTs(draft);
    const blob = new Blob([content], { type: 'text/typescript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'birthdayConfig.ts';
    a.click();
    URL.revokeObjectURL(url);
    notify('💾 Đã tải birthdayConfig.ts — chép đè vào src/ rồi push lên GitHub!');
  };

  const handleOpenShareModal = () => {
    setSettings(draft);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
    setSettingsOpen(false);
    setQrModalOpen(true);
  };

  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://username.github.io/happy-birthday/';

  const shareableUrl = (() => {
    if (useCleanGithubLink) return baseUrl;
    const encoded = encodeShareData(settings);
    return `${baseUrl}?d=${encoded}`;
  })();

  const hasLocalUploadedPhotos = settings.pages.some((p) => p.image.startsWith('data:'));

  const handlePageImageUpload = (pageId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({
          ...prev,
          pages: prev.pages.map((p) =>
            p.id === pageId ? { ...p, image: reader.result as string } : p
          ),
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setDraft((prev) => ({ ...prev, musicPreset: 'custom', customAudioUrl: url }));
    notify(`🎵 Đã chọn file: ${file.name}`);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black select-none">
      {/* Matrix Rain Canvas */}
      <canvas
        ref={matrixCanvasRef}
        className="fixed inset-0 w-full h-full pointer-events-none z-[1]"
      />

      {/* Particle Morphing Countdown & Sequence Text Canvas */}
      <canvas
        ref={particleCanvasRef}
        className="fixed inset-0 w-full h-full pointer-events-none z-[5]"
      />

      {/* Floating Hearts */}
      <div className="fixed inset-0 pointer-events-none z-[25] overflow-hidden">
        {floatingHearts.map((h) => (
          <span
            key={h.id}
            style={{
              position: 'fixed',
              left: `${h.left}%`,
              bottom: '8%',
              fontSize: `${h.size}px`,
              animation: `hbFloatHeart ${h.duration}s ease-out forwards`,
            }}
          >
            {h.emoji}
          </span>
        ))}
      </div>

      {/* Top Controls */}
      <div className="fixed top-4 left-4 right-4 z-[40] flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => setRunId((r) => r + 1)}
            title="Phát lại hiệu ứng"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold backdrop-blur-md border border-white/15 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Phát lại</span>
          </button>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => (musicPlaying ? stopMusic() : startMusic())}
            title="Phát / Dừng nhạc"
            className="w-10 h-10 rounded-full flex items-center justify-center text-white shadow-lg transition-transform hover:scale-105 cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, #ff5f8f, #f92f72)',
              boxShadow: '0 4px 18px rgba(255, 79, 134, 0.5)',
            }}
          >
            {musicPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            title="Lấy Link & Mã QR Trái Tim"
            className="w-10 h-10 rounded-full flex items-center justify-center bg-white/15 hover:bg-white/25 text-pink-200 border border-pink-300/30 backdrop-blur-md transition-transform hover:scale-105 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setDraft(settings);
                setSettingsOpen(true);
                setShowHint(false);
              }}
              title="Cài Đặt Lời Chúc & Sách"
              className="w-10 h-10 rounded-full flex items-center justify-center bg-white text-[#241321] shadow-lg transition-transform hover:scale-110 cursor-pointer"
            >
              <Settings className="w-5 h-5 text-[#FF4F86]" />
            </button>

            {showHint && (
              <div
                onClick={() => {
                  setDraft(settings);
                  setSettingsOpen(true);
                  setShowHint(false);
                }}
                className="absolute right-0 top-12 w-max px-3.5 py-2 rounded-xl text-xs font-bold text-white shadow-xl cursor-pointer animate-bounce"
                style={{ background: 'linear-gradient(135deg, #ff5f8f, #f92f72)' }}
              >
                ✨ ấn vào đây để cài đặt lời chúc & lấy mã QR
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Typewriter Romantic Caption Box */}
      {bookVisible && currentCaption && (
        <div
          className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-[20] w-[90vw] max-w-[650px] rounded-[20px] px-6 py-5 sm:px-9 sm:py-7 text-center transition-all duration-500 animate-fade-in-up"
          style={{
            background: 'rgba(255, 255, 255, 0.96)',
            boxShadow: '0 20px 60px rgba(255, 105, 180, 0.25), 0 10px 30px rgba(0, 0, 0, 0.2)',
            backdropFilter: 'blur(20px)',
          }}
        >
          <span className="absolute top-3 right-4 text-lg opacity-75 animate-pulse">💕</span>
          <p
            className="m-0 leading-relaxed font-medium"
            style={{
              fontFamily: "'Dancing Script', cursive",
              fontSize: 'clamp(20px, 3vw, 27px)',
              background: 'linear-gradient(45deg, #8b4513, #c2185b, #8b4513)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            {typedText}
            <span className="inline-block w-[2px] h-[1em] bg-[#c2185b] ml-1 align-middle animate-pulse" />
          </p>
        </div>
      )}

      {/* 3D Flip-Page Memory Book */}
      {bookVisible && settings.enableBook && (
        <div className="fixed inset-0 z-[15] flex flex-col items-center justify-end pb-10 sm:pb-14 px-4 pointer-events-none">
          <div
            className="relative pointer-events-auto transition-all duration-700 animate-fade-in-up"
            style={{ perspective: '2000px' }}
          >
            <div
              className="absolute -inset-6 rounded-3xl blur-2xl opacity-55 pointer-events-none"
              style={{
                background: `radial-gradient(circle, ${activeColor1}55 0%, transparent 72%)`,
              }}
            />

            <div
              className="relative w-[320px] h-[230px] sm:w-[580px] sm:h-[380px] transition-transform duration-500"
              style={{
                transformStyle: 'preserve-3d',
                transform: flippedCount === 0 ? 'translateX(-25%)' : 'translateX(0%)',
              }}
            >
              {/* Static Back Cover */}
              <div
                className="absolute top-0 right-0 w-1/2 h-full rounded-r-xl flex flex-col items-center justify-center p-5 text-center"
                style={{
                  background: 'linear-gradient(145deg, #fff0f5, #ffd6e6)',
                  border: '2px solid rgba(255, 182, 193, 0.9)',
                  boxShadow: '0 14px 36px rgba(0,0,0,0.4)',
                }}
              >
                <Heart className="w-10 h-10 text-[#FF4F86] fill-[#FF4F86] mb-3 animate-pulse" />
                <div
                  className="text-xl sm:text-2xl font-bold text-[#9d174d] mb-2"
                  style={{ fontFamily: "'Dancing Script', cursive" }}
                >
                  Happy Birthday {settings.recipientName}!
                </div>
                <p className="text-xs sm:text-sm text-[#6B5C67] mb-4">
                  Gửi trọn yêu thương từ {settings.senderName} 💖
                </p>
                <button
                  type="button"
                  onClick={() => setFlippedCount(0)}
                  className="px-4 py-1.5 rounded-full text-xs font-bold text-white cursor-pointer"
                  style={{ background: 'linear-gradient(135deg, #ff5f8f, #f92f72)' }}
                >
                  Xem lại từ đầu ↺
                </button>
              </div>

              {/* Flipping Sheets */}
              {settings.pages.map((page, idx) => {
                const isFlipped = idx < flippedCount;
                const zIndex = isFlipped ? idx + 1 : settings.pages.length - idx + 2;

                return (
                  <div
                    key={page.id}
                    onClick={() => (isFlipped ? handleFlipBackward() : handleFlipForward())}
                    className="absolute top-0 right-0 w-1/2 h-full cursor-pointer"
                    style={{
                      transformOrigin: 'left center',
                      transformStyle: 'preserve-3d',
                      transition: 'transform 0.85s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                      transform: isFlipped ? 'rotateY(-180deg)' : 'rotateY(0deg)',
                      zIndex,
                    }}
                  >
                    {/* Front face */}
                    <div
                      className="absolute inset-0 rounded-r-xl overflow-hidden shadow-xl"
                      style={{
                        backfaceVisibility: 'hidden',
                        border: '2px solid #f7d6e2',
                        background: idx === 0 ? 'linear-gradient(145deg, #ff69b4, #e91e63)' : '#fff',
                      }}
                    >
                      {idx === 0 ? (
                        <div className="w-full h-full flex flex-col items-center justify-center p-5 text-white text-center relative">
                          <div className="absolute inset-3 border-2 border-white/40 rounded-lg pointer-events-none" />
                          <span className="text-4xl sm:text-5xl mb-3">🎂</span>
                          <h2
                            className="text-2xl sm:text-4xl font-bold drop-shadow mb-2"
                            style={{ fontFamily: "'Pacifico', cursive" }}
                          >
                            Happy Birthday
                          </h2>
                          <div className="text-xs sm:text-sm font-semibold text-pink-100 mb-5">
                            Sách Kỷ Niệm • {settings.recipientName}
                          </div>
                          <span className="px-4 py-1.5 rounded-full bg-white/20 border border-white/40 text-xs font-bold animate-pulse">
                            Chạm để mở sách →
                          </span>
                        </div>
                      ) : (
                        <div className="w-full h-full relative bg-white p-2.5 flex flex-col">
                          <img
                            src={page.image}
                            alt={`Trang ${idx + 1}`}
                            className="w-full flex-1 object-cover rounded-lg"
                          />
                          <div className="pt-2 text-center text-[11px] font-bold text-[#9B8A95]">
                            Trang {idx + 1} / {settings.pages.length} • Chạm để lật →
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Back face */}
                    <div
                      className="absolute inset-0 rounded-l-xl overflow-hidden bg-white p-2.5 flex flex-col shadow-xl"
                      style={{
                        backfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)',
                        border: '2px solid #f7d6e2',
                      }}
                    >
                      <img
                        src={page.image}
                        alt={`Kỷ niệm ${idx + 1}`}
                        className="w-full flex-1 object-cover rounded-lg"
                      />
                      <div className="pt-2 text-center text-[11px] font-bold text-[#FF4F86]">
                        ← Chạm để lật lại • Kỷ niệm #{idx + 1} ♥
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleFlipBackward}
                disabled={flippedCount === 0}
                className="px-4 py-1.5 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-35 text-white text-xs font-bold backdrop-blur-md border border-white/20 cursor-pointer"
              >
                ← Trang trước
              </button>
              <span className="text-xs text-pink-200 font-semibold">
                {flippedCount === 0
                  ? 'Bìa sách'
                  : `Trang ${flippedCount} / ${settings.pages.length}`}
              </span>
              <button
                type="button"
                onClick={handleFlipForward}
                disabled={flippedCount >= settings.pages.length}
                className="px-4 py-1.5 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-35 text-white text-xs font-bold backdrop-blur-md border border-white/20 cursor-pointer"
              >
                Trang sau →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-sm"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="relative w-full max-w-xl max-h-[92vh] bg-white rounded-3xl overflow-hidden flex flex-col shadow-2xl text-[#241321]"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-6 py-4 flex items-center justify-between text-white shrink-0"
              style={{ background: 'linear-gradient(135deg, #ff5f8f, #f92f72)' }}
            >
              <div>
                <h2 className="text-lg font-extrabold">⚙️ Cài Đặt Chúc Mừng Sinh Nhật</h2>
                <p className="text-xs text-pink-100">
                  Miễn phí 100% — Lưu trực tiếp vào Link/QR hoặc xuất file up lên GitHub
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
              {/* Recipient / Sender */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Tên người nhận</label>
                  <input
                    type="text"
                    value={draft.recipientName}
                    onChange={(e) => setDraft({ ...draft, recipientName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-sm border border-pink-200 outline-none focus:ring-2 focus:ring-pink-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Tên người gửi</label>
                  <input
                    type="text"
                    value={draft.senderName}
                    onChange={(e) => setDraft({ ...draft, senderName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-sm border border-pink-200 outline-none focus:ring-2 focus:ring-pink-300"
                  />
                </div>
              </div>

              {/* Music */}
              <div className="space-y-2.5 pt-3 border-t border-pink-100">
                <h3 className="text-sm font-extrabold">🎵 Nhạc Nền</h3>
                <div className="flex gap-2">
                  <select
                    value={draft.musicPreset}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        musicPreset: e.target.value as BirthdaySettings['musicPreset'],
                      })
                    }
                    className="flex-1 px-3 py-2 rounded-xl text-sm border border-pink-200 bg-white outline-none"
                  >
                    <option value="happy-birthday">🎂 Happy Birthday Melody</option>
                    <option value="piano-dream">🎹 Romantic Piano Dream</option>
                    <option value="music-box">🎵 Cute Music Box</option>
                    <option value="custom">📂 Nhạc MP3 riêng (Link / File)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      musicPlaying
                        ? stopMusic()
                        : startMusic(draft.musicPreset, draft.customAudioUrl)
                    }
                    className="px-3.5 py-2 rounded-xl bg-pink-50 text-[#FF4F86] text-xs font-bold border border-pink-200 hover:bg-pink-100 cursor-pointer shrink-0"
                  >
                    {musicPlaying ? '⏸ Dừng' : '▶ Nghe thử'}
                  </button>
                </div>

                {draft.musicPreset === 'custom' && (
                  <div className="space-y-2 bg-pink-50/60 p-3 rounded-xl">
                    <input
                      type="text"
                      value={draft.customAudioUrl}
                      onChange={(e) => setDraft({ ...draft, customAudioUrl: e.target.value })}
                      placeholder="Link MP3 online hoặc ./music.mp3 (đặt trong thư mục public/)"
                      className="w-full px-3 py-2 rounded-lg text-xs border border-pink-200 bg-white outline-none"
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF4F86] hover:underline cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Hoặc chọn file MP3 nghe thử từ máy
                      <input type="file" accept="audio/*" onChange={handleAudioUpload} className="hidden" />
                    </label>
                  </div>
                )}
              </div>

              {/* Countdown */}
              <div className="space-y-2 pt-3 border-t border-pink-100">
                <h3 className="text-sm font-extrabold">⏰ Thời Gian Đếm Ngược</h3>
                <select
                  value={draft.countdownSeconds}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      countdownSeconds: Number(e.target.value) as 3 | 5 | 10,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl text-sm border border-pink-200 bg-white outline-none"
                >
                  <option value={3}>3 giây</option>
                  <option value={5}>5 giây</option>
                  <option value={10}>10 giây</option>
                </select>
              </div>

              {/* Matrix Rain & Colors */}
              <div className="space-y-3 pt-3 border-t border-pink-100">
                <h3 className="text-sm font-extrabold">🌧️ Hiệu Ứng Mưa Chữ & Màu Sắc</h3>
                <input
                  type="text"
                  value={draft.matrixText}
                  onChange={(e) => setDraft({ ...draft, matrixText: e.target.value })}
                  placeholder="HAPPYBIRTHDAY"
                  className="w-full px-3 py-2 rounded-xl text-sm border border-pink-200 outline-none"
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'pink', label: 'Hồng ngọt ngào', grad: 'linear-gradient(135deg,#ff69b4,#ff1493)' },
                    { id: 'blue', label: 'Xanh dương mát', grad: 'linear-gradient(135deg,#38bdf8,#2563eb)' },
                    { id: 'purple', label: 'Tím mộng mơ', grad: 'linear-gradient(135deg,#c084fc,#9333ea)' },
                    { id: 'custom', label: 'Tùy chỉnh màu', grad: 'linear-gradient(135deg,#f59e0b,#ec4899,#6366f1)' },
                  ].map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, theme: th.id as BirthdaySettings['theme'] })
                      }
                      className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                        draft.theme === th.id
                          ? 'border-[#FF4F86] bg-pink-50 shadow-xs'
                          : 'border-pink-100 bg-white'
                      }`}
                    >
                      <div className="w-full h-5 rounded-lg mb-1.5" style={{ background: th.grad }} />
                      <span className="text-[11px] font-bold">{th.label}</span>
                    </button>
                  ))}
                </div>

                {draft.theme === 'custom' && (
                  <div className="grid grid-cols-3 gap-3 bg-pink-50/70 p-3 rounded-xl">
                    <label className="text-xs font-semibold flex flex-col gap-1">
                      Màu mưa 1
                      <input
                        type="color"
                        value={draft.matrixColor1}
                        onChange={(e) => setDraft({ ...draft, matrixColor1: e.target.value })}
                        className="w-full h-8 rounded cursor-pointer"
                      />
                    </label>
                    <label className="text-xs font-semibold flex flex-col gap-1">
                      Màu mưa 2
                      <input
                        type="color"
                        value={draft.matrixColor2}
                        onChange={(e) => setDraft({ ...draft, matrixColor2: e.target.value })}
                        className="w-full h-8 rounded cursor-pointer"
                      />
                    </label>
                    <label className="text-xs font-semibold flex flex-col gap-1">
                      Màu chữ chính
                      <input
                        type="color"
                        value={draft.sequenceColor}
                        onChange={(e) => setDraft({ ...draft, sequenceColor: e.target.value })}
                        className="w-full h-8 rounded cursor-pointer"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Main Sequence Text */}
              <div className="space-y-1.5 pt-3 border-t border-pink-100">
                <h3 className="text-sm font-extrabold">✨ Chữ Chính Hiệu Ứng Hạt Sáng</h3>
                <p className="text-[11px] text-[#9B8A95]">
                  Ngăn cách từng nhịp chữ bằng dấu <b>|</b>
                </p>
                <input
                  type="text"
                  value={draft.sequenceText}
                  onChange={(e) => setDraft({ ...draft, sequenceText: e.target.value })}
                  placeholder="HAPPY|BIRTHDAY|CHÚC|MỪNG|SINH|NHẬT|❤"
                  className="w-full px-3 py-2 rounded-xl text-sm border border-pink-200 outline-none"
                />
              </div>

              {/* Book Pages */}
              <div className="space-y-3 pt-3 border-t border-pink-100">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold">📖 Các Trang Sách Kỷ Niệm</h3>
                  <div className="flex items-center gap-3 text-xs font-bold">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.enableBook}
                        onChange={(e) => setDraft({ ...draft, enableBook: e.target.checked })}
                      />
                      Bật Sách
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.enableHeart}
                        onChange={(e) => setDraft({ ...draft, enableHeart: e.target.checked })}
                      />
                      Trái tim
                    </label>
                  </div>
                </div>

                {draft.enableBook && (
                  <div className="space-y-3">
                    {draft.pages.map((p, idx) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-2xl bg-pink-50/50 border border-pink-100 space-y-2"
                      >
                        <div className="flex gap-3 items-start">
                          <label className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-pink-200 cursor-pointer group">
                            <img src={p.image} alt="" className="w-full h-full object-cover" />
                            <span className="absolute inset-0 bg-black/50 text-white text-[10px] font-bold flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              Tải ảnh
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handlePageImageUpload(p.id, e)}
                              className="hidden"
                            />
                          </label>
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#FF4F86]">Trang {idx + 1}</span>
                              {draft.pages.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      pages: prev.pages.filter((item) => item.id !== p.id),
                                    }))
                                  }
                                  className="text-rose-400 hover:text-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <textarea
                              rows={2}
                              value={p.caption}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  pages: prev.pages.map((item) =>
                                    item.id === p.id ? { ...item, caption: e.target.value } : item
                                  ),
                                }))
                              }
                              placeholder="Nhập lời chúc cho trang này..."
                              className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-pink-200 bg-white outline-none resize-none"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Link2 className="w-3.5 h-3.5 text-[#9B8A95] shrink-0" />
                          <input
                            type="text"
                            value={p.image.startsWith('data:') ? '' : p.image}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                pages: prev.pages.map((item) =>
                                  item.id === p.id ? { ...item, image: e.target.value } : item
                                ),
                              }))
                            }
                            placeholder={
                              p.image.startsWith('data:')
                                ? 'Đã chọn ảnh từ máy (hoặc dán link ảnh online / ./photos/1.jpg)'
                                : 'Link ảnh online (https://...) hoặc ./photos/1.jpg'
                            }
                            className="flex-1 px-2.5 py-1 rounded-lg text-[11px] border border-pink-200 bg-white outline-none"
                          />
                        </div>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          pages: [
                            ...prev.pages,
                            {
                              id: `p-${Date.now()}`,
                              image:
                                DEFAULT_BIRTHDAY_CONFIG.pages[
                                  prev.pages.length % DEFAULT_BIRTHDAY_CONFIG.pages.length
                                ].image,
                              caption: 'Chúc mừng sinh nhật thật nhiều niềm vui và hạnh phúc! 🎉',
                            },
                          ],
                        }))
                      }
                      className="w-full py-2 rounded-xl border border-dashed border-pink-300 text-xs font-bold text-[#FF4F86] hover:bg-pink-50 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm trang sách mới
                    </button>
                  </div>
                )}
              </div>

              {/* Save to GitHub helper box */}
              <div className="rounded-2xl p-3.5 bg-pink-50 border border-pink-200 space-y-2">
                <div className="text-xs font-bold text-[#241321]">
                  💾 Lưu vĩnh viễn lời chúc & ảnh lên GitHub:
                </div>
                <p className="text-[11px] text-[#6B5C67] leading-relaxed">
                  Bấm nút dưới để tải file <code>birthdayConfig.ts</code> rồi chép đè vào{' '}
                  <code>src/birthdayConfig.ts</code> và push lên GitHub. Khi đó ai mở link GitHub
                  Pages hoặc quét mã QR cũng thấy sẵn toàn bộ lời chúc & ảnh bạn đã cài!
                </p>
                <button
                  type="button"
                  onClick={handleDownloadGithubConfig}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-pink-300 text-xs font-bold text-[#FF4F86] hover:bg-pink-100/60 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải file birthdayConfig.ts (để up GitHub)
                </button>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-pink-100 bg-pink-50/40 flex flex-col sm:flex-row gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleApplySettings}
                className="btn-cta flex-1"
              >
                <Sparkles className="w-4 h-4" />
                🎉 Áp Dụng & Xem Ngay
              </button>
              <button
                type="button"
                onClick={handleOpenShareModal}
                className="btn-cta-secondary"
              >
                <QrCode className="w-4 h-4" />
                Lấy Link & QR Trái Tim
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Link & Heart QR Modal */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="relative bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full max-h-[92vh] overflow-y-auto text-center text-[#241321]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQrModalOpen(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-pink-50 text-[#6B5C67] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-xl font-extrabold mb-1">🎂 Link & Mã QR Trái Tim</h3>
            <p className="text-xs text-[#6B5C67] mb-4">
              Người khác mở link hoặc quét mã QR này sẽ nhận được ngay toàn bộ lời chúc bạn đã cài sẵn!
            </p>

            {/* Toggle between encoded link vs clean GitHub default link */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-pink-50 mb-4 text-xs font-bold">
              <button
                type="button"
                onClick={() => setUseCleanGithubLink(false)}
                className={`py-1.5 rounded-lg cursor-pointer transition-all ${
                  !useCleanGithubLink ? 'bg-white text-[#FF4F86] shadow-xs' : 'text-[#6B5C67]'
                }`}
              >
                Link kèm lời chúc (?d=...)
              </button>
              <button
                type="button"
                onClick={() => setUseCleanGithubLink(true)}
                className={`py-1.5 rounded-lg cursor-pointer transition-all ${
                  useCleanGithubLink ? 'bg-white text-[#FF4F86] shadow-xs' : 'text-[#6B5C67]'
                }`}
              >
                Link gốc GitHub (ngắn gọn)
              </button>
            </div>

            {hasLocalUploadedPhotos && !useCleanGithubLink && (
              <div className="mb-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 text-left">
                💡 Bạn đang có ảnh tải từ máy tính: link <code>?d=...</code> vẫn giữ đủ 100% lời
                chúc, còn để hiển thị ảnh riêng của bạn cho người khác hãy dán link ảnh online hoặc
                bấm <b>Tải birthdayConfig.ts</b> rồi up lên GitHub và dùng <b>Link gốc GitHub</b>!
              </div>
            )}

            <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-pink-50 border border-pink-200 mb-5">
              <input
                type="text"
                readOnly
                value={shareableUrl}
                className="flex-1 bg-transparent px-2 text-xs font-semibold outline-none truncate"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(shareableUrl).catch(() => {});
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                  notify('📋 Đã sao chép đường dẫn chúc sinh nhật!');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer shrink-0"
                style={{ background: 'linear-gradient(135deg, #ff5f8f, #f92f72)' }}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Đã copy' : 'Copy'}
              </button>
            </div>

            <HeartQRCode
              value={shareableUrl}
              caption={`Happy Birthday ${settings.recipientName} 🎂`}
              size={255}
            />
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed bottom-5 right-5 z-[120] px-4 py-3 rounded-2xl bg-white text-[#241321] text-xs sm:text-sm font-bold shadow-2xl animate-fade-in-up"
          style={{ border: '1.5px solid rgba(255, 182, 193, 0.7)' }}
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
