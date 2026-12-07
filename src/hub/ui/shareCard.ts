// Client-side 1080x1920 Stories / Telegram share card generator (HTML5 Canvas -> PNG).
import { toast } from './kit';

interface ShareCardData {
  kicker: string;
  title: string;
  subtitle: string;
  nickname: string;
  rows: { left: string; right: string; accent?: boolean }[];
  footerNote: string;
  filename: string;
}

export async function downloadStoryCard(data: ShareCardData) {
  const W = 1080;
  const H = 1920;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) return;

  // Pitch obsidian editorial background
  g.fillStyle = '#050506';
  g.fillRect(0, 0, W, H);

  // Subtle architectural diagonal grid lines
  g.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  g.lineWidth = 2;
  for (let i = -H; i < W + H; i += 64) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + H, H);
    g.stroke();
  }

  // Top & bottom vermilion broadcast bars
  g.fillStyle = '#ff4500';
  g.fillRect(0, 0, W, 14);
  g.fillRect(0, H - 14, W, 14);

  // Corner glow
  const glow = g.createRadialGradient(W * 0.85, 220, 40, W * 0.85, 220, 680);
  glow.addColorStop(0, 'rgba(255, 69, 0, 0.22)');
  glow.addColorStop(1, 'rgba(5, 5, 6, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  // Top brand header
  g.fillStyle = '#f5f5f3';
  g.font = 'italic 900 72px "Fira Sans Extra Condensed", sans-serif';
  g.fillText('WMS HUB', 80, 140);

  g.fillStyle = '#ff4500';
  g.font = '700 28px "JetBrains Mono", monospace';
  g.fillText(data.kicker.toUpperCase(), 80, 210);

  // Giant headline
  g.fillStyle = '#f5f5f3';
  g.font = 'italic 900 112px "Fira Sans Extra Condensed", sans-serif';
  const words = data.title.toUpperCase().split(' ');
  let line = '';
  let y = 345;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > W - 160 && line) {
      g.fillText(line, 80, y);
      line = w;
      y += 108;
    } else {
      line = test;
    }
  }
  if (line) g.fillText(line, 80, y);

  g.fillStyle = '#9e9ea9';
  g.font = '500 34px "Onest", sans-serif';
  g.fillText(data.subtitle, 80, y + 66);

  // Nickname badge
  const ny = y + 130;
  g.fillStyle = '#131317';
  g.fillRect(80, ny, W - 160, 88);
  g.fillStyle = '#ff4500';
  g.fillRect(80, ny, 10, 88);
  g.fillStyle = '#9e9ea9';
  g.font = '600 24px "JetBrains Mono", monospace';
  g.fillText('ИГРОК ХАБА', 116, ny + 34);
  g.fillStyle = '#f5f5f3';
  g.font = '700 34px "Onest", sans-serif';
  g.fillText(`@${data.nickname}`, 116, ny + 70);

  // Main content rows card
  const ry0 = ny + 132;
  const rowH = 112;
  data.rows.slice(0, 6).forEach((r, i) => {
    const ry = ry0 + i * (rowH + 16);
    g.fillStyle = r.accent ? 'rgba(255, 69, 0, 0.14)' : '#0c0c0f';
    g.fillRect(80, ry, W - 160, rowH);
    g.strokeStyle = r.accent ? '#ff4500' : 'rgba(255, 255, 255, 0.14)';
    g.lineWidth = 2;
    g.strokeRect(80, ry, W - 160, rowH);

    g.fillStyle = '#f5f5f3';
    g.font = '700 38px "Onest", sans-serif';
    g.textAlign = 'left';
    g.fillText(r.left.slice(0, 26), 114, ry + 68);

    g.fillStyle = r.accent ? '#ff4500' : '#9e9ea9';
    g.font = '700 32px "JetBrains Mono", monospace';
    g.textAlign = 'right';
    g.fillText(r.right, W - 114, ry + 68);
    g.textAlign = 'left';
  });

  // Bottom footer bar
  g.fillStyle = '#0c0c0f';
  g.fillRect(80, H - 220, W - 160, 124);
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.strokeRect(80, H - 220, W - 160, 124);

  g.fillStyle = '#f5f5f3';
  g.font = '700 32px "Onest", sans-serif';
  g.fillText(data.footerNote, 114, H - 164);
  g.fillStyle = '#ff4500';
  g.font = '700 26px "JetBrains Mono", monospace';
  g.fillText('WORLD MEDIA SPORT · ALMATY · SEASON 01', 114, H - 122);

  // Try native Web Share (mobile Stories/Telegram), fallback to PNG download
  try {
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
    if (!blob) return;
    const file = new File([blob], data.filename, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: data.title });
      toast.ok('Карточка отправлена!');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = data.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast.ok('Карточка 1080×1920 скачана — можно постить в Stories!');
  } catch {
    toast.err('Не удалось сохранить карточку');
  }
}
