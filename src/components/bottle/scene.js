// The 3D bottle. Loaded only by bottle.js, and only in the browser.
import * as THREE from "three";
import { REST, TALL, TRAVEL, createSharpness, mix, pose, spring, story } from "./story";

const { Color, Group, InstancedMesh, Mesh, Vector3 } = THREE;
const WALL_Z = -3.2;
const LEVEL = 0.6; // top of the liquid
const YAW = -0.35; // resting angle
const BOX = { width: 3.3, depth: 1.9, height: 1.18, top: -0.15, scale: 0.8 };
const GOLD = "#ff9d12"; // the glow of the warm side

// [rain, warm]
const COLORS = {
  middle: ["#6f5c80", "#7c4a5e"],
  body: ["#3a2e4a", "#4c2a3c"],
  edge: ["#16111f", "#1d0e19"],
  word: ["#efe6f5", "#fff4da"],
  liquid: ["#ab8bd6", "#f59a12"],
  key: ["#f1ecfa", "#ffdc9c"],
  back: ["#a884e0", "#ffc04d"],
  shine: ["#ffffff", "#ffe06a"],
  metal: ["#c3bdc9", "#ffd89a"],
  pebble: ["#383342", "#74505a"],
  rimDark: ["#130e1c", "#1a0a14"],
  rimLight: ["#e4dcf2", "#ffdfa6"],
};

// ---------- shapes ----------

function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// The river stone: an uneven, flattened pebble with a foot to stand on. k: size, top: cut-off height.
function stone(v, k = 1, top = 9) {
  const { x, y, z } = v;
  const wide = 1 + 0.07 * y - 0.05 * y * y;
  const foot = -0.86 * k + (k < 1 ? 0.03 : 0);
  let height = y * 1.02 * k + 0.05 * x * k;
  if (height < foot) height = foot - (foot - height) * 0.12;
  return v.set((x * 1.36 * wide + 0.07 * y * y) * k, Math.min(height, top), z * 0.66 * (1 - 0.09 * y) * k);
}

function bend(geometry, change) {
  const points = geometry.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < points.count; i++) {
    change(v.fromBufferAttribute(points, i));
    points.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const cap = (v) => {
  const { x, y, z } = v;
  const n = 1 + 0.018 * Math.sin(x * 2.6 + 1) * Math.cos(z * 2.9 + y * 1.7);
  v.set(x * 0.43 * n * (1 + 0.08 * y), Math.max(y, -0.72) * 0.25 * n + 0.03 * x, z * 0.36 * n);
};

// A lopsided drop: heavier at the bottom, with its own uneven outline.
function dropShape(rnd, detail) {
  const [a, b, c] = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  return bend(new THREE.SphereGeometry(1, detail, Math.round(detail * 0.7)), (v) => {
    const turn = Math.atan2(v.y, v.x);
    const flat = Math.hypot(v.x, v.y);
    const r = 1 + flat * (0.1 * Math.sin(turn * 2 + a) + 0.06 * Math.sin(turn * 3 + b) + 0.02 * Math.sin(turn * 4 + c));
    v.set(v.x * r * (1 - 0.12 * v.y), v.y * r, v.z * (1 - 0.22 * v.y));
  });
}

// The point on the glass at an angle and height, with its normal.
const ahead = new Vector3();
const above = new Vector3();
function onGlass(angle, height, point, normal) {
  const at = (u, h, v) => {
    const r = Math.sqrt(Math.max(0, 1 - h * h));
    return stone(v.set(Math.cos(u) * r, h, Math.sin(u) * r));
  };
  at(angle, height, point);
  at(angle + 0.01, height, ahead).sub(point);
  at(angle, height + 0.01, above).sub(point);
  normal.crossVectors(above, ahead).normalize();
}

// ---------- light ----------

// A small room of soft light panels, baked once into the reflections.
function bakeRoom(renderer) {
  const room = new THREE.Scene();
  room.background = new Color("#100c17");
  const panel = (color, power, w, h, x, y, z) => {
    // Panels fade at their edges, so their reflections have no hard outline.
    const mesh = new Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        uniforms: { c: { value: new Color(color).multiplyScalar(power) } },
        vertexShader: "varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "uniform vec3 c;varying vec2 p;void main(){vec2 e=smoothstep(1.,.45,abs(p));gl_FragColor=vec4(c*e.x*e.y,1.);}",
      }),
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel("#f4eefc", 2.6, 7, 3.6, -4, 7, 3.5);
  panel("#efe6fb", 7, 2.2, 9, 7, 1.5, 2);
  panel("#dccdf5", 6, 1.2, 8, -7, 0, 2);
  panel("#7d62a8", 1.2, 9, 3, 0, -6, 3);
  panel("#e9dcff", 6, 7, 1.4, 0, 3.5, -7);
  panel("#8a74a8", 0.5, 12, 6, 0, 1, 11);
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(room, 0.03);
  generator.dispose();
  release(room);
  return target;
}

function release(root) {
  root.traverse((item) => {
    item.geometry?.dispose();
    if (item.isInstancedMesh) item.dispose();
    for (const material of [item.material ?? []].flat()) {
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      for (const { value } of Object.values(material.uniforms ?? {})) if (value?.isTexture) value.dispose();
      material.dispose();
    }
  });
}

// ---------- the stage ----------

// Resolves once the first picture is drawn. Everything is freed when signal aborts.
// progress(): how far the page is scrolled, 0 to 1. onPoints: where the spray head, cap and liquid
// are on screen, in pixels, on every frame while the bottle is open.
export async function createStage({ box, progress, font, signal, onPoints, onLost }) {
  await Promise.race([
    document.fonts.load(`300 100px ${font}`, "AFTERRAIN"),
    new Promise((resolve) => setTimeout(resolve, 3000)), // carry on in a fallback font
  ]);
  signal.throwIfAborted();

  const canvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
  const phone = Math.min(screen.width, screen.height) < 600;
  const rnd = random(7);
  let raf = 0;
  let room;
  const watchers = [];

  signal.addEventListener("abort", () => {
    cancelAnimationFrame(raf);
    watchers.forEach((watcher) => watcher.disconnect());
    release(scene);
    room?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }, { once: true });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    if (!signal.aborted) onLost();
  }, { signal });

  room = bakeRoom(renderer);
  scene.environment = room.texture;

  const key = new THREE.DirectionalLight("#fff", 1.6);
  key.position.set(-3, 5, 4);
  const back = new THREE.DirectionalLight("#fff", 1.5);
  back.position.set(5, 2, -4);
  scene.add(key, back);

  // The background, with the word the glass bends.
  const wordCanvas = document.createElement("canvas");
  const wallColors = Object.fromEntries(
    ["middle", "body", "edge", "word"].map((name) => [name, { value: new Color() }]),
  );
  const wall = new Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      toneMapped: false,
      uniforms: { ...wallColors, shown: { value: 1 }, map: { value: null }, size: { value: new THREE.Vector2() } },
      vertexShader: "varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform sampler2D map;uniform vec3 middle,body,edge,word;uniform vec2 size;uniform float shown;varying vec2 p;
        void main(){
          float r=length((p-.5)*size)/9.;
          vec3 c=r<.45?mix(middle,body,r/.45):mix(body,edge,min(1.,(r-.45)/.55));
          c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.; // hides banding
          c=mix(c,word,texture2D(map,p).r*shown);
          gl_FragColor=vec4(pow(max(c,0.),vec3(2.2)),1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(wall);

  // lean: tilts as it opens. body: turns.
  const lean = new Group();
  const body = new Group();
  scene.add(lean);
  lean.add(body);
  const parts = { cap: new Group(), spray: new Group(), liquid: new Group() };
  body.add(...Object.values(parts));
  const add = (geometry, material, to = body, order = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = order;
    to.add(mesh);
    return mesh;
  };
  const blob = (k, top) =>
    bend(new THREE.SphereGeometry(1, phone ? 120 : 200, phone ? 84 : 140), (v) => stone(v, k, top));

  // Liquid. It is the lens that bends the word.
  const liquid = new THREE.MeshPhysicalMaterial({
    transmission: 1, roughness: 0.02, ior: 1.4, thickness: 1.5, color: "#ebe5f3",
    attenuationDistance: 6, envMapIntensity: 0.16, specularIntensity: 0.6,
    emissive: GOLD, emissiveIntensity: 0,
  });
  // The flat top mirrors the light above it as one white patch, so shine fades where it faces up.
  // The gold glow gathers at the edges, so the word stays clear through the middle.
  liquid.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vUp;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvUp = normal.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vUp;")
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        float quiet = 1. - .85 * smoothstep(.3, .9, vUp);
        reflectedLight.directSpecular *= quiet;
        reflectedLight.indirectSpecular *= quiet;
        totalEmissiveRadiance *= (.2 + 1.1 * pow(1. - abs(dot(normal, normalize(vViewPosition))), 1.6)) * (1. - .5 * vUp);`,
      );
  };
  const pool = blob(0.87, LEVEL);
  add(pool, liquid, parts.liquid);

  // Glass: a shell that only adds reflections, and a rim that darkens and catches light at the edge.
  const shell = new THREE.MeshPhysicalMaterial({
    color: 0, roughness: 0.03, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    envMapIntensity: 1.7,
  });
  const outer = blob(1);
  add(outer, shell);
  const rimColors = { dark: { value: new Color() }, light: { value: new Color() }, glow: { value: 0 } };
  const rim = (strength) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...rimColors, strength: { value: strength } },
      vertexShader:
        "varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}",
      fragmentShader: `uniform vec3 dark,light;uniform float strength,glow;varying vec3 n,v;
        void main(){
          float f=1.-abs(dot(normalize(n),normalize(v)));
          float band=smoothstep(.35,.8,f)*(1.-smoothstep(.8,1.,f)),edge=smoothstep(.72,1.,f);
          gl_FragColor=vec4(mix(dark,light*.8,max(edge,glow)),(band*(.42+.2*glow)+edge*(.62+.3*glow))*strength); // glow: lit walls, for a dark background
        }`,
    });
  add(outer, rim(1), body, 1);
  // The hollow inside the glass. Seen once the liquid has left it.
  const hollow = add(blob(0.87, 0.86), rim(0), body, 1);
  // The neck: a thick glass wall with a round lip, flaring into the shoulder. Hidden by the collar when closed.
  const neckLine = new THREE.CatmullRomCurve3(
    [[0.34, 0.96], [0.27, 0.985], [0.232, 1.02], [0.232, 1.06], [0.225, 1.11], [0.19, 1.13], [0.15, 1.115], [0.13, 1.06], [0.13, 0.99]]
      .map((p) => new Vector3(...p, 0)),
  );
  const neckGlass = new THREE.MeshPhysicalMaterial({
    transmission: 1, roughness: 0.03, ior: 1.5, thickness: 0.35, envMapIntensity: 2.5,
    color: new Color(1.2, 1.8, 1.25), // seen through glass, the background comes out darker and pinker than it is
  });
  const neckShape = new THREE.LatheGeometry(neckLine.getPoints(48), 96);
  const neck = new Group();
  neck.position.x = 0.07;
  body.add(neck);
  add(neckShape, neckGlass, neck);
  add(neckShape, rim(1), neck, 1);
  // Gives the liquid an edge of its own once it is out of the glass.
  const skin = add(pool, rim(0), parts.liquid, 1);

  // Spray head: collar, neck, button and tube.
  const metal = new THREE.MeshStandardMaterial({ color: "#c3bdc9", metalness: 1, roughness: 0.24 });
  const dark = new THREE.MeshStandardMaterial({ color: "#17131c", roughness: 0.6 });
  const plastic = new THREE.MeshStandardMaterial({ color: "#e3deea", roughness: 0.4 });
  const ring = (top, bottom, height, y, material, to = parts.spray) => {
    const mesh = add(new THREE.CylinderGeometry(top, bottom, height, 64), material, to);
    mesh.position.set(0.07, y, 0);
    return mesh;
  };
  ring(0.27, 0.3, 0.1, 1.0, metal);
  ring(0.235, 0.235, 0.12, 1.1, metal);
  ring(0.06, 0.06, 0.08, 1.19, metal);
  ring(0.145, 0.15, 0.16, 1.29, metal);
  ring(0.13, 0.145, 0.025, 1.38, metal);
  const nozzle = ring(0.028, 0.028, 0.02, 1.3, dark);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.z = 0.145;
  ring(0.018, 0.018, 1.64, 0.2, plastic);

  // Cap: a smaller, darker pebble, with a socket underneath.
  const pebble = new THREE.MeshPhysicalMaterial({
    color: "#383342", roughness: 0.55, clearcoat: 0.55, clearcoatRoughness: 0.25,
  });
  add(bend(new THREE.SphereGeometry(1, 100, 70), cap), pebble, parts.cap).position.set(0.07, 1.32, 0);
  ring(0.2, 0.2, 0.03, 1.135, metal, parts.cap);
  ring(0.17, 0.17, 0.032, 1.133, dark, parts.cap);

  // Engraved number: frosted letters with a thin shadow on their upper edge.
  const point = new Vector3();
  const normal = new Vector3();
  const numberCanvas = document.createElement("canvas");
  numberCanvas.width = 512;
  numberCanvas.height = 128;
  const ink = numberCanvas.getContext("2d");
  ink.font = `300 84px ${font}`;
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.lineWidth = 3;
  ink.fillStyle = ink.strokeStyle = "rgba(20,12,30,.75)";
  ink.fillText("01 / 90", 256, 61);
  ink.fillStyle = ink.strokeStyle = "#f3eefa";
  ink.fillText("01 / 90", 256, 65);
  ink.strokeText("01 / 90", 256, 65);
  const numberMap = new THREE.CanvasTexture(numberCanvas);
  numberMap.colorSpace = THREE.SRGBColorSpace;
  numberMap.anisotropy = 8;
  const NUMBER = { y: -0.56, width: 0.56, height: 0.14 };
  add(
    bend(new THREE.PlaneGeometry(NUMBER.width, NUMBER.height, 24, 6), (v) => {
      const h = NUMBER.y + v.y / 1.02;
      const x = v.x + v.y * 0.3; // slanted, so it reads upright at the bottle's resting angle
      onGlass(Math.acos(x / 1.33 / Math.sqrt(1 - h * h)), h, point, normal);
      v.copy(point).addScaledVector(normal, 0.004);
    }),
    new THREE.MeshBasicMaterial({ map: numberMap, transparent: true, depthWrite: false, opacity: 0.8 }),
    body,
    2,
  );

  // Drops that sit still. The shader shrinks them as the rain clears.
  const wet = { value: 1 };
  const running = { value: 1 };
  const water = (size) => {
    const material = new THREE.MeshPhysicalMaterial({
      transmission: 1, roughness: 0, ior: 1.33, thickness: 0.12, envMapIntensity: 1.6, specularIntensity: 1,
      emissive: GOLD, emissiveIntensity: 0,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uSize = size;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uSize;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed *= uSize;");
      // Real drops are lenses: dark at the edge, light gathered at the bottom, one bright glint.
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `float edge = smoothstep(.45, 1., 1. - normal.z);
        outgoingLight *= (1. - .55 * edge) * (1. - .45 * normal.y);
        outgoingLight += .8 * smoothstep(.955, .985, dot(normal, vec3(-.41, .5, .763)));
        #include <opaque_fragment>`,
      );
    };
    return material;
  };
  const count = phone ? 160 : 420;
  const drops = [];
  for (let tries = 0; drops.length < count && tries < 9000; tries++) {
    const angle = rnd() * Math.PI * 2;
    const height = 1.75 * rnd() - 0.8;
    const size = 0.008 + 0.05 * Math.pow(rnd(), 4);
    const overNumber = Math.sin(angle) > 0 && Math.abs(Math.cos(angle)) < 0.3 && Math.abs(height - NUMBER.y) < 0.13;
    if (overNumber || drops.some((d) => Math.hypot((d.angle - angle) * 1.1, d.height - height) < (d.size + size) * 1.15)) continue;
    drops.push({ angle, height, size });
  }
  const dummy = new THREE.Object3D();
  const forward = new Vector3(0, 0, 1);
  const place = (mesh, index, { angle, height }, turn, x, y, z) => {
    onGlass(angle, height, point, normal);
    dummy.position.copy(point);
    dummy.quaternion.setFromUnitVectors(forward, normal);
    dummy.rotateZ(turn);
    dummy.scale.set(x, y, z);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  };
  const stillWater = water(wet);
  const SHAPES = 4;
  for (let s = 0; s < SHAPES; s++) {
    const mine = drops.filter((_, i) => i % SHAPES === s);
    const mesh = new InstancedMesh(dropShape(rnd, phone ? 14 : 20), stillWater, mine.length);
    mine.forEach((drop, i) => {
      const long = 0.85 + rnd() * 0.5;
      place(mesh, i, drop, (rnd() - 0.5) * 0.9, drop.size / Math.sqrt(long), drop.size * long, drop.size * 0.5);
    });
    body.add(mesh);
  }

  // Drops that slide, each leaving a wet trail: a thin strip laid on the glass, fading with age.
  const RUNNERS = 6;
  const ROWS = 56;
  const TOP = 0.86;
  const END = -0.78;
  const heightAt = (row) => mix(TOP, END, row / (ROWS - 1));
  const trailGeometry = new THREE.BufferGeometry();
  const verts = RUNNERS * ROWS * 3;
  const attribute = (size) => new THREE.BufferAttribute(new Float32Array(verts * size), size);
  const spots = attribute(3);
  const born = attribute(1).setUsage(THREE.DynamicDrawUsage);
  const across = attribute(1);
  const faces = [];
  for (let r = 0; r < RUNNERS; r++)
    for (let row = 0; row < ROWS; row++)
      for (let c = 0; c < 3; c++) {
        const i = (r * ROWS + row) * 3 + c;
        across.setX(i, c - 1);
        if (row < ROWS - 1 && c < 2) faces.push(i, i + 3, i + 1, i + 1, i + 3, i + 4);
      }
  trailGeometry.setAttribute("position", spots);
  trailGeometry.setAttribute("born", born);
  trailGeometry.setAttribute("across", across);
  trailGeometry.setIndex(faces);
  const clock = { value: 0 };
  const trails = add(
    trailGeometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { ...rimColors, now: clock, running },
      vertexShader:
        "attribute float born,across;uniform float now;varying float a,age;void main(){a=across;age=born<0.?99.:now-born;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform vec3 dark,light;uniform float running;varying float a,age;
        void main(){
          float film=exp(-max(age,0.)*.32)*running,side=abs(a);
          float shine=smoothstep(.25,.6,a)*(1.-smoothstep(.75,1.,a)),shade=smoothstep(.3,.65,-a)*(1.-smoothstep(.8,1.,-a));
          gl_FragColor=vec4(mix(dark,light,step(0.,a)),film*(shine*.6+shade*.45+(1.-smoothstep(.7,1.,side))*.07));
        }`,
    }),
    body,
    2,
  );
  trails.frustumCulled = false;
  const runningWater = water(running);
  const runnerMesh = new InstancedMesh(
    bend(new THREE.SphereGeometry(1, 20, 14), (v) => {
      v.x *= 1 - 0.38 * Math.max(0, v.y); // narrow at the top, round at the bottom
      v.y *= v.y > 0 ? 1.5 : 1;
    }),
    runningWater,
    RUNNERS,
  );
  runnerMesh.frustumCulled = false;
  body.add(runnerMesh);
  const side = new Vector3();
  const next = new Vector3();
  const spare = new Vector3();
  const path = (r, h) => r.angle + 0.05 * Math.sin(h * 7 + r.phase) + 0.022 * Math.sin(h * 19 + r.phase * 2);
  function restart(r, index, height = TOP) {
    r.angle = index * 2.4 + 0.9 + rnd() * 1.2; // spread around the bottle
    r.phase = rnd() * 6.28;
    r.size = 0.032 + rnd() * 0.02;
    r.pace = 0.6 + rnd() * 0.8;
    r.height = height;
    for (let row = 0; row < ROWS; row++) {
      const h = heightAt(row);
      onGlass(path(r, h), h, point, normal);
      onGlass(path(r, h - 0.01), h - 0.01, next, spare);
      side.crossVectors(normal, next.sub(point)).normalize();
      const width = r.size * (0.42 + 0.14 * Math.sin(h * 23 + r.phase));
      for (let c = 0; c < 3; c++) {
        const i = (index * ROWS + row) * 3 + c;
        spots.setXYZ(
          i,
          point.x + side.x * width * (c - 1) + normal.x * 0.003,
          point.y + side.y * width * (c - 1) + normal.y * 0.003,
          point.z + side.z * width * (c - 1) + normal.z * 0.003,
        );
        born.setX(i, -1);
      }
    }
    spots.needsUpdate = true;
  }
  const runners = Array.from({ length: RUNNERS }, () => ({}));
  runners.forEach((r, i) => restart(r, i, mix(TOP, END, (i * 0.37 + 0.1) % 1)));
  function slide(dt) {
    clock.value += dt;
    const now = clock.value;
    runners.forEach((r, i) => {
      // Rests, then slips.
      const slip = Math.max(0, Math.sin(now * 0.9 * r.pace + r.phase) * Math.sin(now * 0.37 * r.pace + r.phase * 2));
      const before = r.height;
      r.height -= (0.012 + 0.42 * slip * slip) * dt;
      if (r.height < END) return restart(r, i);
      for (let row = 0; row < ROWS; row++) {
        const h = heightAt(row);
        if (h <= before && h > r.height) for (let c = 0; c < 3; c++) born.setX((i * ROWS + row) * 3 + c, now);
      }
      const seen = Math.min(1, (TOP - r.height) / 0.08, (r.height - END) / 0.08);
      const s = r.size * Math.max(0.001, seen);
      place(runnerMesh, i, { angle: path(r, r.height), height: r.height }, 0, s * 0.85, s * (1 + slip * 0.35), s * 0.55);
    });
    born.needsUpdate = true;
    runnerMesh.instanceMatrix.needsUpdate = true;
  }
  for (let i = 0; i < 360; i++) slide(1 / 30); // so the first picture already has trails

  // Soft shadow
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 256;
  const soft = shadowCanvas.getContext("2d");
  const fade = soft.createRadialGradient(128, 128, 0, 128, 128, 128);
  fade.addColorStop(0, "rgba(8,5,12,.8)");
  fade.addColorStop(0.5, "rgba(8,5,12,.35)");
  fade.addColorStop(1, "rgba(8,5,12,0)");
  soft.fillStyle = fade;
  soft.fillRect(0, 0, 256, 256);
  const shadow = add(
    new THREE.PlaneGeometry(4, 0.55),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }),
    scene,
  );
  shadow.position.set(0, -0.93, -0.8);

  // The box: dark walls, and a lid in two halves that open to the sides. Its top edge is at y = 0.
  const chest = new Group();
  chest.scale.setScalar(BOX.scale);
  scene.add(chest);
  const lacquer = new THREE.MeshPhysicalMaterial({
    color: "#3b2f50", roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.35, envMapIntensity: 1.4,
  });
  const lining = new THREE.MeshStandardMaterial({ color: "#5a477c", roughness: 0.9 });
  const slab = (w, d, height, corner, hole) => {
    const outline = (Kind, inset) => {
      const [x, z, c] = [w / 2 - inset, d / 2 - inset, corner - inset];
      return new Kind()
        .moveTo(c - x, -z).lineTo(x - c, -z).quadraticCurveTo(x, -z, x, c - z)
        .lineTo(x, z - c).quadraticCurveTo(x, z, x - c, z)
        .lineTo(c - x, z).quadraticCurveTo(-x, z, -x, z - c)
        .lineTo(-x, c - z).quadraticCurveTo(-x, -z, c - x, -z);
    };
    const shape = outline(THREE.Shape, 0.02);
    if (hole) shape.holes.push(outline(THREE.Path, hole));
    const bevel = { bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 };
    return new THREE.ExtrudeGeometry(shape, { depth: height - 0.04, curveSegments: 16, ...bevel }).rotateX(-Math.PI / 2);
  };
  add(slab(BOX.width, BOX.depth, BOX.height, 0.3, 0.12), lacquer, chest).position.y = -BOX.height;
  add(slab(BOX.width - 0.2, BOX.depth - 0.2, 0.05, 0.22), lining, chest).position.y = -0.7;
  add(slab(BOX.width + 0.02, BOX.depth + 0.02, 0.05, 0.31, 0.13), metal, chest).position.y = -0.1;
  const mark = add(
    new THREE.PlaneGeometry(NUMBER.width, NUMBER.height),
    new THREE.MeshBasicMaterial({ map: numberMap, transparent: true, depthWrite: false, opacity: 0.7 }),
    chest,
    2,
  );
  mark.position.set(0, -0.62, BOX.depth / 2 + 0.01);
  const flaps = [-1, 1].map((side) => {
    const flap = new Group();
    flap.position.x = (side * BOX.width) / 2;
    const half = BOX.width / 2 - 0.01;
    add(slab(half, BOX.depth, 0.09, 0.12), lacquer, flap).position.set((-side * half) / 2, 0.02, 0);
    add(slab(half - 0.16, BOX.depth - 0.16, 0.03, 0.08), lining, flap).position.set((-side * half) / 2, 0, 0);
    chest.add(flap);
    return { flap, side };
  });

  // Rain. The graphics card moves it.
  const streaks = phone ? 80 : 150;
  const rainGeometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(0.006, 0.34));
  rainGeometry.instanceCount = streaks;
  const starts = Float32Array.from({ length: streaks * 4 }, rnd);
  rainGeometry.setAttribute("start", new THREE.InstancedBufferAttribute(starts, 4));
  const rain = add(
    rainGeometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { now: clock, running, light: rimColors.light, tall: { value: 7 } },
      vertexShader: `attribute vec4 start;uniform float now,tall;
        void main(){
          float y=mod(start.y*tall-now*(5.+start.w*3.),tall)-tall*.5;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(start.x*10.-5.,y,start.z*3.4-2.6),1.);
        }`,
      fragmentShader: "uniform vec3 light;uniform float running;void main(){gl_FragColor=vec4(light,.2*running);}",
    }),
    scene,
    3,
  );
  rain.frustumCulled = false;

  // ---------- size ----------

  const sharpness = createSharpness(Math.min(devicePixelRatio || 1, 1.5));
  const view = { width: 1, height: 1 }; // what the camera sees at the bottle
  let sized = "";
  function drawWord(tall, width, height) {
    const pixels = 2048 / Math.max(width, height);
    wordCanvas.width = Math.round(width * pixels);
    wordCanvas.height = Math.round(height * pixels);
    const pen = wordCanvas.getContext("2d");
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, wordCanvas.width, wordCanvas.height);
    pen.fillStyle = "#fff";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    const line = (text, fill, y, biggest) => {
      pen.font = `300 100px ${font}`;
      const size = Math.min((100 * fill * wordCanvas.width) / pen.measureText(text).width, biggest * pixels);
      pen.font = `300 ${size}px ${font}`;
      pen.fillText(text, wordCanvas.width / 2, wordCanvas.height / 2 - (y - wall.position.y) * pixels);
    };
    if (tall) {
      line("AFTER", 0.9, 1.42, 1.6);
      line("RAIN", 0.9, -0.1, 1.9);
    } else line("AFTERRAIN", 0.92, 0.125, 1.45);
    // A new texture, because a used one cannot change size.
    wall.material.uniforms.map.value?.dispose();
    wall.material.uniforms.map.value = new THREE.CanvasTexture(wordCanvas);
  }
  function fit() {
    const w = box.clientWidth;
    const h = box.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(sharpness.ratio);
    renderer.setSize(w, h, false);
    if (sized === `${w}x${h}`) return;
    sized = `${w}x${h}`;
    const aspect = w / h;
    camera.aspect = aspect;
    const tall = aspect < TALL;
    const up = tall ? 0.13 : 0;
    camera.position.set(0, 0.45, tall ? Math.min(17, Math.max(14, 8.2 / aspect)) : 8.6);
    camera.lookAt(0, 0.22, 0);
    camera.setViewOffset(w, h, 0, up * h, w, h);
    camera.updateProjectionMatrix();
    const per = 2 * Math.tan(THREE.MathUtils.degToRad(12));
    view.height = camera.position.z * per;
    view.width = view.height * aspect;
    const away = camera.position.z - WALL_Z;
    const height = away * per * 1.06;
    // Phones: the picture moves up to leave room for the text, so the wall must reach lower.
    const wallHeight = height * (1 + 2 * up);
    wall.position.set(0, 0.45 - (0.23 * away) / camera.position.z, WALL_Z);
    wall.scale.set(height * aspect, wallHeight, 1);
    wall.material.uniforms.size.value.set(height * aspect, wallHeight);
    rain.material.uniforms.tall.value = Math.max(7, wallHeight * 1.1);
    drawWord(tall, height * aspect, wallHeight);
  }

  // ---------- each frame ----------

  const pairs = Object.fromEntries(Object.entries(COLORS).map(([name, pair]) => [name, pair.map((c) => new Color(c))]));
  // These go to the screen as they are, so they stay in screen colours.
  const raw = [["rimDark", rimColors.dark], ["rimLight", rimColors.light], ...Object.entries(wallColors)];
  for (const [name] of raw) pairs[name].forEach((c) => c.convertLinearToSRGB());
  const tint = (name, color, warm) => color.lerpColors(...pairs[name], warm);
  const drag = { from: null, value: 0, speed: 0, home: null };
  const mouse = { x: 0, y: 0, toX: 0, toY: 0 };
  let time = 0;

  const spots2d = [[parts.spray, 1.29], [parts.cap, 1.32], [parts.liquid, 0]];
  function paint(values) {
    const { turn, warm } = values;
    wall.material.uniforms.shown.value = values.word;
    for (const [name, uniform] of raw) tint(name, uniform.value, warm);
    const gold = 1 - (1 - warm) ** 3; // the liquid turns before the background does
    rimColors.glow.value = warm;
    tint("liquid", liquid.attenuationColor, gold);
    tint("key", key.color, warm);
    tint("back", back.color, warm);
    tint("shine", shell.specularColor, warm);
    tint("metal", metal.color, warm);
    tint("pebble", pebble.color, gold);
    liquid.attenuationDistance = 1 / mix(1 / 6, 1 / 0.6, gold);
    liquid.emissiveIntensity = 1.1 * gold;
    liquid.thickness = mix(0.3, 1.5, (1 - warm) ** 12); // bends the word less, so it reads while the parts cross it
    stillWater.emissiveIntensity = runningWater.emissiveIntensity = 0.35 * gold; // or they look like dark specks on the liquid
    // The edge reflection of glass is always white, so the warm side leans on the front one, which takes the tint.
    shell.ior = mix(1.5, 2.2, warm);
    shell.specularIntensity = mix(1, 0.4, warm);
    shell.envMapIntensity = mix(1.7, 3.2, warm);
    key.intensity = 1.6 + 0.6 * warm;
    back.intensity = 1.5 + 2.5 * warm;
    wet.value = 1 - 0.65 * warm;
    running.value = Math.max(0.001, 1 - warm);

    const { open, scale, angle, x, y } = pose(values, view.width, view.height);
    lean.position.set(x, y, 0);
    lean.scale.setScalar(scale);
    lean.rotation.set(mouse.y * 0.035, mouse.x * 0.05, -angle);
    body.rotation.y = YAW + turn * Math.PI * 2 + drag.value * values.sink + // turned by hand, it would poke through the box
       Math.sin(time * 0.5) * 0.035;
    const float = Math.sin(time * 1.1) * 0.02;
    parts.cap.position.y = (TRAVEL.cap + float) * values.cap;
    parts.spray.position.y = (TRAVEL.spray + Math.sin(time * 1.1 + 1.3) * 0.02) * values.spray;
    parts.liquid.position.y = (TRAVEL.liquid + float) * values.liquid;
    hollow.material.uniforms.strength.value = 0.75 * values.liquid;
    skin.material.uniforms.strength.value = 0.8 * values.liquid;
    neck.visible = values.spray > 0;
    shadow.material.opacity = (1 - open) * values.settle * (1 - values.ring);
    shadow.visible = shadow.material.opacity > 0;
    chest.visible = values.sink < 1;
    chest.position.y = BOX.top - values.sink * view.height;
    chest.rotation.copy(lean.rotation);
    for (const { flap, side } of flaps) flap.rotation.z = -side * mix(1.25, 2.3, values.flaps);
    renderer.render(scene, camera);
    if (open > 0)
      onPoints(
        spots2d.map(([part, height]) => {
          part.localToWorld(point.set(0.07, height, 0)).project(camera);
          return [((point.x + 1) / 2) * box.clientWidth, ((1 - point.y) / 2) * box.clientHeight];
        }),
      );
  }

  // Turned by hand: rolls on a little after release. Scrolling brings it back to the front.
  function turnByHand(dt) {
    if (drag.from !== null) return true;
    if (drag.home !== null) {
      drag.value = mix(drag.home, drag.value, Math.exp(-dt * 5));
      if (Math.abs(drag.value - drag.home) < 1e-3) {
        drag.value = 0; // a whole number of turns, so it looks the same
        drag.home = null;
      }
      return true;
    }
    drag.value += drag.speed * dt;
    drag.speed *= Math.exp(-dt * 3.7);
    if (Math.abs(drag.speed) < 0.01) drag.speed = 0;
    return drag.speed !== 0;
  }

  // Turns back to the front by the shortest way.
  function faceFront() {
    if (drag.value !== 0) drag.home = Math.round(drag.value / (Math.PI * 2)) * Math.PI * 2;
    drag.speed = 0;
  }

  const scroll = { value: 0, speed: 0 };
  let target = 0;
  let visible = false;
  let last = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const ms = last ? now - last : 0;
    last = now;
    const dt = Math.min(ms / 1000, 0.05);
    time += dt;
    slide(dt);
    const ease = 1 - Math.exp(-dt * 4);
    mouse.x += (mouse.toX - mouse.x) * ease;
    mouse.y += (mouse.toY - mouse.y) * ease;
    const before = target;
    target = progress();
    if (target !== before) faceFront();
    spring(scroll, target, dt);
    const moving = [scroll.value !== target, turnByHand(dt)].includes(true);
    if (ms && sharpness.frame(ms, !moving)) fit();
    paint(story(scroll.value));
  }
  function wake() {
    cancelAnimationFrame(raf);
    last = 0;
    if (visible && !document.hidden) raf = requestAnimationFrame(loop);
  }

  // ---------- behind the still picture ----------

  const pause = () => new Promise((resolve) => setTimeout(resolve));
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y;cursor:grab";
  canvas.setAttribute("aria-hidden", "true");
  fit();
  await renderer.compileAsync(scene, camera);
  signal.throwIfAborted();
  // Draw every main position once, so the first scroll does not stutter.
  for (const p of [0.12, 0.25, 0.55, ...REST]) {
    paint(story(p));
    await pause();
    signal.throwIfAborted();
  }
  // Time the heaviest positions, and lower the sharpness before anyone sees it.
  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  for (let round = 0; round < 3 && sharpness.ratio > 0.8; round++) {
    const times = [];
    for (const p of [REST[0], REST[2]])
      for (let i = 0; i < 5; i++) {
        const start = performance.now();
        paint(story(p));
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // waits for the picture to be finished
        if (i > 0) times.push(performance.now() - start);
      }
    const typical = times.sort((a, b) => a - b)[times.length >> 1];
    if (typical < 11) break;
    sharpness.lower(sharpness.ratio * Math.max(0.72, Math.sqrt(10 / typical)));
    fit();
    await pause();
    signal.throwIfAborted();
  }
  if (gl.isContextLost()) throw new Error("The graphics context was lost");

  scroll.value = target = progress(); // the page may already be scrolled
  paint(story(scroll.value));
  box.append(canvas);

  // ---------- input ----------

  const listen = (target, type, handler) => target.addEventListener(type, handler, { signal, passive: true });
  listen(canvas, "pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    Object.assign(drag, { from: event.clientX, at: event.timeStamp, speed: 0, home: null });
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
  });
  listen(canvas, "pointermove", (event) => {
    if (drag.from === null || !event.isPrimary) return;
    const move = (event.clientX - drag.from) * 0.008;
    const seconds = Math.max(0.004, (event.timeStamp - drag.at) / 1000);
    drag.value += move;
    drag.speed = Math.max(-8, Math.min(8, mix(drag.speed, move / seconds, 0.5)));
    drag.from = event.clientX;
    drag.at = event.timeStamp;
  });
  const drop = (event) => {
    if (drag.from === null || !event.isPrimary) return;
    if (event.timeStamp - drag.at > 80) drag.speed = 0; // held still before letting go
    drag.from = null;
    canvas.style.cursor = "grab";
  };
  listen(canvas, "pointerup", drop);
  listen(canvas, "pointercancel", drop);
  listen(window, "pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    mouse.toX = (event.clientX / innerWidth) * 2 - 1;
    mouse.toY = (event.clientY / innerHeight) * 2 - 1;
  });
  listen(document, "pointerleave", () => (mouse.toX = mouse.toY = 0));
  listen(document, "visibilitychange", wake);

  const sizes = new ResizeObserver(() => {
    fit();
    paint(story(scroll.value)); // resizing clears the canvas
  });
  sizes.observe(box);
  const views = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  });
  views.observe(box);
  watchers.push(sizes, views);
}
