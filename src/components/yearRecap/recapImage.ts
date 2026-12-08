import { drawCover, loadImage, roundRect } from '@/lib/shareCapture';
import { RARITY_FX, RARITY_ORDER } from '@/data/mockData';
import type { RecapSlide } from './slides';
import type { RecapSpecies } from '@/lib/yearRecap';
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

/** Static 4:5 detail card: original frame tokens and caption over the photograph. */
const drawCollectionCard = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, species: RecapSpecies, name: (n: string) => string, x: number, y: number, width: number) => {
  const height = width * 1.25, scale = width / 235, border = 8 * scale, radius = 28 * scale;
  const finish = RARITY_FX[species.rarity];
  const token = species.rarity === 'hyper_rare' ? '--rarity-frame-legendary' : species.rarity === 'special_rare' ? '--rarity-frame-mythic' : finish === 'silver' ? '--rarity-frame-gold' : '--rarity-frame-neutral';
  const gradient = ctx.createLinearGradient(x, y, x + width, y + height);
  const css = getComputedStyle(document.documentElement).getPropertyValue(token);
  for (const stop of css.matchAll(/(hsl\([^)]+\))\s+([\d.]+)%/g)) gradient.addColorStop(Number(stop[2]) / 100, stop[1]);
  ctx.save();
  ctx.fillStyle = gradient; roundRect(ctx, x, y, width, height, radius); ctx.fill();
  roundRect(ctx, x + border, y + border, width - border * 2, height - border * 2, 20 * scale); ctx.clip();
  drawCover(ctx, img, x + border, y + border, width - border * 2, height - border * 2);
  const shade = ctx.createLinearGradient(0, y + height * .52, 0, y + height);
  shade.addColorStop(0, 'transparent'); shade.addColorStop(.55, recapColor('var(--recap-card-caption-mid)')); shade.addColorStop(1, recapColor('var(--recap-card-caption-start)'));
  ctx.fillStyle = shade; ctx.fillRect(x, y + height * .52, width, height * .48);
  const caption = document.createElement('canvas'); caption.width = Math.ceil(width); caption.height = Math.ceil(height);
  const cc = caption.getContext('2d');
  if (cc) {
    cc.fillStyle = recapColor('var(--recap-card-ink)'); cc.textBaseline = 'top';
    cc.font = `700 ${16 * scale}px Sora, sans-serif`;
    let textH = wrap(cc, name(species.name), 12 * scale, 0, width - 28 * scale, 19 * scale);
    if (species.scientificName) {
      cc.font = `italic ${11 * scale}px Manrope, sans-serif`;
      cc.globalAlpha = .85;
      textH = wrap(cc, species.scientificName, 12 * scale, textH + 2 * scale, width - 28 * scale, 13 * scale);
    }
    ctx.drawImage(caption, x + border, y + height - border - 12 * scale - textH);
  }
  const rank = RARITY_ORDER.indexOf(species.rarity), count = rank < 6 ? rank % 3 + 1 : rank - 5;
  const star = new Path2D('M6 0 L7.88 3.41 L11.71 4.15 L9.05 6.99 L9.53 10.85 L6 9.2 L2.47 10.85 L2.95 6.99 L0.29 4.15 L4.12 3.41 Z');
  for (let i = 0; i < count; i++) {
    ctx.save(); ctx.translate(x + width - (14 + (count - i) * 14) * scale, y + 14 * scale); ctx.scale(scale, scale);
    ctx.fillStyle = gradient; ctx.fill(star); ctx.restore();
  }
  ctx.restore();
};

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
    const imgs = (await Promise.all(s.wall.slice(0, 15).map(async species => ({ species, image: await imageOrNull(species.image) })))).filter((item): item is { species: RecapSpecies; image: HTMLImageElement } => !!item.image);
    if (imgs.length) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, 1020); ctx.clip();
      ctx.translate(W / 2, y + 510); ctx.rotate(-.1);
      for (let r = 0; r < 3; r++) for (let k = -2; k <= 2; k++) {
        const item = imgs[(r * 5 + k + 2) % imgs.length];
        const x = k * 324 - 150 + (r % 2 ? 160 : 0), yy = (r - 1) * 400 - 188;
        drawCollectionCard(ctx, item.image, item.species, name, x, yy, 300);
      }
      ctx.restore(); y += 1020;
    }
  }
  if (s.photo?.image) {
    const img = await imageOrNull(s.photo.image);
    if (img) {
      const size = s.stats ? 420 : 620, x = (W - size) / 2;
      drawCollectionCard(ctx, img, s.photo, name, x, y, size);
      y += size * 1.25 + 40; ctx.fillStyle = fg;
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
    if (s.sub) { ctx.fillStyle = fg; ctx.font = '600 50px Manrope, sans-serif'; y = wrap(ctx, s.sub, PAD, y + 10, W - PAD * 2, 64) + 36; }
    const art = pioneerArt ? await imageOrNull(pioneerArt) : null;
    for (const p of s.pioneers) {
      const photo = p.image ? await imageOrNull(p.image) : null;
      if (photo) {
        ctx.save(); roundRect(ctx, PAD, y, 160, 200, 20); ctx.clip(); drawCover(ctx, photo, PAD, y, 160, 200); ctx.restore();
        if (art) ctx.drawImage(art, PAD + 114, y + 146, 76, 76);
      } else if (art) ctx.drawImage(art, PAD, y, 160, 200);
      ctx.fillStyle = fg; ctx.font = '700 48px Sora, sans-serif'; const bottom = wrap(ctx, p.label, PAD + 208, y + 24, W - PAD * 2 - 208, 58);
      ctx.font = '600 36px Manrope, sans-serif'; const rankBottom = wrap(ctx, p.rankLabel, PAD + 208, bottom + 10, W - PAD * 2 - 208, 46);
      y = Math.max(y + 236, rankBottom + 24);
    }
  }
  if (!s.pioneers && s.sub) { ctx.fillStyle = fg; ctx.font = '600 50px Manrope, sans-serif'; y = wrap(ctx, s.sub, PAD, y + 10, W - PAD * 2, 64) + 20; }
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
