// Telefondaki bahçe çizimleri (FlowerArt, GardenScene, MedalView) burada da aynı satırlarla çalışsın diye Android tuvalinin küçük bir karşılığı.
const kanal = (r, k) => r >>> k & 255;
const css = r => `rgba(${kanal(r, 16)},${kanal(r, 8)},${kanal(r, 0)},${kanal(r, 24) / 255})`;
/** Günün ışığı: iki rengin çarpımı. */
const isikta = (r, isik) => {
  if (isik === null) return r;
  let c = r & 0xFF000000;
  for (let k = 0; k < 24; k += 8) c |= kanal(r, k) * kanal(isik, k) / 255 << k;
  return c;
};

export class Path {
  reset() { this.p = new Path2D(); this.kesik = null; }
  constructor() { this.reset(); }
  moveTo(x, y) { this.p.moveTo(x, y); }
  lineTo(x, y) { this.p.lineTo(x, y); }
  quadTo(a, b, x, y) { this.p.quadraticCurveTo(a, b, x, y); }
  cubicTo(a, b, c, d, x, y) { this.p.bezierCurveTo(a, b, c, d, x, y); }
  close() { this.p.closePath(); }
  addCircle(x, y, r) { this.p.arc(x, y, r, 0, 2 * Math.PI); }
  /** Bu yoldan başka bir yol çıkarılır. */
  cikar(baska) { this.kesik = baska; }
}

/** Boya: düz renk ya da geçiş; dolu ya da çizgi. */
export class Paint {
  constructor() { this.renk = 0xFF000000; this.gecis = null; this.cizgi = false; this.kalin = 1; this.uc = 'butt'; this.isik = null; }
}
export const duz = (ustY, altY, ust, alt) => ({tur: 'duz', n: [0, ustY, 0, altY], renkler: [ust, alt], yerler: [0, 1]});
export const yatay = (solX, sagX, sol, sag) => ({tur: 'duz', n: [solX, 0, sagX, 0], renkler: [sol, sag], yerler: [0, 1]});
export const yuvarlak = (x, y, r, ic, dis) => ({tur: 'yuvarlak', n: [x, y, 0, x, y, r], renkler: [ic, dis], yerler: [0, 1]});

export class Canvas {
  constructor(ctx) { this.x = ctx; }
  save() { this.x.save(); }
  restore() { this.x.restore(); }
  translate(x, y) { this.x.translate(x, y); }
  scale(x, y) { this.x.scale(x, y); }
  rotate(derece, x = 0, y = 0) { this.x.translate(x, y); this.x.rotate(derece * Math.PI / 180); this.x.translate(-x, -y); }
  boya(p) {
    if (!p.gecis) return css(isikta(p.renk, p.isik));
    const {tur, n, renkler, yerler} = p.gecis, g = tur === 'duz' ? this.x.createLinearGradient(...n) : this.x.createRadialGradient(...n);
    renkler.forEach((r, i) => g.addColorStop(yerler[i], css(r)));
    return g;
  }
  bas(yol, p) {
    const x = this.x;
    if (!p.cizgi) {
      x.fillStyle = this.boya(p);
      x.fill(yol);
      return;
    }
    this.cek(yol, p);
  }
  cek(yol, p) {
    const x = this.x;
    x.strokeStyle = this.boya(p);
    x.lineWidth = p.kalin;
    x.lineCap = p.uc;
    x.lineJoin = p.uc === 'round' ? 'round' : 'miter';
    x.stroke(yol);
  }
  drawPath(path, p) {
    if (!path.kesik) return this.bas(path.p, p);
    const x = this.x, dis = new Path2D();
    dis.rect(-1e5, -1e5, 2e5, 2e5);
    dis.addPath(path.kesik.p);
    x.save();
    x.clip(dis, 'evenodd');
    this.bas(path.p, p);
    x.restore();
  }
  clipPath(path) { this.x.clip(path.p); }
  drawOval(l, t, r, b, p) { const y = new Path2D(); y.ellipse((l + r) / 2, (t + b) / 2, Math.abs(r - l) / 2, Math.abs(b - t) / 2, 0, 0, 2 * Math.PI); this.bas(y, p); }
  drawCircle(x, y, r, p) { const d = new Path2D(); d.arc(x, y, Math.max(0, r), 0, 2 * Math.PI); this.bas(d, p); }
  drawRect(l, t, r, b, p) { const y = new Path2D(); y.rect(l, t, r - l, b - t); this.bas(y, p); }
  drawRoundRect(l, t, r, b, k, _, p) { const y = new Path2D(); y.roundRect(l, t, r - l, b - t, k); this.bas(y, p); }
  drawLine(a, b, c, d, p) { const y = new Path2D(); y.moveTo(a, b); y.lineTo(c, d); this.cek(y, p); }
  drawArc(l, t, r, b, bas, don, ortali, p) {
    const y = new Path2D(), x = (l + r) / 2, o = (t + b) / 2, a = bas * Math.PI / 180;
    if (ortali) y.moveTo(x, o);
    y.ellipse(x, o, (r - l) / 2, (b - t) / 2, 0, a, a + don * Math.PI / 180, don < 0);
    if (ortali) y.closePath();
    this.bas(y, p);
  }
}

export function resimAc(en, boy) {
  const t = document.createElement('canvas');
  t.width = Math.max(1, Math.round(en));
  t.height = Math.max(1, Math.round(boy));
  return t;
}
export const tuvali = resim => new Canvas(resim.getContext('2d'));

/** Resmin o ışıktaki hâli (ışık null ise kendisi). */
export function isikli(resim, isik) {
  if (isik === null) return resim;
  const t = resimAc(resim.width, resim.height), x = t.getContext('2d');
  x.drawImage(resim, 0, 0);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = css(isik);
  x.fillRect(0, 0, t.width, t.height);
  x.globalCompositeOperation = 'destination-in'; // Çarpma, boş yerleri de boyar.
  x.drawImage(resim, 0, 0);
  return t;
}
/** Resmin tek renk gölgesi. */
export function golgesi(resim, renk) {
  const t = resimAc(resim.width, resim.height), x = t.getContext('2d');
  x.drawImage(resim, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = css(renk);
  x.fillRect(0, 0, t.width, t.height);
  return t;
}

/** java.util.Random: otlar ve yıldızlar telefondakiyle aynı yerde dursun. */
export class Random {
  constructor(tohum) { this.s = (BigInt(tohum) ^ 0x5DEECE66Dn) & (1n << 48n) - 1n; }
  next(bit) {
    this.s = this.s * 0x5DEECE66Dn + 0xBn & (1n << 48n) - 1n;
    return Number(BigInt.asIntN(32, this.s >> BigInt(48 - bit)));
  }
  nextFloat() { return this.next(24) / (1 << 24); }
  nextInt(n) {
    if ((n & -n) === n) return Number(BigInt(n) * BigInt(this.next(31)) >> 31n);
    let b, v;
    do { b = this.next(31); v = b % n; } while (b - v + (n - 1) > 0x7FFFFFFF);
    return v;
  }
}
/** '#RRGGBB' → 0xFFRRGGBB */
export const renkten = s => 0xFF000000 | parseInt(s.slice(1), 16);
