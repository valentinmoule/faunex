import { drawCover, loadImage, roundRect } from '@/lib/shareCapture';
import type { RecapSlide } from './slides';

const W = 1080, H = 1920, PAD = 96;

const wrap = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, align: CanvasTextAlign = 'left') => {
  ctx.textAlign = align;
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lh; }
    else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
};

/** Image story 1080×1920 d'un écran du récap, prête à partager. */
export const buildRecapImage = async (s: RecapSlide, tag: string, name: (n: string) => string): Promise<Blob> => {
  await document.fonts?.ready;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = s.bg; ctx.fillRect(0, 0, W, H);
  // Formes décoratives
  ctx.fillStyle = s.accent; ctx.globalAlpha = 0.18;
  ctx.beginPath(); ctx.ellipse(W * 0.85, H * 0.12, 420, 300, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(W * 0.1, H * 0.92, 460, 320, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = s.fg; ctx.textBaseline = 'top';
  ctx.font = '800 40px Sora, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(tag, PAD, 110);
  let y = 260;
  ctx.font = '600 52px Manrope, Sora, sans-serif';
  y = wrap(ctx, s.kicker, PAD, y, W - PAD * 2, 66) + 30;
  if (s.title) { ctx.font = '800 96px Sora, sans-serif'; y = wrap(ctx, s.title, PAD, y, W - PAD * 2, 108) + 30; }
  if (s.wall?.length) {
    const imgs = (await Promise.all(s.wall.slice(0, 15).map(u => loadImage(u).catch(() => null)))).filter(Boolean) as HTMLImageElement[];
    if (imgs.length) {
      ctx.save(); ctx.translate(W / 2, y + 420); ctx.rotate(-0.1);
      const cw = 300, ch = 400, gap = 24;
      for (let r = 0; r < 3; r++) for (let k = -2; k <= 2; k++) {
        const img = imgs[(r * 5 + k + 2) % imgs.length];
        const x = k * (cw + gap) - cw / 2 + (r % 2 ? 160 : 0), yy = (r - 1) * (ch + gap) - ch / 2;
        ctx.save(); roundRect(ctx, x, yy, cw, ch, 36); ctx.clip(); drawCover(ctx, img, x, yy, cw, ch); ctx.restore();
      }
      ctx.restore(); y += 920;
    }
  }
  if (s.map?.length) {
    const size = 760, x0 = (W - size) / 2, y0 = y + 10;
    ctx.save(); ctx.strokeStyle = s.fg; ctx.lineWidth = 3; ctx.setLineDash([10, 14]);
    [0.2, 0.34, 0.48].forEach((r, i) => { ctx.globalAlpha = 0.14 - i * 0.03; ctx.beginPath(); ctx.arc(W / 2, y0 + size / 2, r * size, 0, Math.PI * 2); ctx.stroke(); });
    ctx.setLineDash([]); ctx.globalAlpha = 0.6; ctx.strokeStyle = s.accent; ctx.lineWidth = 4; ctx.beginPath();
    s.map.forEach((p, i) => { const px = x0 + p.x * size, py = y0 + p.y * size; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
    if (s.map.length > 1) ctx.stroke();
    ctx.globalAlpha = 1; ctx.fillStyle = s.accent; ctx.shadowColor = s.accent; ctx.shadowBlur = 24;
    s.map.forEach(p => { ctx.beginPath(); ctx.arc(x0 + p.x * size, y0 + p.y * size, s.map!.length === 1 ? 22 : 12, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore(); ctx.fillStyle = s.fg; y = y0 + size + 50;
  }
  if (s.photo?.image) {
    try {
      const img = await loadImage(s.photo.image);
      const size = s.stats ? 520 : 680;
      const x = (W - size) / 2;
      ctx.save(); roundRect(ctx, x, y, size, size * 1.25, 56); ctx.clip();
      drawCover(ctx, img, x, y, size, size * 1.25); ctx.restore();
      y += size * 1.25 + 40;
    } catch { /* photo indisponible : texte seul */ }
    ctx.font = '800 64px Sora, sans-serif';
    y = wrap(ctx, name(s.photo.name), W / 2, y, W - PAD * 2, 74, 'center');
    if (s.photo.scientificName) { ctx.font = 'italic 500 40px Manrope, sans-serif'; y = wrap(ctx, s.photo.scientificName, W / 2, y + 6, W - PAD * 2, 50, 'center'); }
    y += 20;
  }
  if (s.big) { ctx.font = '800 170px Sora, sans-serif'; y = wrap(ctx, s.big, PAD, y + 20, W - PAD * 2, 180) + 20; }
  if (s.stats) {
    const colW = (W - PAD * 2) / s.stats.length;
    s.stats.forEach((st, i) => {
      ctx.textAlign = 'center';
      ctx.font = '800 110px Sora, sans-serif'; ctx.fillText(st.value, PAD + colW * (i + 0.5), y);
      ctx.font = '600 40px Manrope, sans-serif'; ctx.fillText(st.label, PAD + colW * (i + 0.5), y + 125);
    });
    y += 210;
  }
  if (s.chips) {
    ctx.font = '700 42px Manrope, sans-serif'; ctx.textAlign = 'left';
    let x = PAD;
    for (const chip of s.chips) {
      const w = ctx.measureText(chip).width + 60;
      if (x + w > W - PAD) { x = PAD; y += 92; }
      if (y > H - 300) break;
      ctx.fillStyle = s.accent; roundRect(ctx, x, y, w, 76, 38); ctx.fill();
      ctx.fillStyle = s.bg; ctx.fillText(chip, x + 30, y + 16);
      x += w + 18;
    }
    ctx.fillStyle = s.fg; y += 110;
  }
  if (s.sub) { ctx.font = '600 50px Manrope, sans-serif'; wrap(ctx, s.sub, PAD, Math.min(y, H - 360), W - PAD * 2, 64); }
  ctx.font = '800 48px Sora, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('faunex.fr', W / 2, H - 130);
  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('blob'))), 'image/png'));
};
