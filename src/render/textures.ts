import * as THREE from 'three';

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, rand: () => number) => void, repeat = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, rng(w * 31 + h));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function speckle(g: CanvasRenderingContext2D, rand: () => number, w: number, h: number, base: [number, number, number], spread: number, n: number) {
  g.fillStyle = `rgb(${base.join(',')})`;
  g.fillRect(0, 0, w, h);
  // large soft blotches (patching / wear)
  for (let i = 0; i < 18; i++) {
    const v = (rand() - 0.5) * spread * 0.6;
    g.fillStyle = `rgba(${base.map((c) => Math.round(c + v)).join(',')},0.35)`;
    g.beginPath();
    g.ellipse(rand() * w, rand() * h, 20 + rand() * 60, 20 + rand() * 60, rand() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // aggregate grain
  for (let i = 0; i < n; i++) {
    const v = (rand() - 0.5) * spread;
    g.fillStyle = `rgb(${base.map((c) => Math.round(c + v)).join(',')})`;
    g.fillRect(rand() * w, rand() * h, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
}

/** One 8 m road tile: u = across (0..1), v = along. Edge lines + dashed centre line baked in. */
export function roadTexture(): THREE.CanvasTexture {
  return canvasTex(256, 512, (g, rand) => {
    speckle(g, rand, 256, 512, [62, 62, 66], 40, 9000);
    // tyre-polished lanes, slightly darker
    g.fillStyle = 'rgba(30,30,34,0.18)';
    for (const x of [0.22, 0.36, 0.64, 0.78]) g.fillRect(x * 256 - 10, 0, 20, 512);
    g.fillStyle = 'rgba(235,235,225,0.92)';
    g.fillRect(256 * 0.04, 0, 5, 512);
    g.fillRect(256 * 0.96 - 5, 0, 5, 512);
    g.fillRect(128 - 3, 0, 6, 190); // 3 m dash, 5 m gap
  });
}

export function asphaltTexture(): THREE.CanvasTexture {
  return canvasTex(512, 512, (g, rand) => speckle(g, rand, 512, 512, [74, 74, 78], 36, 16000));
}

export function grassTexture(): THREE.CanvasTexture {
  return canvasTex(512, 512, (g, rand) => {
    speckle(g, rand, 512, 512, [78, 92, 52], 46, 20000);
  });
}

/** Soft round puff for tyre smoke. */
export function puffTexture(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  }, false);
}

/** 藤原とうふ店（自家用） door lettering, transparent background. */
export function tofuDecal(): THREE.CanvasTexture {
  return canvasTex(512, 64, (g) => {
    g.fillStyle = '#111';
    g.textBaseline = 'middle';
    g.font = 'bold 46px "Hiragino Mincho ProN", "Yu Mincho", serif';
    g.fillText('藤原とうふ店', 8, 34);
    g.font = 'bold 30px "Hiragino Mincho ProN", "Yu Mincho", serif';
    g.fillText('（自家用）', 312, 37);
  }, false);
}
