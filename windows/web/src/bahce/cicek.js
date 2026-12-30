// Bahçedeki on iki çiçeğin çizimi (FlowerArt.java), CICEKLER ile aynı sırada. Çiçek 100 birim boyundadır: kökü (0, 0), yukarısı eksi y.
import {Path, Paint, duz, yuvarlak, resimAc, tuvali} from './tuval.js';

export const KINDS = 12, WIDE = 84, HIGH = 116, UNDER = 8;
const GREEN = 0xFF4C9A45, DEEP = 0xFF2F7237, LIGHT = 0xFF8CCB63;
/** Tomurcuğun rengi. */
const BUDS = [0xFFFFFFFF, 0xFFE8433F, 0xFFE23B2C, 0xFF9A7BDA, 0xFFD42F62, 0xFFFFC21A, 0xFF7B4FCF, 0xFFF9C6DC,
        0xFF5B82E8, 0xFFF26A93, 0xFFF2527D, 0xFFF7A8C4];

let c;
const paint = new Paint(), path = new Path();

/** @param tall 100 birimin piksel karşılığı */
function resim(tall, ciz) {
  const b = resimAc(WIDE * tall / 100, HIGH * tall / 100);
  c = tuvali(b);
  c.scale(tall / 100, tall / 100);
  c.translate(WIDE / 2, HIGH - UNDER);
  ciz();
  return b;
}
/** Açmış çiçek. */
export const bloom = (kind, tall) => resim(tall, () => flower(kind % KINDS));
/** Tohum, filiz, tomurcuk. @param progress 0 ile 1 arasında */
export const growing = (kind, progress, tall) => resim(tall, () => young(kind % KINDS, progress));

// Boya

export function mix(a, b, part) {
  let out = 0;
  for (let shift = 0; shift < 32; shift += 8) {
    let from = a >>> shift & 255, to = b >>> shift & 255;
    out |= Math.round(from + (to - from) * part) << shift;
  }
  return out;
}

function dark(color, part) {
  return mix(color, 0xFF2A1030, part);
}

function pale(color, part) {
  return mix(color, 0xFFFFFFFF, part);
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

function round(x, y, r, inner, outer) {
  fill(0xFFFFFFFF);
  paint.gecis = yuvarlak(x, y, r, inner, outer);
}

// Ortak parçalar

/** Kökten (x, y) noktasına hafif eğri sap. */
function stem(x, y, bend, width) {
  path.reset();
  path.moveTo(0, 2);
  path.quadTo(bend, y * 0.5, x, y);
  line(DEEP, width);
  c.drawPath(path, paint);
  c.save();
  c.translate(-width * 0.18, 0);
  line(GREEN, width * 0.55);
  c.drawPath(path, paint);
  c.restore();
}

/** Damarlı yaprak. @param angle 0 yukarı, artısı sağa */
function leaf(x, y, length, wide, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  path.reset();
  path.moveTo(0, 0);
  path.cubicTo(-wide, -length * 0.25, -wide * 0.8, -length * 0.75, 0, -length);
  path.cubicTo(wide * 0.8, -length * 0.75, wide, -length * 0.25, 0, 0);
  down(-length, 0, LIGHT, DEEP);
  c.drawPath(path, paint);
  path.reset();
  path.moveTo(0, 0);
  path.cubicTo(wide, -length * 0.25, wide * 0.8, -length * 0.75, 0, -length);
  path.close();
  fill(0x22103A18);
  c.drawPath(path, paint);
  line(0x66E4F7C8, 0.7);
  c.drawLine(0, -length * 0.08, 0, -length * 0.86, paint);
  c.restore();
}

/** Yuvarlak, kenarı dalgalı yaprak. */
function roundLeaf(x, y, r, color) {
  round(x, y + r * 0.3, r * 1.2, pale(color, 0.25), dark(color, 0.18));
  for (let i = 0; i < 7; i++) {
    let a = Math.PI * 2 * i / 7;
    c.drawCircle(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.5, r * 0.45, paint);
  }
  c.drawCircle(x, y, r * 0.7, paint);
}

/** Yukarı bakan taçyaprağın yolu. @param tip ucunun genişliği: 0 sivri, 1 yuvarlak */
function petal(length, wide, tip) {
  path.reset();
  path.moveTo(0, 0);
  path.cubicTo(-wide * 0.6, -length * 0.2, -wide, -length * (0.5 + 0.2 * tip), -wide * tip * 0.55, -length * (1 - 0.06 * tip));
  path.quadTo(0, -length * (1 + 0.05 * tip), wide * tip * 0.55, -length * (1 - 0.06 * tip));
  path.cubicTo(wide, -length * (0.5 + 0.2 * tip), wide * 0.6, -length * 0.2, 0, 0);
  path.close();
}

/** Aynı taçyapraktan bir halka. */
function ring(count, turn, length, wide, tip, inner, outer, edge) {
  for (let i = 0; i < count; i++) {
    c.save();
    c.rotate(turn + 360 * i / count);
    petal(length, wide, tip);
    down(-length, 0, outer, inner);
    c.drawPath(path, paint);
    line(edge, 0.5);
    c.drawPath(path, paint);
    c.restore();
  }
}

// Çiçekler

function flower(kind) {
  if (kind === 0) daisy();
  else if (kind === 1) tulip();
  else if (kind === 2) poppy();
  else if (kind === 3) lavender();
  else if (kind === 4) rose();
  else if (kind === 5) sunflower();
  else if (kind === 6) violet();
  else if (kind === 7) lily();
  else if (kind === 8) hyacinth();
  else if (kind === 9) carnation();
  else if (kind === 10) geranium();
  else peony();
}

/** Çiçeğin başını yerine koyar; hafif yandan görünsün diye basıktır. */
function head(x, y, angle, flat) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(1, flat);
}

function daisyHead(x, y, size, angle) {
  head(x, y, angle, 0.92);
  c.scale(size, size);
  ring(13, 14, 20, 3.6, 0.9, 0xFFC9D3E6, 0xFFF1F4FB, 0x22607090);
  ring(13, 0, 19, 3.6, 0.9, 0xFFDCE3F0, 0xFFFFFFFF, 0x22607090);
  round(-1.5, -2, 8.5, 0xFFFFE16A, 0xFFEE9A12);
  c.drawCircle(0, 0, 6.6, paint);
  fill(0x66C46A00);
  for (let i = 0; i < 16; i++) {
    let a = i * 2.4;
    let r = 1.45 * Math.sqrt(i);
    c.drawCircle(Math.cos(a) * r, Math.sin(a) * r, 0.55, paint);
  }
  c.restore();
}

function daisy() {
  c.save();
  c.rotate(-20);
  stem(0, -52, -4, 2.4);
  c.restore();
  stem(5, -80, 6, 2.8);
  leaf(1, -6, 28, 5, -58);
  leaf(2, -10, 28, 5, 52);
  leaf(4, -32, 20, 4, 40);
  daisyHead(-18, -50, 0.68, -18);
  daisyHead(5, -82, 1.02, 8);
}

function tulip() {
  stem(0, -66, 4, 3.4);
  leaf(0, 0, 56, 8, -20);
  leaf(1, 0, 48, 8, 24);
  head(0, -64, 3, 1);
  let color = 0xFFE8433F;
  c.save();
  for (let side = -1; side <= 1; side += 2) { // Arkadakiler
    c.save();
    c.rotate(side * 9);
    petal(33, 10, 0.25);
    down(-33, 0, dark(color, 0.1), dark(color, 0.35));
    c.drawPath(path, paint);
    c.restore();
  }
  for (let side = -1; side <= 1; side += 2) {
    path.reset();
    path.moveTo(0, 1);
    path.cubicTo(side * 19, 1, side * 17, -18, side * 13, -33);
    path.cubicTo(side * 7, -27, side * 1, -20, 0, 1);
    down(-33, 0, pale(color, 0.22), dark(color, 0.12));
    c.drawPath(path, paint);
  }
  petal(30, 11, 0.35);
  down(-30, 0, pale(color, 0.36), color);
  c.drawPath(path, paint);
  line(0x44FFFFFF, 1);
  c.drawLine(-3, -7, -3.6, -21, paint);
  line(0x337A0A1E, 0.8);
  c.drawLine(0, -4, 0, -24, paint);
  c.restore();
  c.restore();
}

function poppy() {
  path.reset(); // Yanda boynu bükük bir tomurcuk.
  path.moveTo(0, 0);
  path.cubicTo(-10, -24, -26, -60, -25, -44);
  line(DEEP, 1.8);
  c.drawPath(path, paint);
  down(-45, -33, LIGHT, DEEP);
  c.drawOval(-28.5, -45, -21.5, -33, paint);
  stem(4, -78, -7, 2.4);
  for (let i = 0; i < 3; i++) {
    leaf(0, -4 - 5 * i, 24 - 3 * i, 4, -62 + 12 * i);
    leaf(0, -6 - 5 * i, 24 - 3 * i, 4, 60 - 12 * i);
  }
  head(4, -80, 6, 0.86);
  let color = 0xFFE8361F;
  for (let i = 0; i < 5; i++) {
    c.save();
    c.rotate(i * 144 + 20);
    path.reset();
    path.moveTo(0, 2);
    path.cubicTo(-19, -3, -18, -19, -11, -21);
    path.quadTo(-7, -24, -3, -21.5);
    path.quadTo(2, -25, 6, -21.5);
    path.quadTo(12, -23, 14, -17);
    path.cubicTo(18, -9, 11, -1, 0, 2);
    down(-23, 1, pale(color, 0.2), dark(color, 0.22));
    c.drawPath(path, paint);
    line(0x2E6A0010, 0.6);
    c.drawPath(path, paint);
    c.drawLine(-3, -8, -6, -18, paint);
    c.drawLine(3, -8, 6, -18, paint);
    fill(0xDD2A1020);
    c.drawOval(-3.5, -8.5, 3.5, -2, paint);
    c.restore();
  }
  for (let i = 0; i < 18; i++) {
    let a = Math.PI * 2 * i / 18;
    let x = Math.cos(a), y = Math.sin(a);
    line(0xFF2A1020, 0.5);
    c.drawLine(x * 3, y * 3, x * 7, y * 7, paint);
    fill(0xFF35202E);
    c.drawCircle(x * 7.4, y * 7.4, 0.9, paint);
  }
  round(-1, -1, 5, 0xFFC5D98A, 0xFF5D7A3C);
  c.drawCircle(0, 0, 4, paint);
  line(0x99354A22, 0.6);
  for (let i = 0; i < 4; i++) {
    let a = Math.PI * i / 4;
    c.drawLine(Math.cos(a) * 3, Math.sin(a) * 3, -Math.cos(a) * 3, -Math.sin(a) * 3, paint);
  }
  c.restore();
}

function lavender() {
  for (let i = 0; i < 8; i++) leaf(0, 0, 34 + i % 3 * 4, 2, -49 + 14 * i);
  let angle = [-24, 23, -12, 13, 0], tall = [66, 68, 82, 80, 92];
  for (let s = 0; s < 5; s++) {
    c.save();
    c.rotate(angle[s]);
    stem(0, -tall[s] + 28, 0, 1.6);
    for (let i = 0; i < 9; i++) {
      let y = -tall[s] + 30 - i * 3.9, r = i === 0 ? 2.6 : 3.4 - 0.26 * i;
      let color = mix(0xFF7654C4, 0xFFC3A6F5, i / 8);
      for (let k = 0; k < 3; k++) {
        round((k - 1) * r - 0.6, y - 1, r * 1.3, pale(color, 0.3), color);
        c.drawOval((k - 1) * r * 1.05 - r * 0.75, y - r * 1.05, (k - 1) * r * 1.05 + r * 0.75, y + r, paint);
      }
    }
    c.restore();
  }
}

function rose() {
  stem(0, -72, 5, 3.2);
  fill(DEEP);
  for (let i = 0; i < 3; i++) { // Dikenler
    let y = -16 - 17 * i, side = i % 2 === 0 ? 1 : -1;
    path.reset();
    path.moveTo(2.4, y);
    path.lineTo(2.4 + side * 4.5, y - 2.5);
    path.lineTo(2.4, y - 4);
    c.drawPath(path, paint);
  }
  for (let side = -1; side <= 1; side += 2) {
    let y = side < 0 ? -22 : -34;
    leaf(2, y, 21, 7, side * 62);
    leaf(2 + side * 8, y - 4, 13, 5, side * 20);
    leaf(2 + side * 8, y - 3, 13, 5, side * 108);
  }
  for (let i = -2; i <= 2; i++) leaf(0, -68, 15, 3, i * 38);
  head(0, -80, -4, 0.95);
  let color = 0xFFD62B5E;
  for (let i = 0; i < 5; i++) {
    let a = Math.PI * 2 * i / 5 + 0.3;
    let x = Math.cos(a) * 9, y = Math.sin(a) * 8;
    round(x * 1.3, y * 1.3, 14, pale(color, 0.28), dark(color, 0.12));
    c.drawCircle(x, y, 10.5, paint);
  }
  for (let layer = 0; layer < 4; layer++) { // İç içe sarılan taçyapraklar
    let r = 12.5 - 3 * layer;
    for (let i = 0; i < 3; i++) {
      c.save();
      c.rotate(i * 120 + layer * 47);
      round(0, -r * 1.05, r * 1.7, pale(color, 0.34 - 0.06 * layer), dark(color, 0.12 + 0.1 * layer));
      c.drawOval(-r * 0.92, -r * 1.05, r * 0.92, r * 0.35, paint);
      line(0x40600020, 0.6);
      c.drawArc(-r * 0.92, -r * 1.05, r * 0.92, r * 0.35, 10, 160, false, paint);
      c.restore();
    }
  }
  path.reset();
  for (let i = 0; i < 26; i++) {
    let a = i * 0.42;
    let r = 0.15 * i, x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  line(0x88600020, 0.8);
  c.drawPath(path, paint);
  c.restore();
}

function sunflower() {
  stem(2, -78, -5, 4.2);
  leaf(-1, -20, 30, 11, -62);
  leaf(-1, -32, 28, 10, 60);
  leaf(0, -50, 17, 6, -50);
  head(2, -82, 5, 0.95);
  ring(17, 10, 25, 4, 0.1, 0xFFD97A00, 0xFFFFB300, 0x33905000);
  ring(17, 0, 23, 4, 0.1, 0xFFF59B00, 0xFFFFDC45, 0x33905000);
  round(0, 0, 12, 0xFF3E2413, 0xFF7B4A1E);
  c.drawCircle(0, 0, 11, paint);
  for (let i = 4; i < 70; i++) {
    let a = i * 2.39996;
    let r = 1.24 * Math.sqrt(i);
    fill(i > 40 ? 0xFFC98A34 : 0xFF8A5A2A);
    c.drawCircle(Math.cos(a) * r, Math.sin(a) * r, 0.62, paint);
  }
  c.restore();
}

function violetHead(x, y, size, angle) {
  head(x, y, angle, 1);
  c.scale(size, size);
  for (let side = -1; side <= 1; side += 2) {
    round(side * 6, -11, 12, 0xFF9C74EA, 0xFF4D2A9C);
    c.drawOval(side * 6 - 8, -19, side * 6 + 8, -1, paint);
  }
  for (let side = -1; side <= 1; side += 2) {
    round(side * 3, 0, 14, 0xFFE3D0FF, 0xFF8A5CE0);
    c.drawOval(side * 8 - 8.5, -6.5, side * 8 + 8.5, 7.5, paint);
  }
  round(0, 1, 14, 0xFFFFF0B0, 0xFF7B4FCF);
  c.drawOval(-9.5, -1, 9.5, 15, paint);
  line(0xCC38166F, 0.8);
  for (let i = -2; i <= 2; i++) c.drawLine(i * 0.9, 3, i * 2.3, 8.5 - Math.abs(i), paint);
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 2; i++) c.drawLine(side * 2.5, 0.4 * i, side * 7, -1 + 2.6 * i, paint);
  fill(0xFFFFC928);
  c.drawCircle(0, 1, 2.6, paint);
  c.restore();
}

function violet() {
  let at = [[-21, -36, 0.76, -14], [20, -40, 0.8, 12], [-9, -62, 0.92, -6], [13, -70, 0.78, 10], [2, -32, 0.9, 3]];
  for (const f of at) {
    path.reset();
    path.moveTo(0, 0);
    path.quadTo(f[0] * 0.2, f[1] * 0.7, f[0], f[1]);
    line(DEEP, 2);
    c.drawPath(path, paint);
  }
  roundLeaf(-19, -9, 13, GREEN);
  roundLeaf(20, -10, 13, GREEN);
  roundLeaf(-3, -11, 13, 0xFF5CA84E);
  for (const f of at) violetHead(f[0], f[1], f[2], f[3]);
}

function lily() {
  stem(0, -74, -4, 2.8);
  for (let i = 0; i < 5; i++) leaf(-1, -8 - 11 * i, 25 - 2 * i, 4, (i % 2 === 0 ? -1 : 1) * (58 - 3 * i));
  c.save(); // Açılmamış ikinci çiçek
  c.translate(-1, -52);
  c.rotate(34);
  petal(25, 5, 0.2);
  down(-25, 0, 0xFFFBD3E4, 0xFF9CC47A);
  c.drawPath(path, paint);
  c.restore();
  head(-3, -82, -6, 0.9);
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate(i * 120 + (i > 2 ? 60 : 0));
    petal(i > 2 ? 25 : 26, i > 2 ? 9.5 : 7, 0.08);
    down(-26, 0, 0xFFFFF4F9, 0xFFEF86B4);
    c.drawPath(path, paint);
    line(0x33B03070, 0.5);
    c.drawPath(path, paint);
    line(0x99E0609A, 1.1);
    c.drawLine(0, -5, 0, -19, paint);
    fill(0xB3B8286A);
    for (let k = 0; k < 6; k++) c.drawCircle((k % 2 === 0 ? -1 : 1) * (1.8 + k % 3 * 0.7), -6 - 1.9 * k, 0.55, paint);
    c.restore();
  }
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate(i * 60 + 28);
    line(0xFFD6E8A8, 0.9);
    c.drawLine(0, 0, 0, -11, paint);
    fill(0xFFC65A12);
    c.drawOval(-2.2, -12.4, 2.2, -10.2, paint);
    c.restore();
  }
  fill(0xFFB9D67A);
  c.drawCircle(0, 0, 2.2, paint);
  c.restore();
}

function hyacinth() {
  for (let i = 0; i < 6; i++) leaf(0, 1, 50 - Math.abs(i * 2 - 5) * 3, 5, -45 + 18 * i);
  stem(0, -50, 0, 5);
  for (let row = 0; row < 10; row++) {
    let y = -32 - row * 6.6, half = 14 * Math.sqrt(1 - Math.pow((row - 2.4) / 7.4, 2));
    let count = row === 9 ? 2 : row > 6 ? 3 : 4;
    for (let i = 0; i < count; i++) {
      let t = count === 1 ? 0 : 2 * (i + (row % 2 === 0 ? 0 : 0.35)) / (count - 0.65) - 1;
      star(t * half, y + t * t * 3, 5.8, mix(0xFF3F63D2, 0xFF86A6FF, (1 - Math.abs(t)) * 0.7 + 0.03 * row), row * 31 + i * 40);
    }
  }
}

/** Beş yapraklı küçük çiçek. */
function star(x, y, r, color, turn) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  for (let i = 0; i < 5; i++) {
    c.rotate(72);
    petal(r, r * 0.42, 0.7);
    down(-r, 0, pale(color, 0.3), dark(color, 0.12));
    c.drawPath(path, paint);
  }
  fill(pale(color, 0.75));
  c.drawCircle(0, 0, r * 0.2, paint);
  c.restore();
}

function carnation() {
  stem(3, -66, -5, 2.6);
  for (let i = 0; i < 4; i++) {
    let y = -8 - 14 * i;
    leaf(-1, y, 26 - 2 * i, 2.4, -48);
    leaf(-1, y, 26 - 2 * i, 2.4, 48);
  }
  c.save();
  c.translate(3, -62);
  path.reset();
  path.moveTo(-3, 0);
  path.lineTo(-7, -14);
  path.lineTo(7, -14);
  path.lineTo(3, 0);
  path.close();
  down(-14, 0, LIGHT, DEEP);
  c.drawPath(path, paint);
  c.translate(0, -20);
  c.scale(1, 0.86);
  let color = 0xFFF0588A;
  for (let layer = 0; layer < 5; layer++) {
    let count = 11 - layer * 2;
    for (let i = 0; i < count; i++) {
      c.save();
      c.rotate(360 * i / count + layer * 19);
      frill(21 - layer * 3.8, 8 - layer * 0.8, pale(color, 0.46 - 0.05 * layer), dark(color, 0.26 - 0.03 * layer));
      c.restore();
    }
  }
  c.restore();
}

/** Ucu tırtıklı taçyaprak. */
function frill(length, wide, outer, inner) {
  path.reset();
  path.moveTo(0, 0);
  path.lineTo(-wide, -length * 0.8);
  let teeth = 5;
  for (let i = 0; i <= teeth * 2; i++) {
    let t = i / (teeth * 2), arc = Math.sin(Math.PI * t);
    path.lineTo(-wide + 2 * wide * t, -length * (0.82 + 0.13 * arc + (i % 2 === 0 ? 0 : 0.08)));
  }
  path.close();
  down(-length, 0, outer, inner);
  c.drawPath(path, paint);
  line(0x30800038, 0.45);
  c.drawPath(path, paint);
}

function geranium() {
  stem(4, -70, -5, 2.6);
  path.reset();
  path.moveTo(0, 0);
  path.quadTo(-8, -20, -20, -46);
  line(DEEP, 2);
  c.drawPath(path, paint);
  let leafX = [-20, 21, 0, 12], leafY = [-12, -13, -9, -30], leafR = [14, 14, 12, 9];
  for (let i = 0; i < 4; i++) {
    roundLeaf(leafX[i], leafY[i], leafR[i], GREEN);
    line(0x55205A2A, 1.6);
    c.drawCircle(leafX[i], leafY[i], leafR[i] * 0.55, paint);
  }
  cluster(-20, -50, 9, 0.8);
  cluster(4, -78, 16, 1);
}

function cluster(x, y, r, size) {
  round(x, y, r * 1.1, 0xFF7E1030, 0xFFB8285A);
  c.drawCircle(x, y, r * 0.95, paint);
  for (let i = 18; i >= 0; i--) {
    let a = i * 2.4;
    let d = r * Math.sqrt(i / 18);
    star(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, 6.6 * size, mix(0xFFFF6E93, 0xFFE02E5E, i / 18), i * 50);
  }
}

function peony() {
  stem(0, -66, 5, 3.4);
  for (let side = -1; side <= 1; side += 2) {
    let y = side < 0 ? -18 : -28;
    for (let i = 0; i < 3; i++) leaf(1, y, i === 1 ? 32 : 25, 5.5, side * (34 + 26 * i));
  }
  head(0, -78, 3, 0.94);
  let color = 0xFFF48DB4;
  let radius = [16, 12.5, 9, 5.5, 2.5], size = [10.5, 9, 7.4, 5.8, 4.6];
  let count = [9, 8, 7, 5, 3];
  for (let layer = 0; layer < 5; layer++) {
    for (let i = 0; i < count[layer]; i++) {
      c.save();
      c.rotate(360 * i / count[layer] + layer * 23);
      let r = size[layer], y = -radius[layer] + r * 0.4;
      round(0, y - r * 0.7, r * 1.8, pale(color, 0.72 - 0.09 * layer), dark(color, 0.06 + 0.05 * layer));
      path.reset(); // Ucu hafif çentikli
      path.moveTo(0, y + r);
      path.cubicTo(-r * 1.2, y + r * 0.6, -r * 1.15, y - r, -r * 0.35, y - r);
      path.quadTo(0, y - r * 0.7, r * 0.35, y - r);
      path.cubicTo(r * 1.15, y - r, r * 1.2, y + r * 0.6, 0, y + r);
      c.drawPath(path, paint);
      line(0x2EB03068, 0.5);
      c.drawPath(path, paint);
      c.restore();
    }
  }
  c.restore();
}

// Büyüyen bitki

function young(kind, progress) {
  if (progress < 0.08) {
    c.save();
    c.rotate(-18);
    round(-1.5, -4, 7, 0xFFE9C48A, 0xFF9A6A34);
    c.drawOval(-4, -8, 4, 2.5, paint);
    c.restore();
    return;
  }
  let tall = 20 + 54 * progress, grown = Math.min(1, progress / 0.55);
  if (progress < 0.3) {
    stem(1, -tall, 3, 2.8);
    leaf(1, -tall + 1, 13 + 12 * progress, 5, -56);
    leaf(1, -tall + 1, 13 + 12 * progress, 5, 56);
    return;
  }
  stem(1, -tall, 4, 3);
  leaf(1, -tall * 0.22, 26 * grown, 6.5, -56);
  leaf(1, -tall * 0.38, 25 * grown, 6.5, 54);
  leaf(1, -tall * 0.62, 17 * grown, 5, -44);
  if (progress < 0.55) {
    leaf(1, -tall + 2, 14, 4.5, -28);
    leaf(1, -tall + 2, 14, 4.5, 30);
    return;
  }
  let bud = 11 + 13 * (progress - 0.55) / 0.45;
  c.save();
  c.translate(1, -tall + 2);
  let color = BUDS[kind];
  for (let i = -1; i <= 1; i++) {
    c.save();
    c.rotate(i * 11);
    petal(bud * 1.25, bud * 0.42, 0.2);
    down(-bud * 1.25, 0, pale(color, 0.3), dark(color, 0.18));
    c.drawPath(path, paint);
    c.restore();
  }
  for (let i = -1; i <= 1; i++) leaf(0, 1, bud * 0.8, bud * 0.22, i * 26);
  c.restore();
}
