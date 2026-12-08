import { drawCover, loadImage, roundRect } from '@/lib/shareCapture';
import { RARITY_FX, RARITY_ORDER } from '@/data/mockData';
import type { RecapSlide } from './slides';
import { recapMascot, pioneerArt, recapColor, categorySvgUrl } from './artwork';

const W = 1080, H = 1920, PAD = 96;
const wrap = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, align: CanvasTextAlign = 'left') => {
  ctx.textAlign = align;
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = word; y += lh; }
    else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
};
const imageOrNull = (url: string) => loadImage(url).catch(() => null);

/** A static hero frame of the same Faunex scene; content fits without cropping. */
export const buildRecapImage = async (s: RecapSlide, tag: string, name: (n: string) => string): Promise<Blob> => {
  await document.fonts?.ready;
  const bg = recapColor(s.bg), fg = recapColor(s.fg), accent = recapColor(s.accent);
  const content = document.createElement('canvas'); content.width = W; content.height = 5000;
  const ctx = content.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = fg; ctx.textBaseline = 'top';
  let y = 20;
  ctx.font = '600 52px Manrope, sans-serif';
  y = wrap(ctx, s.kicker, PAD, y, W - PAD * 2, 66) + 30;
  if (s.title) { ctx.font = '800 96px Sora, sans-serif'; y = wrap(ctx, s.title, PAD, y, W - PAD * 2, 108) + 24; }
  const mascotUrl = recapMascot(s.id);
  if (mascotUrl) {
    const mascot = await imageOrNull(mascotUrl);
    if (mascot) {
      const size = s.id === 'intro' ? 520 : s.id === 'outro' ? 220 : 320;
      const ratio = Math.min(size / mascot.width, size / mascot.height);
      ctx.drawImage(mascot, (W - mascot.width * ratio) / 2, y, mascot.width * ratio, mascot.height * ratio);
      y += mascot.height * ratio + 30;
    }
  }
  if (s.wall?.length) {
    const imgs = (await Promise.all(s.wall.slice(0, 15).map(imageOrNull))).filter((img): img is HTMLImageElement => !!img);
    if (imgs.length) {
      ctx.save(); ctx.translate(W / 2, y + 420); ctx.rotate(-.1);
      for (let r = 0; r < 3; r++) for (let k = -2; k <= 2; k++) {
        const img = imgs[(r * 5 + k + 2) % imgs.length];
        const x = k * 324 - 150 + (r % 2 ? 160 : 0), yy = (r - 1) * 424 - 200;
        ctx.save(); roundRect(ctx, x, yy, 300, 400, 36); ctx.clip(); drawCover(ctx, img, x, yy, 300, 400); ctx.restore();
      }
      ctx.restore(); y += 1020;
    }
  }
  if (s.photo?.image) {
    const img = await imageOrNull(s.photo.image);
    if (img) {
      const size = s.stats ? 420 : 620, x = (W - size) / 2, photoH = size * .75;
      ctx.font = '800 52px Sora, sans-serif';
      const cardContent = document.createElement('canvas'); cardContent.width = size; cardContent.height = 1000;
      const cc = cardContent.getContext('2d');
      if (!cc) throw new Error('Canvas unavailable');
      cc.fillStyle = recapColor('var(--recap-cream-fg)'); cc.textBaseline = 'top';
      const stars = RARITY_ORDER.indexOf(s.photo.rarity);
      cc.textAlign = 'center'; cc.font = '800 38px Sora, sans-serif';
      cc.fillText('★'.repeat(stars < 6 ? stars % 3 + 1 : stars - 5), size / 2, 12);
      cc.font = '800 48px Sora, sans-serif';
      let textH = wrap(cc, name(s.photo.name), size / 2, 64, size - 44, 55, 'center');
      if (s.photo.scientificName) { cc.font = 'italic 28px Manrope, sans-serif'; textH = wrap(cc, s.photo.scientificName, size / 2, textH + 8, size - 44, 34, 'center'); }
      const cardH = photoH + textH + 24;
      const frame = ctx.createLinearGradient(x, y, x + size, y + cardH);
      const finish = RARITY_FX[s.photo.rarity];
      const tones = finish === 'silver' ? ['--rarity-icon-gold-dark', '--rarity-icon-gold-light', '--rarity-icon-gold-mid'] : finish === 'gold' ? ['--rarity-icon-pearl-pink', '--rarity-icon-pearl-light', '--rarity-icon-pearl-blue'] : ['--rarity-icon-gray-dark', '--rarity-icon-gray-light', '--rarity-icon-gray-mid'];
      tones.forEach((t, i) => frame.addColorStop(i / 2, `hsl(${getComputedStyle(document.documentElement).getPropertyValue(t).trim()})`));
      ctx.fillStyle = frame; roundRect(ctx, x - 10, y - 10, size + 20, cardH + 20, 48); ctx.fill();
      ctx.fillStyle = recapColor('var(--recap-cream-bg)'); roundRect(ctx, x, y, size, cardH, 38); ctx.fill();
      ctx.save(); roundRect(ctx, x, y, size, cardH, 38); ctx.clip();
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, size, photoH); ctx.clip(); drawCover(ctx, img, x, y, size, photoH); ctx.restore();
      ctx.drawImage(cardContent, 0, 0, size, textH + 24, x, y + photoH, size, textH + 24);
      if (finish !== 'ink') { ctx.globalAlpha = .13; ctx.fillStyle = frame; ctx.fillRect(x, y, size, cardH); }
      ctx.restore(); y += cardH + 40; ctx.fillStyle = fg;
    }
  }
  if (s.big) { ctx.font = '800 150px Sora, sans-serif'; y = wrap(ctx, s.big, PAD, y, W - PAD * 2, 160) + 30; }
  if (s.stats) {
    const colW = (W - PAD * 2) / s.stats.length;
    let bottom = y;
    s.stats.forEach((st, i) => {
      const x = PAD + colW * (i + .5);
      ctx.font = '800 100px Sora, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(st.value, x, y);
      ctx.font = '600 36px Manrope, sans-serif'; bottom = Math.max(bottom, wrap(ctx, st.label, x, y + 116, colW - 12, 44, 'center'));
    }); y = bottom + 40;
  }
  if (s.categories) {
    const cw = (W - PAD * 2) / 4;
    for (let i = 0; i < s.categories.length; i++) {
      const c = s.categories[i], x = PAD + cw * (i % 4 + .5), yy = y + Math.floor(i / 4) * 260;
      ctx.fillStyle = recapColor('var(--recap-cream-bg)'); ctx.beginPath(); ctx.arc(x, yy + 64, 64, 0, Math.PI * 2); ctx.fill();
      const icon = await imageOrNull(categorySvgUrl(c.category, recapColor('var(--recap-cream-fg)')));
      if (icon) ctx.drawImage(icon, x - 44, yy + 20, 88, 88);
      ctx.fillStyle = fg; ctx.font = '700 30px Manrope, sans-serif'; wrap(ctx, c.label, x, yy + 143, cw - 12, 36, 'center');
      ctx.font = '800 44px Sora, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(c.count), x, yy + 208);
    } y += Math.ceil(s.categories.length / 4) * 260 + 20;
  }
  if (s.pioneers) {
    const art = pioneerArt ? await imageOrNull(pioneerArt) : null;
    for (const p of s.pioneers) {
      if (art) ctx.drawImage(art, PAD, y, 156, 156);
      ctx.fillStyle = recapColor('var(--recap-gold-bg)'); roundRect(ctx, PAD + 28, y + 118, 100, 44, 8); ctx.fill();
      ctx.fillStyle = recapColor('var(--recap-gold-fg)'); ctx.font = '800 32px Sora, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`#${p.rank}`, PAD + 78, y + 124);
      ctx.fillStyle = fg; ctx.font = '700 48px Sora, sans-serif'; const bottom = wrap(ctx, p.label, PAD + 184, y + 28, W - PAD * 2 - 184, 58);
      y = Math.max(y + 180, bottom + 20);
    }
  }
  if (s.sub) { ctx.fillStyle = fg; ctx.font = '600 50px Manrope, sans-serif'; y = wrap(ctx, s.sub, PAD, y + 10, W - PAD * 2, 64) + 20; }
  const poster = document.createElement('canvas'); poster.width = W; poster.height = H;
  const out = poster.getContext('2d'); if (!out) throw new Error('Canvas unavailable');
  out.fillStyle = bg; out.fillRect(0, 0, W, H);
  out.save(); out.translate(W / 2, H / 2); out.fillStyle = accent; out.globalAlpha = .08;
  for (let i = 0; i < 18; i++) { out.rotate(Math.PI / 9); out.beginPath(); out.moveTo(0, 0); out.lineTo(2000, -80); out.lineTo(2000, 80); out.closePath(); out.fill(); } out.restore();
  out.fillStyle = fg; out.textBaseline = 'top'; out.font = '800 40px Sora, sans-serif'; out.fillText(tag, PAD, 110);
  const scale = Math.min(1, 1480 / y);
  out.drawImage(content, 0, 0, W, y, (W - W * scale) / 2, 250 + (1480 - y * scale) / 2, W * scale, y * scale);
  out.font = '800 48px Sora, sans-serif'; out.textAlign = 'center'; out.fillText('faunex.fr', W / 2, H - 130);
  return new Promise((resolve, reject) => poster.toBlob(b => b ? resolve(b) : reject(new Error('blob')), 'image/png'));
};
