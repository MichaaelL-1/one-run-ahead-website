// Der SVG-Pfad und die 3D-Kamera verwenden dieselben Koordinaten (640 × 455).
import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  Group,
  Mesh,
  PlaneGeometry,
  MeshBasicMaterial,
  AnimationMixer,
  HemisphereLight,
  DirectionalLight,
  CanvasTexture,
  Vector3,
  GLTFLoader,
  clone,
  MeshoptDecoder,
} from './lib/drei.js';
// Weicher Bodenschatten als kleine Textur.
function schattenBild() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    v = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  v.addColorStop(0, 'rgba(42,33,28,0.5)');
  v.addColorStop(0.55, 'rgba(42,33,28,0.22)');
  v.addColorStop(1, 'rgba(42,33,28,0)');
  x.fillStyle = v;
  x.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

// Wie schnell der Fuß am Boden nach hinten wandert (Modell-Einheiten je Sekunde). Daraus folgt das Lauftempo,
// bei dem die Füße nicht rutschen.
function bodentempo(gltf) {
  const o = clone(gltf.scene),
    m = new AnimationMixer(o),
    clip = gltf.animations[0];
  m.clipAction(clip).play();
  let fuss = null;
  o.traverse((k) => {
    if (k.isBone && /LeftFoot$/i.test(k.name)) fuss = k;
  });
  if (!fuss) return 0;
  const n = 48,
    p = new Vector3(),
    pkt = [];
  for (let i = 0; i <= n; i++) {
    m.setTime((clip.duration * i) / n);
    o.updateMatrixWorld(true);
    fuss.getWorldPosition(p);
    pkt.push([p.y, p.z]);
  }
  const ys = pkt.map((q) => q[0]),
    tief = Math.min(...ys),
    hub = Math.max(...ys) - tief,
    v = [];
  for (let i = 0; i < n; i++)
    if (pkt[i][0] < tief + hub * 0.12 && pkt[i + 1][0] < tief + hub * 0.12)
      v.push((pkt[i][1] - pkt[i + 1][1]) / (clip.duration / n));
  v.sort((a, b) => a - b);
  return v.length ? Math.max(0, v[Math.floor(v.length / 2)]) : 0;
}

const licht = (ziel, x, y, z) => {
  ziel.add(new HemisphereLight(0xffffff, 0xcdb9a3, 2.5));
  const sonne = new DirectionalLight(0xfff1dd, 1.5);
  sonne.position.set(x, y, z);
  ziel.add(sonne);
  ziel.add(sonne.target);
};

export async function starte(buehne, gerade, aktualisieren) {
  const canvas = document.createElement('canvas');
  canvas.className = 'runners';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!context) throw Error('Kein WebGL 2');
  const zeichner = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const lader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const modelle = await Promise.all(
    ['marc', 'laeufer', 'jana'].map((name) => lader.loadAsync('modell/' + name + '.glb')),
  );
  const szene = new Scene(),
    kamera = new OrthographicCamera(-24, 664, 527, 0, 1, 1000);
  kamera.position.z = 500;
  licht(szene, -0.4, 1, 0.8);
  const textur = schattenBild(),
    schirm = new PlaneGeometry(42, 12);
  const boden = new MeshBasicMaterial({ map: textur, transparent: true, depthWrite: false });
  const mass = 67 / 1.8;
  const gruppe = modelle.map((gltf, i) => {
    const modell = gltf.scene;
    modell.traverse((obj) => {
      if (obj.isMesh) {
        obj.frustumCulled = false;
        obj.material.roughness = 1;
        obj.material.metalness = 0;
      }
    });
    const halter = new Group(),
      schatten = new Mesh(schirm, boden);
    halter.add(modell);
    szene.add(halter, schatten);
    halter.rotation.x = 0.32;
    const tempo = (bodentempo(gltf) || 2.4) * mass;
    modell.scale.setScalar(mass);
    const mixer = new AnimationMixer(modell),
      clip = gltf.animations[0];
    mixer.clipAction(clip).play();
    return { modell, halter, schatten, tempo, mixer, phase: i * 0.32 * clip.duration };
  });
  // Dasselbe Canvas mit denselben drei Modellen wechselt zwischen Oval und Kopfzeile.
  const stadion = buehne.querySelector('#stadium');
  let oben, letzte;
  function messen() {
    const flaeche = oben ? gerade : buehne;
    const breite = oben ? (76 * gerade.clientWidth) / gerade.clientHeight : 688;
    const hoehe = oben ? 76 : 527;
    if (!breite || !Number.isFinite(breite)) return;
    kamera.left = oben ? 0 : -24;
    kamera.right = kamera.left + breite;
    kamera.top = hoehe;
    kamera.updateProjectionMatrix();
    const w = Math.min(1500, Math.round(flaeche.clientWidth * (oben ? 1 : 1.075) * devicePixelRatio));
    zeichner.setSize(w, Math.round((w * hoehe) / breite), false);
  }
  function zeichnen(punkte, inKopf) {
    if (oben !== inKopf) {
      oben = inKopf;
      if (oben) gerade.append(canvas);
      else stadion.after(canvas);
      messen();
    }
    letzte = punkte;
    punkte.forEach(({ x, y, angle, d, scale = 1 }, i) => {
      const f = gruppe[i];
      const hoehe = oben ? 76 : 455;
      f.halter.position.set(x, hoehe - y, y * 0.35);
      f.halter.scale.setScalar(scale);
      f.halter.rotation.x = oben ? 0.09 : 0.32;
      f.modell.rotation.y = Math.atan2(Math.cos(angle), Math.sin(angle) / Math.sin(f.halter.rotation.x));
      f.schatten.position.set(x, hoehe - y, -50);
      f.schatten.rotation.z = -angle;
      f.schatten.scale.setScalar(scale);
      f.mixer.setTime((d + 400) / f.tempo + f.phase);
    });
    zeichner.render(szene, kamera);
  }
  if ('ResizeObserver' in window) {
    const neu = new ResizeObserver(() => {
      if (!letzte) return;
      messen();
      zeichnen(letzte, oben);
    });
    neu.observe(buehne);
    neu.observe(gerade);
  }
  canvas.addEventListener('webglcontextlost', () => {
    buehne.classList.remove('ready');
    gerade.classList.remove('ready');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    messen();
    buehne.classList.add('ready');
    gerade.classList.add('ready');
    aktualisieren();
  });
  return zeichnen;
}
