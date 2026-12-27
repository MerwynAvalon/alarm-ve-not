// Her temanın arka plan çizimi (Backdrop.java). Yalnız arka plan ile vurgu renginin üç karışımı kullanılır; yazıların
// okunurluğu en koyusuna göre hesaplandı.
const SOLUK = 0.05, ORTA = 0.09, KOYU = 0.13, EN = 360;

/** @param tema tema.js'teki RENKLER sırası */
export function desenCiz(c, w, h, tema, arka, vurgu) {
  // Telefon ekranı boyundaki çizim yan yana, bir düz bir ters döşenir; ek yerleri böyle belli olmaz.
  const u = h / 640, y = h / u, adet = Math.ceil(w / u / EN);
  const parca = r => [1, 3, 5].map(i => parseInt(r.slice(i, i + 2), 16)), [a, b] = [parca(arka), parca(vurgu)];
  const ton = p => { c.fillStyle = c.strokeStyle = p ? `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * p))})` : arka; };
  const dose = is => {
    for (let i = 0; i < adet; i++) {
      c.save();
      c.translate(i % 2 ? (i + 1) * EN : i * EN, 0);
      if (i % 2) c.scale(-1, 1);
      c.beginPath();
      c.rect(0, 0, EN, y);
      c.clip();
      is(rastgele(7 + i), i);
      c.restore();
    }
  };
  c.save();
  c.scale(u, u);
  ton(0);
  c.fillRect(0, 0, w / u, y);
  c.lineCap = 'round';
  [gunBatimi, dalgalar, yapraklar, kabarciklar, gece, cicekler, daglar, narlar][tema]({c, y, w: w / u, adet, ton, dose});
  c.restore();
}

/** Her çizimde aynı sayıları verir: pencere büyürken şekiller oynamasın. */
function rastgele(s) {
  return () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function daire(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fill();
}
const elips = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI); c.fill(); };
function yerinde(c, x, y, derece, is) {
  c.save();
  c.translate(x, y);
  c.rotate(derece * Math.PI / 180);
  is();
  c.restore();
}

/** Alttan dolan dalgalı katman. */
function katman({c, w, y, ton}, ust, salinim, boy, kayma, p) {
  c.beginPath();
  c.moveTo(0, y);
  for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, ust + salinim * Math.sin((x + kayma) * 2 * Math.PI / boy));
  c.lineTo(w + 6, y);
  ton(p);
  c.fill();
}

function dalgalar(o) {
  const {c, y, ton, dose} = o;
  dose(r => {
    c.lineWidth = 3;
    ton(ORTA);
    for (let ust = 70; ust < y * 0.62; ust += 92) {
      const x = r() * 220;
      for (let k = 0; k < 2; k++) {
        c.beginPath();
        c.moveTo(x + k * 14, ust + k * 13);
        for (let i = 0; i < 6; i++) c.quadraticCurveTo(x + k * 14 + 22 * i + 11, ust + k * 13 + (i % 2 ? 13 : -13), x + k * 14 + 22 * (i + 1), ust + k * 13);
        c.stroke();
      }
    }
  });
  katman(o, y * 0.72, 12, 260, 0, SOLUK);
  katman(o, y * 0.80, 14, 210, 90, ORTA);
  katman(o, y * 0.89, 12, 240, 170, KOYU);
}

/** Bir dal: iki yanında karşılıklı yapraklar. */
function dal({c, ton}, x, y, derece, cift, boy, p) {
  yerinde(c, x, y, derece, () => {
    c.scale(boy, boy);
    ton(p);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -cift * 30 - 6);
    c.stroke();
    for (let i = 0; i <= cift; i++) {
      const uzun = 46 - 3.5 * i;
      for (const yan of [-1, 1]) yerinde(c, 0, -30 * i, i === cift ? 0 : yan * 52, () => {
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(-uzun * 0.36, -uzun * 0.55, 0, -uzun);
        c.quadraticCurveTo(uzun * 0.36, -uzun * 0.55, 0, 0);
        c.fill();
      });
    }
  });
}

function yapraklar(o) {
  const {y} = o;
  o.dose(() => {
    dal(o, 372, 190, -48, 5, 1, SOLUK);
    dal(o, -14, y * 0.52, 52, 4, 0.9, SOLUK);
    dal(o, 330, y + 6, -24, 7, 1.25, KOYU);
    dal(o, 240, y + 10, -46, 5, 1, ORTA);
    dal(o, 10, y + 8, 22, 5, 1.1, ORTA);
  });
}

function kabarciklar(o) {
  const {c, y, ton, dose} = o;
  dose(r => {
    for (let ust = 60; ust < y * 0.86; ust += 74) {
      const x = 40 + r() * 280, boy = 8 + r() * 24;
      ton(r() < 0.5 ? SOLUK : ORTA);
      daire(c, x, ust, boy);
      ton(0);
      daire(c, x - boy * 0.35, ust - boy * 0.35, boy * 0.2);
    }
  });
  katman(o, y * 0.90, 9, 300, 40, SOLUK);
  dose(() => {
    for (let i = 0; i < 5; i++) { // Yosunlar.
      const x = 22 + i * 13 + (i > 2 ? 235 : 0), uzun = 70 + 34 * (i * 7 % 3);
      c.lineWidth = 8;
      ton(i % 2 ? ORTA : KOYU);
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k * 24 < uzun; k++) c.quadraticCurveTo(x + (k % 2 ? -12 : 12), y - 24 * k - 12, x, y - 24 * (k + 1));
      c.stroke();
    }
  });
  katman(o, y * 0.965, 7, 220, 0, KOYU);
}

function gece(o) {
  const {c, y, ton, dose, adet} = o;
  dose((r, i) => {
    for (let ust = 40; ust < y * 0.74; ust += 46) {
      const x = 12 + r() * 336, b = 4 + r() * 8;
      if (i === adet - 1 && ust > 60 && ust < 180) continue; // Hilalin yeri.
      ton(r() < 0.33 ? KOYU : ORTA);
      c.beginPath();
      c.moveTo(x, ust - b);
      for (const [dx, dy] of [[b, 0], [0, b], [-b, 0], [0, -b]]) c.quadraticCurveTo(x, ust, x + dx, ust + dy);
      c.fill();
    }
  });
  const x = o.w - 90, r = 34;
  ton(KOYU);
  daire(c, x, 118, r);
  ton(0);
  daire(c, x + 15, 109, r * 0.86);
  katman(o, y * 0.84, 16, 420, 40, SOLUK);
  katman(o, y * 0.91, 14, 330, 200, ORTA);
  katman(o, y * 0.97, 8, 260, 90, KOYU);
}

function cicek({c, ton}, x, y, r, donus) {
  yerinde(c, x, y, donus, () => {
    ton(KOYU);
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-r * 0.75, -r * 0.45, -r * 0.5, -r * 1.05, -r * 0.1, -r);
      c.lineTo(0, -r * 0.86);
      c.lineTo(r * 0.1, -r);
      c.bezierCurveTo(r * 0.5, -r * 1.05, r * 0.75, -r * 0.45, 0, 0);
      c.fill();
      c.rotate(0.4 * Math.PI);
    }
    ton(0);
    daire(c, 0, 0, r * 0.16);
  });
}

function cicekler(o) {
  const {c, y, ton} = o;
  o.dose(r => {
    ton(ORTA);
    c.lineWidth = 5;
    c.beginPath(); // Yukarıdan sarkan dal.
    c.moveTo(370, 40);
    c.quadraticCurveTo(300, 70, 262, 150);
    c.moveTo(318, 72);
    c.quadraticCurveTo(312, 130, 330, 190);
    c.moveTo(-10, y - 40); // Alttan uzanan dal.
    c.quadraticCurveTo(80, y - 90, 190, y - 74);
    c.moveTo(70, y - 74);
    c.quadraticCurveTo(90, y - 130, 76, y - 176);
    c.stroke();
    for (const [x, ust, b] of [[262, 152, 26], [300, 92, 22], [330, 192, 24], [344, 60, 20], [318, 140, 17]]) cicek(o, x, ust, b, x);
    for (const [x, alt, b] of [[192, 74, 28], [76, 178, 25], [120, 88, 24], [84, 122, 18], [24, 58, 26], [156, 62, 16]]) cicek(o, x, y - alt, b, x);
    ton(SOLUK);
    for (let ust = 230; ust < y - 200; ust += 58) yerinde(c, 20 + r() * 320, ust, r() * 360, () => elips(c, 0, 0, 9, 5)); // Düşen yapraklar.
  });
}

function gunBatimi(o) {
  const {c, y, w, ton} = o, x = w / 2, ufuk = y * 0.80;
  for (const [r, p] of [[210, SOLUK], [148, ORTA], [90, KOYU]]) {
    ton(p);
    daire(c, x, ufuk, r);
  }
  ton(0);
  c.fillRect(0, ufuk, w, y);
  c.lineWidth = 6;
  [[0, 150, KOYU], [-24, 96, ORTA], [18, 112, KOYU], [-6, 66, ORTA], [14, 44, SOLUK]].forEach(([kay, yari, p], i) => { // Suya vuran ışık.
    ton(p);
    c.beginPath();
    c.moveTo(x + kay - yari, ufuk + 16 + 22 * i);
    c.lineTo(x + kay + yari, ufuk + 16 + 22 * i);
    c.stroke();
  });
  o.dose(() => {
    ton(ORTA);
    c.lineWidth = 3;
    for (const [bx, oran, b] of [[70, 0.20, 13], [104, 0.23, 10], [262, 0.13, 12], [292, 0.36, 9], [60, 0.44, 10]]) {
      const by = y * oran;
      c.beginPath();
      c.moveTo(bx - b, by - b * 0.5);
      c.quadraticCurveTo(bx - b * 0.3, by - b * 0.7, bx, by);
      c.quadraticCurveTo(bx + b * 0.3, by - b * 0.7, bx + b, by - b * 0.5);
      c.stroke();
    }
  });
}

function daglar({c, y, ton, dose}) {
  const sirt = (p, taban, ...tepe) => {
    c.beginPath();
    c.moveTo(0, y);
    for (let i = 0; i < tepe.length; i += 2) c.lineTo(tepe[i], y * taban - tepe[i + 1]);
    c.lineTo(EN, y);
    ton(p);
    c.fill();
  };
  dose(() => {
    ton(SOLUK);
    for (const [x, oran] of [[70, 0.14], [270, 0.24], [110, 0.40]]) { // Bulutlar.
      const ust = y * oran;
      c.beginPath();
      c.roundRect(x - 46, ust - 9, 92, 20, 10);
      c.fill();
      daire(c, x - 12, ust - 10, 18);
      daire(c, x + 14, ust - 7, 13);
    }
    sirt(SOLUK, 0.86, 0, 60, 60, 130, 104, 86, 168, 176, 236, 96, 292, 150, 360, 70);
    sirt(ORTA, 0.92, 0, 24, 48, 70, 96, 34, 214, 138, 300, 50, 330, 78, 360, 44);
    sirt(KOYU, 0.98, 0, 70, 82, 108, 170, 34, 250, 74, 316, 40, 360, 88);
  });
}

function nar({c, ton}, x, y, r, donus, p) {
  yerinde(c, x, y, donus, () => {
    ton(p);
    daire(c, 0, 0, r);
    c.beginPath(); // Tacı.
    [[-0.24, -0.9], [-0.36, -1.36], [-0.13, -1.16], [0, -1.42], [0.13, -1.16], [0.36, -1.36], [0.24, -0.9]].forEach(([a, b]) => c.lineTo(a * r, b * r));
    c.fill();
    ton(0); // Kesiti ve taneleri.
    daire(c, 0, r * 0.08, r * 0.68);
    ton(p);
    c.translate(0, r * 0.08);
    daire(c, 0, 0, r * 0.11);
    for (let i = 0; i < 6; i++) {
      elips(c, 0, -r * 0.4, r * 0.11, r * 0.16);
      c.rotate(Math.PI / 3);
    }
  });
}

function narlar(o) {
  const {y} = o;
  o.dose(() => {
    dal(o, 372, 78, -100, 3, 0.8, SOLUK);
    nar(o, 306, 150, 34, 18, ORTA);
    dal(o, -10, y * 0.46, 70, 3, 0.7, SOLUK);
    nar(o, 58, y * 0.55, 24, -14, SOLUK);
    dal(o, 366, y * 0.80, -62, 4, 0.9, ORTA);
    dal(o, 70, y + 4, 34, 4, 0.9, ORTA);
    nar(o, 292, y - 92, 56, 12, KOYU);
    nar(o, 62, y - 66, 40, -16, KOYU);
  });
}
