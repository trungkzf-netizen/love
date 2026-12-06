import React, { useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

export interface HeartQRCodeProps {
  value: string;
  caption?: string;
  theme?: 'pink' | 'crimson' | 'violet' | 'gold';
  size?: number;
  showDownload?: boolean;
  downloadLabel?: string;
}

const THEMES = {
  pink: {
    bg1: '#FFF5F8',
    bg2: '#FFE2EC',
    heart1: '#FF5F8F',
    heart2: '#F92F72',
    qrDark: '#C81D5A',
    accent: '#FF85B3',
    text: '#241321',
  },
  crimson: {
    bg1: '#FFF5F5',
    bg2: '#FFE4E6',
    heart1: '#FB7185',
    heart2: '#BE123C',
    qrDark: '#9F1239',
    accent: '#FDA4AF',
    text: '#3B0A1A',
  },
  violet: {
    bg1: '#FAF5FF',
    bg2: '#F3E8FF',
    heart1: '#C084FC',
    heart2: '#7E22CE',
    qrDark: '#6B21A8',
    accent: '#D8B4FE',
    text: '#2E1065',
  },
  gold: {
    bg1: '#FFFBEB',
    bg2: '#FEF3C7',
    heart1: '#FBBF24',
    heart2: '#D97706',
    qrDark: '#92400E',
    accent: '#FCD34D',
    text: '#451A03',
  },
};

function drawHeartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + 0.35 * scale);
  ctx.bezierCurveTo(
    cx - 0.05 * scale,
    cy + 0.25 * scale,
    cx - 0.56 * scale,
    cy - 0.06 * scale,
    cx - 0.56 * scale,
    cy - 0.35 * scale
  );
  ctx.bezierCurveTo(
    cx - 0.56 * scale,
    cy - 0.62 * scale,
    cx - 0.32 * scale,
    cy - 0.72 * scale,
    cx - 0.14 * scale,
    cy - 0.62 * scale
  );
  ctx.bezierCurveTo(
    cx - 0.05 * scale,
    cy - 0.57 * scale,
    cx,
    cy - 0.46 * scale,
    cx,
    cy - 0.42 * scale
  );
  ctx.bezierCurveTo(
    cx,
    cy - 0.46 * scale,
    cx + 0.05 * scale,
    cy - 0.57 * scale,
    cx + 0.14 * scale,
    cy - 0.62 * scale
  );
  ctx.bezierCurveTo(
    cx + 0.32 * scale,
    cy - 0.72 * scale,
    cx + 0.56 * scale,
    cy - 0.62 * scale,
    cx + 0.56 * scale,
    cy - 0.35 * scale
  );
  ctx.bezierCurveTo(
    cx + 0.56 * scale,
    cy - 0.06 * scale,
    cx + 0.05 * scale,
    cy + 0.25 * scale,
    cx,
    cy + 0.35 * scale
  );
  ctx.closePath();
}

export const HeartQRCode: React.FC<HeartQRCodeProps> = ({
  value,
  caption = 'Quét để mở món quà từ DLove ♥',
  theme = 'pink',
  size = 360,
  showDownload = true,
  downloadLabel = 'Tải mã QR Trái Tim (PNG)',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = THEMES[theme];
    const dpr = 2;
    const W = size;
    const H = Math.round(size * 1.12);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    // Background card gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, palette.bg1);
    bgGrad.addColorStop(1, palette.bg2);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Soft decorative outer glow behind heart
    const cx = W / 2;
    const cy = H * 0.52;
    const heartScale = W * 0.82;

    ctx.save();
    ctx.shadowColor = 'rgba(255, 79, 134, 0.24)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;

    const heartGrad = ctx.createLinearGradient(cx - heartScale / 2, cy - heartScale / 2, cx + heartScale / 2, cy + heartScale / 2);
    heartGrad.addColorStop(0, palette.heart1);
    heartGrad.addColorStop(1, palette.heart2);

    drawHeartPath(ctx, cx, cy, heartScale);
    ctx.fillStyle = heartGrad;
    ctx.fill();
    ctx.restore();

    // Inner lighter decorative heart frame
    ctx.save();
    drawHeartPath(ctx, cx, cy, heartScale * 0.94);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Scattered mini sparkle dots inside the heart rim
    ctx.save();
    drawHeartPath(ctx, cx, cy, heartScale * 0.92);
    ctx.clip();
    for (let i = 0; i < 42; i++) {
      const rx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const ry = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(rx * W, ry * H * 0.88, 2 + (i % 3) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Generate real scannable QR code onto offscreen canvas and place centered inside the heart
    const qrBoxSize = Math.round(W * 0.44);
    const qrX = Math.round(cx - qrBoxSize / 2);
    const qrY = Math.round(cy - qrBoxSize * 0.72);

    const qrCanvas = document.createElement('canvas');
    QRCode.toCanvas(
      qrCanvas,
      value || 'https://dlove.vn',
      {
        width: qrBoxSize * dpr,
        margin: 1,
        errorCorrectionLevel: 'H',
        color: {
          dark: palette.qrDark,
          light: '#FFFFFF',
        },
      },
      (err) => {
        if (err) return;

        // Rounded white card behind QR for crisp scannability
        const pad = 8;
        const rx = qrX - pad;
        const ry = qrY - pad;
        const rw = qrBoxSize + pad * 2;
        const rh = qrBoxSize + pad * 2;
        const r = 16;

        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = 'rgba(0,0,0,0.12)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(rx + r, ry);
        ctx.lineTo(rx + rw - r, ry);
        ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + r);
        ctx.lineTo(rx + rw, ry + rh - r);
        ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - r, ry + rh);
        ctx.lineTo(rx + r, ry + rh);
        ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - r);
        ctx.lineTo(rx, ry + r);
        ctx.quadraticCurveTo(rx, ry, rx + r, ry);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.drawImage(qrCanvas, qrX, qrY, qrBoxSize, qrBoxSize);

        // Center tiny heart emblem over QR (safe with errorCorrectionLevel H)
        const emblemR = qrBoxSize * 0.12;
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(qrX + qrBoxSize / 2, qrY + qrBoxSize / 2, emblemR + 3, 0, Math.PI * 2);
        ctx.fill();
        drawHeartPath(ctx, qrX + qrBoxSize / 2, qrY + qrBoxSize / 2 + 2, emblemR * 2.1);
        ctx.fillStyle = palette.heart2;
        ctx.fill();
        ctx.restore();

        // Caption below heart
        if (caption) {
          ctx.fillStyle = palette.text;
          ctx.font = '700 13px "Plus Jakarta Sans", Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(caption.slice(0, 44), cx, H - 22);
        }
      }
    );
  }, [value, caption, theme, size]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `dlove-heart-qr-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="rounded-3xl overflow-hidden shadow-lg"
        style={{
          border: '1.5px solid rgba(255, 182, 193, 0.5)',
          boxShadow: '0 16px 36px rgba(255, 79, 134, 0.16)',
        }}
      >
        <canvas
          ref={canvasRef}
          style={{ width: size, height: Math.round(size * 1.12), display: 'block' }}
        />
      </div>
      {showDownload && (
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-white rounded-2xl transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          style={{
            background: 'linear-gradient(135deg, rgb(255, 95, 143), rgb(249, 47, 114))',
            boxShadow: 'rgba(255, 79, 134, 0.25) 0px 8px 20px',
          }}
        >
          <Download className="w-4 h-4" />
          {downloadLabel}
        </button>
      )}
    </div>
  );
};

