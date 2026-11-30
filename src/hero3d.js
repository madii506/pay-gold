// the hero: a pay envelope opens and the pay comes out. Gold bars, silver bars, dollar and euro notes,
// all in the mark's style: flat toon colour and a dark outline. They orbit the envelope and follow the pointer;
// scrolling pushes the camera in.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const DARK = 0x081626, MID = 0x64a4e6, LIGHT = 0x94ccfc, GOLD = 0xf0c25a, SILVER = 0xd5dde7;
const ease = t => 1 - Math.pow(1 - t, 3), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, v) => { const u = cl((v - a) / (b - a)); return u * u * (3 - 2 * u); };

export function start(canvas, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.add(new THREE.AmbientLight(0xffffff, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-3, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fc8ff, 1.0); rim.position.set(4, 2, -4); scene.add(rim);

  // toon ramp: three flat tones, the sticker look of the mark
  const ramp = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
  const toon = (color, map) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, map: map || null });
  // the outline: the same shape, pushed out along smooth normals, drawn from the back in the dark ink
  const inkMat = w => { const m = new THREE.MeshBasicMaterial({ color: DARK, side: THREE.BackSide }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${w.toFixed(4)};`); }; return m; };
  const hullOf = g => { const h = g.clone(); h.deleteAttribute('uv'); h.deleteAttribute('normal'); const m = mergeVertices(h, 1e-4); m.computeVertexNormals(); return m; };
  const inked = (geo, mat, w = 0.028) => { const g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat)); g.add(new THREE.Mesh(hullOf(geo), inkMat(w))); return g; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

  // ---------------------------------------------------------------- the envelope
  const env = new THREE.Group(); scene.add(env);
  const EW = 2.7, EH = 1.75;
  env.add(inked(new RoundedBoxGeometry(EW, EH, 0.14, 4, 0.07), toon(MID), 0.03));
  // the front pocket: two folds meeting in the middle, drawn as dark lines on a slightly lighter panel
  const pocketShape = new THREE.Shape(); pocketShape.moveTo(-EW / 2 + 0.04, EH / 2 - 0.2); pocketShape.lineTo(0, -0.12); pocketShape.lineTo(EW / 2 - 0.04, EH / 2 - 0.2); pocketShape.lineTo(EW / 2 - 0.04, -EH / 2 + 0.04); pocketShape.lineTo(-EW / 2 + 0.04, -EH / 2 + 0.04); pocketShape.closePath();
  const pocket = new THREE.Mesh(new THREE.ExtrudeGeometry(pocketShape, { depth: 0.02, bevelEnabled: false }), toon(0x6fb0ee)); pocket.position.z = 0.075; env.add(pocket);
  const foldMat = new THREE.LineBasicMaterial({ color: DARK });
  const fold = (pts) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], p[1], 0.1))), foldMat); env.add(l); };
  fold([[-EW / 2 + 0.04, EH / 2 - 0.2], [0, -0.12], [EW / 2 - 0.04, EH / 2 - 0.2]]); fold([[-EW / 2 + 0.1, -EH / 2 + 0.1], [-0.42, 0.18]]); fold([[EW / 2 - 0.1, -EH / 2 + 0.1], [0.42, 0.18]]);
  // the flap, hinged on the top edge; closed it lies over the front, open it stands up behind
  const flapPivot = new THREE.Group(); flapPivot.position.set(0, EH / 2 - 0.02, 0.02); env.add(flapPivot);
  const fs = new THREE.Shape(); fs.moveTo(-EW / 2 + 0.02, 0); fs.lineTo(EW / 2 - 0.02, 0); fs.lineTo(0, -1.05); fs.closePath();
  const flapGeo = new THREE.ExtrudeGeometry(fs, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 });
  const flap = inked(flapGeo, toon(0x5a9adb), 0.022); flapPivot.add(flap); flap.position.z = 0.06;
  // the check badge on the corner, the mark's seal
  const badge = new THREE.Group(); badge.position.set(EW / 2 - 0.12, -EH / 2 + 0.1, 0.16); env.add(badge);
  badge.add(inked(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 40).rotateX(Math.PI / 2), toon(MID), 0.025));
  const tick = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.13, 0, 0), new THREE.Vector3(-0.04, -0.09, 0), new THREE.Vector3(0.14, 0.1, 0)], false, 'catmullrom', 0.01), 24, 0.032, 8, false), new THREE.MeshBasicMaterial({ color: DARK }));
  tick.position.z = 0.05; badge.add(tick);

  // ---------------------------------------------------------------- the pay: bars and notes
  const barGeo = (() => { const g = new RoundedBoxGeometry(1, 0.34, 0.5, 3, 0.05); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { p.setX(i, p.getX(i) * 0.8); p.setZ(i, p.getZ(i) * 0.74); } } g.computeVertexNormals(); return g; })();
  const stamp = (tint, label) => canvasTex(256, 128, (g, w, h) => { g.fillStyle = tint; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(8,22,38,.55)'; g.lineWidth = 5; g.strokeRect(18, 18, w - 36, h - 36); g.fillStyle = 'rgba(8,22,38,.7)'; g.font = '700 30px ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, w / 2, h / 2 + 2); });
  const goldTop = toon(0xffffff, stamp('#f6cf72', 'FINE GOLD')), silverTop = toon(0xffffff, stamp('#e3e9f0', 'FINE SILVER'));
  const bar = (color, top) => { const mats = [toon(color), toon(color), top, toon(color), toon(color), toon(color)]; return inked(barGeo, mats, 0.026); };
  const note = sym => canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#94ccfc'; g.fillRect(0, 0, w, h); g.strokeStyle = '#081626'; g.lineWidth = 9; g.strokeRect(26, 26, w - 52, h - 52);
    g.fillStyle = '#64a4e6'; g.beginPath(); g.arc(w / 2, h / 2, 64, 0, 7); g.fill(); g.lineWidth = 8; g.stroke();
    g.fillStyle = '#081626'; g.font = '700 82px ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sym, w / 2, h / 2 + 4);
    [[80, h / 2], [w - 80, h / 2]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 16, 0, 7); g.fill(); });
  });
  const noteGeo = new RoundedBoxGeometry(1.25, 0.62, 0.025, 2, 0.01);
  const usdTex = note('$'), eurTex = note('€');
  const noteMesh = tex => { const side = toon(LIGHT); const face = toon(0xffffff, tex); return inked(noteGeo, [side, side, side, side, face, face], 0.018); };

  const mobile = () => canvas.clientWidth < 720;
  const kinds = [['g', 1], ['u', 1], ['s', 1], ['g', 1], ['e', 1], ['g', 1], ['u', 1], ['s', 1], ['g', 1], ['u', 1], ['e', 1], ['g', 1], ['s', 1], ['u', 1]];
  const items = kinds.map(([k], i) => {
    const o = k === 'g' ? bar(GOLD, goldTop) : k === 's' ? bar(SILVER, silverTop) : noteMesh(k === 'u' ? usdTex : eurTex);
    const s = k === 'g' || k === 's' ? 0.62 + (i % 3) * 0.06 : 0.78 + (i % 2) * 0.08;
    const a = i / kinds.length * Math.PI * 2 + (i % 2) * 0.3;
    const it = { o, k, s, a, r: 2.35 + (i % 4) * 0.32, y: ((i * 37) % 11) / 11 * 2.2 - 1.1, w: (0.12 + (i % 3) * 0.035) * (i % 2 ? 1 : -1) * -1, ph: i * 1.7, spin: new THREE.Vector3(((i * 13) % 7) / 7 - 0.5, ((i * 29) % 5) / 5 - 0.5, ((i * 17) % 9) / 9 - 0.5).multiplyScalar(0.9), delay: 0.08 * i, mob: i < 9 };
    o.scale.setScalar(0.001); scene.add(o); return it;
  });

  // ---------------------------------------------------------------- camera, pointer, scroll, the clock
  let pushK = 0, W = 1, H = 1, px = 0, py = 0, tx = 0, ty = 0, scroll = 0, t = 0, last = performance.now(), raf = 0, visible = true, opened = reduced ? 10 : 0;
  function size() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile() ? 1.5 : 1.75)); renderer.setSize(W, H, false);
    cam.aspect = W / H;
    if (mobile()) cam.setViewOffset(W, H, 0, -H * 0.24, W, H); else cam.setViewOffset(W, H, -W * 0.27 * (1 - pushK), H * 0.01, W, H);
    cam.updateProjectionMatrix();
  }
  size(); addEventListener('resize', size);
  const onMove = e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; };
  addEventListener('pointermove', onMove, { passive: true });
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) go(); }); io.observe(canvas);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) go(); });

  const tmp = new THREE.Vector3();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; if (!reduced) opened += dt;
    px += (tx - px) * Math.min(1, dt * 3); py += (ty - py) * Math.min(1, dt * 3);
    const m = mobile();
    // the envelope: a slow float, a tilt toward the pointer; the flap opens after a beat
    env.position.set(0, Math.sin(t * 0.9) * 0.06, 0);
    env.rotation.set(-0.08 + py * 0.12, -0.32 + px * 0.28 + Math.sin(t * 0.4) * 0.04, Math.sin(t * 0.6) * 0.015);
    const fo = smooth(0.35, 1.25, opened);
    flapPivot.rotation.x = lerp(0.02, -(Math.PI - 0.42), fo);
    flap.position.z = lerp(0.06, -0.02, fo);
    // the pay comes out of the envelope's mouth and settles into an orbit
    const mouth = tmp.set(0, EH / 2 - 0.2, 0.05).applyMatrix4(env.matrixWorld);
    items.forEach(it => {
      if (m && !it.mob) { it.o.visible = false; return; } it.o.visible = true;
      const u = ease(cl((opened - 1.0 - it.delay) / 1.3));
      it.a += it.w * dt;
      const r = it.r * (m ? 0.78 : 1), ca = Math.cos(it.a), ox = ca * r * (ca < 0 && !m ? 0.62 : 1), oz = Math.sin(it.a) * r * 0.55 - 0.4, oy = it.y * (m ? 0.8 : 1) + Math.sin(t * 0.8 + it.ph) * 0.12;
      it.o.position.set(lerp(mouth.x, ox, u), lerp(mouth.y, oy, u) + Math.sin(u * Math.PI) * 1.1, lerp(mouth.z, oz, u));
      it.o.rotation.set(it.spin.x * t + it.ph, it.spin.y * t * 1.3 + it.ph, it.spin.z * t);
      it.o.scale.setScalar(Math.max(0.001, it.s * (0.25 + 0.75 * u)));
    });
    // scroll: the camera pushes toward the envelope, the orbit opens up and fades
    const sp = ease(cl(scroll));
    // scrolling: the envelope slides to the middle and the camera pushes right up to it
    const k2 = smooth(0, 0.6, scroll); if (Math.abs(k2 - pushK) > 0.002) { pushK = k2; size(); }
    cam.position.set(px * 0.25, 0.35 + py * -0.15 - sp * 0.25, lerp(m ? 13 : 12, 3.6, sp));
    cam.lookAt(0, -0.05 + sp * 0.1, 0);
    canvas.style.opacity = String(1 - smooth(0.86, 1, scroll));
    renderer.render(scene, cam);
  }
  function loop(now) { raf = 0; if (!visible || document.hidden) return; frame(now); raf = requestAnimationFrame(loop); }
  function go() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  if (reduced) { frame(performance.now()); } else go();
  return {
    setScroll(v) { scroll = cl(v); if (reduced) frame(performance.now()); },
    advance(sec) { opened = sec; t = sec; frame(performance.now()); },
  };
}
