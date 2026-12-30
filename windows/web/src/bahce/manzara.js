// Bahçenin manzarası (GardenScene.java): günün saatine göre gökyüzü, tepeler ve seviye yükseldikçe gelen çit, ağaç, gölet, ev, balon.
import {Path, Paint, Random, duz, yatay, yuvarlak, resimAc, tuvali} from './tuval.js';
import {mix} from './cicek.js';

export const MORNING = 0, DAY = 1, EVENING = 2, NIGHT = 3;

/** Manzaraya eklenenlerin geldiği seviyeler. */
export const FENCE = 3, TREE = 5, POND = 7, HOUSE = 10, BALLOON = 14;

/** Gökyüzü üst, orta, alt; uzak tepe; orta tepe üst, alt; çayır üst, alt. */
const COLORS = [
    [0xFF7FBDEB, 0xFFC9E2F0, 0xFFFFE3C2, 0xFFA9CDC2, 0xFFA5D08E, 0xFF78B56C, 0xFF93CC70, 0xFF4F9A4C],
    [0xFF4FA9EC, 0xFF93CFF5, 0xFFE0F3FF, 0xFF9CCBC0, 0xFF9AD184, 0xFF6AB25F, 0xFF86CB62, 0xFF419246],
    [0xFF5767AF, 0xFFE58E8D, 0xFFFFCF8C, 0xFF9B87A8, 0xFF9AA96C, 0xFF6C8D58, 0xFF86A657, 0xFF3F7141],
    [0xFF0D1836, 0xFF1E3158, 0xFF3A5680, 0xFF263F62, 0xFF26514F, 0xFF1C4043, 0xFF2B5F48, 0xFF12332C]];
/** Çiçeklerin ve eşyaların o saatteki ışığı. */
const LIGHT = [0xFFFFF8EC, 0xFFFFFFFF, 0xFFFFE8D0, 0xFF98A6D2];
/** Çiçekler gece de renkli kalsın. */
const FLOWERS_AT_NIGHT = 0xFFBCC6EA;

let c, w, h, mood, level;
const paint = new Paint(), path = new Path();

/** Çizimler aynı boyayı ve ölçüleri paylaşır; her çizimden önce kurulur. */
function kur(resim, en, boy, an, seviye) {
  [c, w, h, mood, level] = [resim, en, boy, an, seviye];
}

/** Koyu temada hep gece; açık temada saate göre. */
export const vakit = (koyu, saat) => koyu || saat < 5 || saat >= 21 ? NIGHT : saat < 10 ? MORNING : saat < 17 ? DAY : EVENING;
/** Çiçeklerin o saatteki ışığı. */
export const isik = an => an === DAY ? null : an === NIGHT ? FLOWERS_AT_NIGHT : LIGHT[an];

/** Bulutların arkasında kalan gökyüzü. */
export function gokyuzu(resim, en, boy, an) {
  kur(resim, en, boy, an, 1);
  sky();
}
/** Bulutların önünde kalan yeryüzü. */
export function yeryuzu(resim, en, boy, an, seviye) {
  kur(resim, en, boy, an, seviye);
  land();
}

function land() {
  hill(0.50, 0.07, 1.3, 0.4, color(3), color(3));
  hill(0.56, 0.06, 0.9, 2.6, mix(color(3), color(4), 0.55), color(4));
  if (level >= HOUSE) house(w * 0.2, h * 0.60, h * 0.2);
  else bush(w * 0.2, h * 0.60, h * 0.05);
  firs();
  meadow();
  if (level >= FENCE) fence();
  if (level >= TREE) tree(w * 0.87, h * 0.70, h * 0.44);
  else bush(w * 0.88, h * 0.655, h * 0.055);
  if (level >= POND) pond(w * 0.64, h * 0.70, Math.min(w * 0.13, h * 0.2));
  grass();
}

function color(i) {
  return COLORS[mood][i];
}

/** Eşyanın günün ışığındaki rengi. */
function lit(color) {
  let isigi = LIGHT[mood], out = color & 0xFF000000;
  for (let s = 0; s < 24; s += 8) out |= (color >> s & 255) * (isigi >> s & 255) / 255 << s;
  return out;
}

function fill(color) {
  paint.gecis = null;
  paint.cizgi = false;
  paint.renk = color;
}

function line(color, width) {
  fill(color);
  paint.cizgi = true;
  paint.uc = 'round';
  paint.kalin = width;
}

function down(top, bottom, from, to) {
  fill(0xFFFFFFFF);
  paint.gecis = duz(top, bottom, from, to);
}

function glow(x, y, r, color) {
  fill(0xFFFFFFFF);
  paint.gecis = yuvarlak(x, y, r, color, color & 0xFFFFFF);
  c.drawCircle(x, y, r, paint);
}

// Gökyüzü

function sky() {
  fill(0xFFFFFFFF);
  paint.gecis = {tur: 'duz', n: [0, 0, 0, h * 0.58], renkler: [color(0), color(1), color(2)], yerler: [0, 0.55, 1]};
  c.drawRect(0, 0, w, h, paint);
  if (mood === NIGHT) {
    let r = new Random(7);
    for (let i = 0; i < 46; i++) {
      fill((90 + r.nextInt(150)) << 24 | 0xFFFFF4);
      c.drawCircle(r.nextFloat() * w, r.nextFloat() * h * 0.46, h * (0.0016 + 0.0026 * r.nextFloat()), paint);
    }
    let x = w * 0.78, y = h * 0.17, r1 = h * 0.062;
    glow(x, y, r1 * 3.6, 0x55DCE6FF);
    path.reset();
    path.addCircle(x, y, r1);
    let cut = new Path();
    cut.addCircle(x - r1 * 0.5, y - r1 * 0.24, r1 * 0.86);
    path.cikar(cut);
    fill(0xFFFFF3CF);
    c.drawPath(path, paint);
    return;
  }
  let x = w * (mood === MORNING ? 0.24 : mood === DAY ? 0.8 : 0.70), y = h * (mood === MORNING ? 0.30 : mood === DAY ? 0.17 : 0.40), r = h * 0.07;
  glow(x, y, r * 4.2, mood === EVENING ? 0xAAFFE0A0 : 0x99FFF6C8);
  fill(mood === EVENING ? 0xFFFFE9B8 : 0xFFFFF3B8);
  c.drawCircle(x, y, r, paint);
}

/** Yumuşak bulut; bahçe onu kendi kaydırır. */
export function cloud(c, paint, x, y, r, mood) {
  paint.gecis = null;
  paint.cizgi = false;
  for (let pass = 0; pass < 2; pass++) { // Altı gölgeli, üstü açık
    paint.renk = mood === NIGHT ? pass === 0 ? 0xFF2A3E68 : 0xFF34497A : mood === EVENING ? pass === 0 ? 0xFFE9A79C : 0xFFFFD3BC
      : pass === 0 ? 0xFFD7E8F5 : 0xFFFFFFFF;
    let lift = pass === 0 ? 0 : -r * 0.14;
    c.drawCircle(x - r * 1.05, y + lift, r * 0.52, paint);
    c.drawCircle(x - r * 0.35, y - r * 0.32 + lift, r * 0.72, paint);
    c.drawCircle(x + r * 0.5, y - r * 0.12 + lift, r * 0.6, paint);
    c.drawCircle(x + r * 1.15, y + r * 0.1 + lift, r * 0.4, paint);
    c.drawRoundRect(x - r * 1.5, y + lift, x + r * 1.5, y + r * 0.5 + lift, r * 0.25, r * 0.25, paint);
  }
}

// Yer

function wave(y, swing, waves, shift, x) {
  return h * (y - swing * (0.5 + 0.5 * Math.sin(x / w * waves * 2 * Math.PI + shift)));
}

function hill(y, swing, waves, shift, top, bottom) {
  path.reset();
  path.moveTo(0, h);
  for (let i = 0; i <= 60; i++) path.lineTo(w * i / 60, wave(y, swing, waves, shift, w * i / 60));
  path.lineTo(w, h);
  path.close();
  down(h * (y - swing), h * (y + 0.12), top, bottom);
  c.drawPath(path, paint);
}

function ground(x) {
  let t = x / w - 0.5;
  return h * (0.60 + 0.10 * t * t * 2);
}

function meadow() {
  path.reset();
  path.moveTo(0, h);
  for (let i = 0; i <= 40; i++) path.lineTo(w * i / 40, ground(w * i / 40));
  path.lineTo(w, h);
  path.close();
  down(h * 0.6, h, color(6), color(7));
  c.drawPath(path, paint);
  c.save();
  c.clipPath(path);
  for (let i = 0; i < 3; i++) { // Işık ve gölge kuşakları
    fill(i % 2 === 0 ? 0x14FFFFFF : 0x10003010);
    let y = h * (0.70 + 0.1 * i);
    c.drawOval(-w * 0.3 + w * 0.2 * i, y - h * 0.05, w * 0.9 + w * 0.2 * i, y + h * 0.05, paint);
  }
  c.restore();
}

function blade(x, y, tall, lean, color, width) {
  path.reset();
  path.moveTo(x - width, y);
  path.quadTo(x, y - tall * 0.6, x + lean, y - tall);
  path.quadTo(x + width * 1.4, y - tall * 0.5, x + width, y);
  path.close();
  fill(color);
  c.drawPath(path, paint);
}

function tuft(x, y, tall, color) {
  for (let i = -2; i <= 2; i++) blade(x + i * tall * 0.13, y, tall * (1 - 0.14 * Math.abs(i)), i * tall * 0.24, color, tall * 0.07);
}

function grass() {
  let r = new Random(21);
  for (let i = 0; i < 70; i++) {
    let x = r.nextFloat() * w, d = i / 70, y = ground(x) + h * (0.03 + 0.34 * d);
    tuft(x, y, h * (0.018 + 0.022 * d), mix(color(6), color(7), Math.min(1, d + 0.35)));
  }
  let dots = [0xFFFFFFFF, 0xFFFFE27A, 0xFFF9B9D2];
  for (let i = 0; i < 26; i++) {
    let x = r.nextFloat() * w, d = r.nextFloat(), y = ground(x) + h * (0.03 + 0.33 * d);
    fill(lit(dots[i % 3]));
    c.drawCircle(x, y, h * (0.004 + 0.003 * d), paint);
  }
}

/** Çiçeklerin önünde kalanlar: sulama kabı ve en öndeki otlar. */
export function onu(resim, en, boy, an, kapVar) {
  kur(resim, en, boy, an, 1);
  if (kapVar) can(w * 0.5 + h * 0.2, h * 0.945, h * CAN);
  const r = new Random(5), count = Math.round(w / h * 26);
  for (let i = 0; i < count; i++) {
    const x = w * (i + r.nextFloat()) / count;
    tuft(x, h * 1.01, h * (0.035 + 0.035 * r.nextFloat()), mix(color(7), color(6), 0.15 + 0.4 * r.nextFloat()));
  }
}

/** Yalnız sulama kabı: sularken yerinden kalkıp eğilsin diye. */
export function kap(boy, an) {
  const s = boy * CAN, b = resimAc(s * 2.4, s * 1.6);
  kur(tuvali(b), boy, boy, an, 1);
  can(s * 1.3, s * 1.45, s);
  return b;
}

/** Kabın boyu, resmin yüksekliğine göre. */
export const CAN = 0.085;

// Eşyalar

function shadow(x, y, wide) {
  fill(0x26001A10);
  c.drawOval(x - wide, y - wide * 0.16, x + wide, y + wide * 0.16, paint);
}

function bush(x, y, r) {
  for (let i = 0; i < 2; i++) {
    fill(lit(i === 0 ? 0xFF4C9150 : 0xFF69AE5D));
    let up = i * r * 0.22, size = 1 - 0.16 * i;
    c.drawCircle(x - r, y - r * 0.35 - up, r * 0.7 * size, paint);
    c.drawCircle(x, y - r * 0.7 - up, r * 0.95 * size, paint);
    c.drawCircle(x + r * 1.05, y - r * 0.35 - up, r * 0.75 * size, paint);
  }
}

function firs() {
  let at = [0.40, 0.445, 0.49, 0.72, 0.765], tall = [0.10, 0.13, 0.09, 0.11, 0.085];
  for (let i = 0; i < at.length; i++) {
    let x = w * at[i], y = h * 0.605, t = h * tall[i];
    for (let k = 0; k < 3; k++) {
      let top = y - t + t * 0.24 * k, half = t * (0.17 + 0.07 * k);
      path.reset();
      path.moveTo(x, top);
      path.lineTo(x + half, top + t * 0.42);
      path.lineTo(x - half, top + t * 0.42);
      path.close();
      fill(mix(lit(0xFF3F8055), color(3), 0.25));
      c.drawPath(path, paint);
    }
  }
}

function fence() {
  let gap = h * 0.062, tall = h * 0.085, wide = h * 0.022;
  let white = lit(0xFFFFFDF6), shade = lit(0xFFD9D4C6);
  for (let side = 0; side < 2; side++) {
    let y = tall * (0.36 + 0.34 * side);
    path.reset();
    for (let i = 0; i <= 40; i++) {
      let x = w * i / 40;
      if (i === 0) path.moveTo(x, ground(x) + h * 0.02 - y);
      else path.lineTo(x, ground(x) + h * 0.02 - y);
    }
    line(shade, h * 0.012);
    c.drawPath(path, paint);
  }
  for (let x = gap / 2; x < w; x += gap) {
    let y = ground(x) + h * 0.022;
    path.reset();
    path.moveTo(x - wide / 2, y);
    path.lineTo(x - wide / 2, y - tall * 0.82);
    path.lineTo(x, y - tall);
    path.lineTo(x + wide / 2, y - tall * 0.82);
    path.lineTo(x + wide / 2, y);
    path.close();
    fill(white);
    c.drawPath(path, paint);
    fill(shade);
    c.drawRect(x + wide * 0.2, y - tall * 0.8, x + wide / 2, y, paint);
  }
}

function tree(x, y, tall) {
  shadow(x, y, tall * 0.34);
  path.reset();
  path.moveTo(x - tall * 0.07, y);
  path.quadTo(x - tall * 0.025, y - tall * 0.2, x - tall * 0.035, y - tall * 0.5);
  path.lineTo(x + tall * 0.035, y - tall * 0.5);
  path.quadTo(x + tall * 0.025, y - tall * 0.2, x + tall * 0.075, y);
  path.close();
  down(y - tall * 0.5, y, lit(0xFF7A5236), lit(0xFF9A6B45));
  c.drawPath(path, paint);
  let puffs = [[-0.24, 0.5, 0.17], [0.24, 0.5, 0.17], [-0.15, 0.7, 0.19], [0.16, 0.71, 0.18], [0, 0.56, 0.21], [0, 0.82, 0.17]];
  let tones = [0xFF3E8B47, 0xFF4F9E4E, 0xFF63B058];
  for (let k = 0; k < 3; k++) {
    fill(lit(tones[k]));
    for (const p of puffs) c.drawCircle(x + (p[0] - 0.022 * k) * tall, y - (p[1] + 0.028 * k) * tall, p[2] * tall * (1 - 0.24 * k), paint);
  }
  let apples = [[-0.26, 0.45], [-0.1, 0.6], [0.12, 0.52], [0.25, 0.6], [0.05, 0.78], [-0.17, 0.76], [0.02, 0.42]];
  for (const a of apples) {
    let ax = x + a[0] * tall, ay = y - a[1] * tall, r = tall * 0.028;
    fill(lit(0xFFE2433A));
    c.drawCircle(ax, ay, r, paint);
    fill(lit(0x99FFFFFF));
    c.drawCircle(ax - r * 0.3, ay - r * 0.35, r * 0.28, paint);
  }
}

function pond(x, y, r) {
  let box = [x - r * 1.08, y - r * 0.33, x + r * 1.08, y + r * 0.36];
  fill(lit(0xFFD8C79A));
  c.drawOval(...box, paint);
  box = [x - r, y - r * 0.28, x + r, y + r * 0.3];
  down(box[1], box[3], mix(color(1), color(2), 0.4), mix(color(0), 0xFF1F6FA8, mood === NIGHT ? 0 : 0.35));
  c.drawOval(...box, paint);
  line(0x66FFFFFF, r * 0.025);
  c.drawLine(x - r * 0.5, y - r * 0.08, x - r * 0.15, y - r * 0.08, paint);
  c.drawLine(x + r * 0.1, y + r * 0.12, x + r * 0.55, y + r * 0.12, paint);
  fill(lit(0xFF5CA84E));
  c.drawArc(x - r * 0.62, y + r * 0.03, x - r * 0.26, y + r * 0.17, 20, 320, true, paint);
  c.drawArc(x + r * 0.3, y - r * 0.16, x + r * 0.58, y - r * 0.05, 200, 320, true, paint);
  fill(lit(0xFFFF9CC0));
  c.drawCircle(x - r * 0.42, y + r * 0.05, r * 0.055, paint);
  for (let i = 0; i < 4; i++) { // Sazlar
    let sx = x + r * (0.86 + 0.07 * i), top = y - r * (0.5 + 0.14 * (i % 3));
    line(lit(0xFF4C8A45), r * 0.028);
    c.drawLine(sx, y + r * 0.12, sx + r * 0.03, top, paint);
    line(lit(0xFF7A4B2A), r * 0.065);
    c.drawLine(sx + r * 0.03, top, sx + r * 0.03, top + r * 0.14, paint);
  }
}

/** Büyüyen bitkinin yanındaki sulama kabı; ağzı bitkiye bakar. @param s gövdesinin yüksekliği */
function can(x, y, s) {
  shadow(x, y, s * 0.75);
  let light = lit(0xFFFF9A48), base = lit(0xFFF47A1C), deep = lit(0xFFC4560A);
  line(deep, s * 0.11); // Kulplar
  c.drawArc(x + s * 0.12, y - s * 0.92, x + s * 0.86, y - s * 0.14, -100, 200, false, paint);
  c.drawArc(x - s * 0.34, y - s * 1.3, x + s * 0.34, y - s * 0.62, 180, 180, false, paint);
  path.reset(); // Ağzı
  path.moveTo(x - s * 0.36, y - s * 0.1);
  path.lineTo(x - s * 0.95, y - s * 0.86);
  path.lineTo(x - s * 0.81, y - s * 0.95);
  path.lineTo(x - s * 0.36, y - s * 0.46);
  path.close();
  fill(base);
  c.drawPath(path, paint);
  c.save();
  c.rotate(-38, x - s * 0.89, y - s * 0.92);
  fill(deep);
  c.drawRoundRect(x - s * 1.13, y - s * 1.0, x - s * 0.65, y - s * 0.86, s * 0.06, s * 0.06, paint);
  c.restore();
  path.reset(); // Gövdesi
  path.moveTo(x - s * 0.38, y - s * 0.92);
  path.lineTo(x + s * 0.38, y - s * 0.92);
  path.lineTo(x + s * 0.47, y);
  path.quadTo(x, y + s * 0.1, x - s * 0.47, y);
  path.close();
  fill(0xFFFFFFFF);
  paint.gecis = yatay(x - s * 0.47, x + s * 0.47, light, base);
  c.drawPath(path, paint);
  fill(deep);
  c.drawOval(x - s * 0.38, y - s * 1.0, x + s * 0.38, y - s * 0.84, paint);
  line(mix(light, 0xFFFFFFFF, 0.45), s * 0.06);
  c.drawLine(x - s * 0.27, y - s * 0.7, x - s * 0.31, y - s * 0.2, paint);
  c.drawLine(x - s * 0.4, y - s * 0.3, x + s * 0.42, y - s * 0.3, paint);
}

function house(x, y, s) {
  let left = x - s * 0.62, right = x + s * 0.62, top = y - s * 0.62;
  fill(lit(0xFFA85A40)); // Baca
  c.drawRect(x + s * 0.3, y - s * 1.2, x + s * 0.45, y - s * 0.8, paint);
  down(top, y, lit(0xFFFFF6E3), lit(0xFFEBD9B8));
  c.drawRect(left, top, right, y, paint);
  path.reset();
  path.moveTo(left - s * 0.14, top + s * 0.03);
  path.lineTo(x - s * 0.34, y - s * 1.12);
  path.lineTo(x + s * 0.34, y - s * 1.12);
  path.lineTo(right + s * 0.14, top + s * 0.03);
  path.close();
  down(y - s * 1.12, top, lit(0xFFE0694A), lit(0xFFB9472F));
  c.drawPath(path, paint);
  let glass = mood === NIGHT || mood === EVENING ? 0xFFFFD873 : 0xFFA9D8EE;
  for (let side = -1; side <= 1; side += 2) {
    let wx = x + side * s * 0.38, wy = y - s * 0.36, r = s * 0.115;
    if (mood === NIGHT) glow(wx, wy, s * 0.42, 0x66FFD873);
    fill(lit(0xFFFFFFFF));
    c.drawRect(wx - r * 1.25, wy - r * 1.25, wx + r * 1.25, wy + r * 1.25, paint);
    fill(glass);
    c.drawRect(wx - r, wy - r, wx + r, wy + r, paint);
    line(lit(0xFFFFFFFF), s * 0.025);
    c.drawLine(wx, wy - r, wx, wy + r, paint);
    c.drawLine(wx - r, wy, wx + r, wy, paint);
  }
  fill(lit(0xFF8A5636));
  c.drawRoundRect(x - s * 0.12, y - s * 0.42, x + s * 0.12, y + s * 0.02, s * 0.1, s * 0.1, paint);
  fill(0xFFFFD873);
  c.drawCircle(x + s * 0.06, y - s * 0.18, s * 0.018, paint);
  bush(left, y + s * 0.02, s * 0.13);
  bush(right, y + s * 0.02, s * 0.13);
}

export function balloon(c, paint, x, y, r, mood) {
  paint.gecis = null;
  paint.cizgi = false;
  let tones = [0xFFE8503A, 0xFFFFC94A, 0xFFE8503A, 0xFFFFC94A, 0xFFE8503A];
  let half = [1, 0.72, 0.36];
  paint.isik = isik(mood);
  paint.renk = 0xFF6B4A34;
  paint.kalin = r * 0.05;
  c.drawLine(x - r * 0.42, y + r * 0.85, x - r * 0.17, y + r * 1.5, paint);
  c.drawLine(x + r * 0.42, y + r * 0.85, x + r * 0.17, y + r * 1.5, paint);
  for (let i = 0; i < 3; i++) {
    paint.renk = tones[i];
    let p = new Path();
    p.moveTo(x - r * 0.3 * half[i], y + r * 1.12);
    p.cubicTo(x - r * 0.6 * half[i], y + r * 0.75, x - r * half[i], y + r * 0.45, x - r * half[i], y);
    p.cubicTo(x - r * half[i], y - r * 1.33, x + r * half[i], y - r * 1.33, x + r * half[i], y);
    p.cubicTo(x + r * half[i], y + r * 0.45, x + r * 0.6 * half[i], y + r * 0.75, x + r * 0.3 * half[i], y + r * 1.12);
    p.close();
    c.drawPath(p, paint);
  }
  paint.renk = 0xFF9A6B45;
  c.drawRoundRect(x - r * 0.24, y + r * 1.45, x + r * 0.24, y + r * 1.8, r * 0.08, r * 0.08, paint);
  paint.isik = null;
}
