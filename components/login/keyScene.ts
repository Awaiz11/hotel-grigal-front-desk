import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/**
 * One brass key and its tag on a lacquered wall, hanging as two pendulums from
 * the same ring. It can be pushed, or grabbed and let go.
 */
export interface KeyScene {
  setNight: (night: boolean) => void;
  /** Lifts the key off its hook. Resolves when it has left the wall. */
  take: () => Promise<void>;
  dispose: () => void;
}

const FONT = '"Special Gothic Variable"';

const TAG = { width: 1.42, height: 2.86, tip: 0.78, depth: 0.1, hole: 0.3 };

export async function mountKeyScene(
  canvas: HTMLCanvasElement,
  options: { night: boolean; still: boolean },
): Promise<KeyScene> {
  await document.fonts.load(`700 condensed 80px ${FONT}`, "Grigal").catch(() => {});

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = pmrem.fromScene(new RoomEnvironment(), 0.05);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);

  /* ---------------------------------------------------------- materials */

  // Metal needs the room to reflect; the painted wall should mostly show the lamp.
  const envMap = room.texture;
  const brass = new THREE.MeshStandardMaterial({ color: "#dba94f", metalness: 1, roughness: 0.22, envMap });
  const darkBrass = new THREE.MeshStandardMaterial({ color: "#b98a37", metalness: 1, roughness: 0.34, envMap });
  const acrylic = new THREE.MeshPhysicalMaterial({
    color: "#ee9a0a",
    roughness: 0.38,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMap,
  });
  const lacquer = new THREE.MeshPhysicalMaterial({
    color: "#7b2a3a",
    roughness: 0.66,
    specularIntensity: 0.4,
    envMap,
  });
  const print = new THREE.MeshPhysicalMaterial({
    map: engraving(renderer.capabilities.getMaxAnisotropy()),
    transparent: true,
    roughness: 0.5,
    specularIntensity: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  /* --------------------------------------------------------------- wall */

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), lacquer);
  wall.position.z = -0.34;
  wall.receiveShadow = true;
  scene.add(wall);

  /* --------------------------------------------------------------- hook */

  const HOOK_Y = 1.86;
  const hook = new THREE.Group();
  const rose = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0.37, 0],
        [0.36, 0.05],
        [0.3, 0.1],
        [0.2, 0.13],
        [0.12, 0.165],
        [0, 0.17],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      56,
    ),
    darkBrass,
  );
  rose.rotation.x = Math.PI / 2;
  rose.position.set(0, HOOK_Y + 0.28, -0.34);
  const arm = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, HOOK_Y + 0.28, -0.3),
        new THREE.Vector3(0, HOOK_Y + 0.27, 0.02),
        new THREE.Vector3(0, HOOK_Y + 0.12, 0.26),
        new THREE.Vector3(0, HOOK_Y - 0.06, 0.3),
        new THREE.Vector3(0, HOOK_Y - 0.12, 0.42),
        new THREE.Vector3(0, HOOK_Y + 0.02, 0.54),
      ]),
      48,
      0.058,
      18,
    ),
    brass,
  );
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.095, 28, 20), brass);
  knob.position.set(0, HOOK_Y + 0.05, 0.55);
  hook.add(rose, arm, knob);
  scene.add(hook);

  /* ------------------------------------------------- ring, tag and key */

  const RING = 0.34;
  const hanging = new THREE.Group();
  hanging.position.set(0, HOOK_Y - 0.06, 0.36);
  scene.add(hanging);

  const ring = new THREE.Group();
  const loop = new THREE.Mesh(new THREE.TorusGeometry(RING, 0.034, 18, 72), brass);
  loop.position.y = -RING + 0.02;
  loop.rotation.y = 0.96;
  ring.add(loop);
  hanging.add(ring);

  const joint = -RING * 2 + 0.06;
  const tag = new THREE.Group();
  tag.position.y = joint;
  tag.add(...buildTag(acrylic, brass, print));
  ring.add(tag);

  const key = new THREE.Group();
  key.position.set(0, joint, -0.2);
  key.add(...buildKey(brass));
  ring.add(key);

  hanging.traverse((object) => {
    if (object instanceof THREE.Mesh) object.castShadow = true;
  });
  hook.traverse((object) => {
    if (object instanceof THREE.Mesh) object.castShadow = true;
  });

  /* -------------------------------------------------------------- light */

  const lamp = new THREE.SpotLight("#ffffff", 1, 40, 0.52, 0.9, 1.6);
  lamp.position.set(-3.4, 6.2, 7.4);
  lamp.target.position.set(0.3, -0.5, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.radius = 7;
  lamp.shadow.bias = -0.0006;
  lamp.shadow.camera.near = 3;
  lamp.shadow.camera.far = 16;
  const fill = new THREE.DirectionalLight("#dfeaf0", 1);
  fill.position.set(5, 1.5, 6);
  scene.add(lamp, lamp.target, fill);

  const setNight = (night: boolean) => {
    lamp.color.set(night ? "#ffd09a" : "#fff4ea");
    lamp.intensity = night ? 84 : 92;
    lamp.angle = night ? 0.4 : 0.6;
    lamp.penumbra = night ? 1 : 0.9;
    lamp.position.set(night ? -0.6 : -3.4, night ? 7 : 6.2, night ? 6 : 7.4);
    fill.intensity = night ? 0.14 : 0.62;
    fill.color.set(night ? "#7fb4d0" : "#e6eef2");
    brass.envMapIntensity = night ? 0.62 : 1.05;
    darkBrass.envMapIntensity = night ? 0.45 : 0.9;
    acrylic.envMapIntensity = night ? 0.12 : 0.3;
    lacquer.envMapIntensity = night ? 0.02 : 0.05;
    wake();
  };

  /* ----------------------------------------------------------- movement */

  // Angles are measured from straight down, in radians.
  const state = { ring: 0, ringV: 0, tag: 0, tagV: 0, key: 0, keyV: 0, twist: 0, twistV: 0, lean: 0, leanV: 0 };
  let grabbed: { angle: number } | null = null;
  let lookX = 0;
  let taking: { from: number; done: () => void } | null = null;
  let frame = 0;
  let last = 0;
  let alive = true;

  const move = (dt: number) => {
    const s = state;
    const ringPull = grabbed ? 150 * (grabbed.angle - s.ring) - 17 * s.ringV : -15 * s.ring - 0.5 * s.ringV;
    s.ringV += ringPull * dt;
    s.ring += s.ringV * dt;
    s.tagV += (-20 * s.tag - 0.8 * s.tagV + 5 * (s.ringV - s.tagV) + (grabbed ? 30 * (s.ring - s.tag) : 0)) * dt;
    s.tag += s.tagV * dt;
    s.keyV += (-29 * s.key - 0.8 * s.keyV + 4 * (s.ringV - s.keyV)) * dt;
    s.key += s.keyV * dt;
    s.twistV += (24 * (lookX * 0.5 - s.twist) - 3.2 * s.twistV + s.tagV * 1.6) * dt;
    s.twist += s.twistV * dt;
    s.leanV += (-16 * s.lean - 1.4 * s.leanV) * dt;
    s.lean += s.leanV * dt;
  };

  const pose = () => {
    const s = state;
    ring.rotation.z = s.ring;
    ring.rotation.x = Math.max(-0.02, s.lean);
    tag.rotation.z = s.tag - s.ring - 0.05;
    tag.rotation.y = s.twist;
    key.rotation.z = s.key - s.ring + 0.5;
    key.rotation.y = s.twist * 0.6 - 0.15;
  };

  const draw = (now: number) => {
    if (!alive) return;
    let left = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    while (left > 0) {
      move(Math.min(left, 0.008));
      left -= 0.008;
    }
    pose();

    if (taking) {
      const t = Math.min(1, (now - taking.from) / 460);
      const off = 1 - (1 - t) ** 3;
      hanging.position.y = HOOK_Y - 0.06 + Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * 0.42 + off * 1.1;
      hanging.position.z = 0.36 + t * t * 5.2;
      hanging.rotation.z = off * -0.32;
      if (t === 1) {
        taking.done();
        taking = null;
      }
    }

    renderer.render(scene, camera);
    const s = state;
    const energy =
      Math.abs(s.ringV) + Math.abs(s.tagV) + Math.abs(s.keyV) + Math.abs(s.twistV) + Math.abs(s.leanV) +
      Math.abs(s.ring) + Math.abs(s.twist - lookX * 0.5);
    frame = energy > 0.004 || grabbed || taking ? requestAnimationFrame(draw) : 0;
  };

  const wake = () => {
    if (frame || !alive) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the whole key in view, with room to swing.
    const tall = 5 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const across = 3.9 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    camera.position.set(0.1, 0.42, Math.max(tall, across));
    camera.lookAt(0.1, 0.5, 0);
    camera.updateProjectionMatrix();
    wake();
  };

  /* ------------------------------------------------------------ pointer */

  const angleTo = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const pivot = hanging.position.clone().project(camera);
    const px = box.left + ((pivot.x + 1) / 2) * box.width;
    const py = box.top + ((1 - pivot.y) / 2) * box.height;
    return THREE.MathUtils.clamp(Math.atan2(event.clientX - px, Math.max(30, event.clientY - py)), -0.95, 0.95);
  };
  const near = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return Math.abs((event.clientX - box.left) / box.width - 0.5) * box.width < box.height * 0.22;
  };

  const down = (event: PointerEvent) => {
    if (!near(event)) return;
    grabbed = { angle: angleTo(event) };
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
    wake();
  };
  const drag = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    lookX = THREE.MathUtils.clamp(((event.clientX - box.left) / box.width - 0.5) * 2, -1, 1);
    if (grabbed) {
      grabbed.angle = angleTo(event);
    } else if (near(event)) {
      canvas.style.cursor = "grab";
      state.ringV += THREE.MathUtils.clamp(event.movementX, -30, 30) * 0.011;
      state.leanV += THREE.MathUtils.clamp(event.movementY, -30, 30) * -0.004;
    } else {
      canvas.style.cursor = "";
    }
    wake();
  };
  const release = () => {
    grabbed = null;
    canvas.style.cursor = "";
    wake();
  };
  const away = () => {
    lookX = 0;
    if (!grabbed) wake();
  };

  if (!options.still) {
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", drag);
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("pointerleave", away);
    // Someone has just hung it up.
    state.ringV = 1.5;
    state.twistV = 1.2;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  setNight(options.night);
  resize();

  return {
    setNight,
    take: () =>
      new Promise((done) => {
        if (options.still) return done();
        grabbed = null;
        taking = { from: performance.now(), done };
        wake();
      }),
    dispose: () => {
      alive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", drag);
      canvas.removeEventListener("pointerup", release);
      canvas.removeEventListener("pointercancel", release);
      canvas.removeEventListener("pointerleave", away);
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const material = object.material as THREE.MeshPhysicalMaterial;
        material.map?.dispose();
        material.dispose();
      });
      room.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

/* ------------------------------------------------------------- the parts */

/** The tag outline, with its hanging hole at the origin. */
function tagShape(inset = 0) {
  const w = TAG.width / 2 - inset;
  const top = TAG.hole - inset * 1.25;
  const bottom = TAG.hole - TAG.height + inset * 1.25;
  const upper = TAG.hole - TAG.tip;
  const lower = TAG.hole - TAG.height + TAG.tip;
  const corners: [number, number][] = [
    [0, top],
    [w, upper],
    [w, lower],
    [0, bottom],
    [-w, lower],
    [-w, upper],
  ];
  const shape = new THREE.Shape();
  corners.forEach((corner, i) => {
    const before = corners[(i + corners.length - 1) % corners.length];
    const after = corners[(i + 1) % corners.length];
    const toward = (to: [number, number], distance: number): [number, number] => {
      const length = Math.hypot(to[0] - corner[0], to[1] - corner[1]);
      return [corner[0] + ((to[0] - corner[0]) * distance) / length, corner[1] + ((to[1] - corner[1]) * distance) / length];
    };
    const soft = i === 0 || i === 3 ? 0.2 : 0.17;
    const enter = toward(before, soft);
    const leave = toward(after, soft);
    if (i === 0) shape.moveTo(...enter);
    else shape.lineTo(...enter);
    shape.quadraticCurveTo(corner[0], corner[1], ...leave);
  });
  shape.closePath();
  return shape;
}

function buildTag(material: THREE.Material, metal: THREE.Material, print: THREE.Material) {
  const shape = tagShape();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.105, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const plate = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: TAG.depth,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.028,
      bevelSegments: 5,
      curveSegments: 28,
    }),
    material,
  );
  plate.position.z = -TAG.depth / 2;

  const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.026, 14, 44), metal);
  eyelet.position.z = TAG.depth / 2 + 0.024;

  const face = new THREE.Mesh(new THREE.PlaneGeometry(TAG.width, TAG.height), print);
  face.position.set(0, TAG.hole - TAG.height / 2, TAG.depth / 2 + 0.0295);
  face.castShadow = false;

  return [plate, eyelet, face];
}

/** The words and the line pressed into the front of the tag. */
function engraving(anisotropy: number) {
  const scale = 640;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(TAG.width * scale);
  canvas.height = Math.round(TAG.height * scale);
  const ink = canvas.getContext("2d")!;
  const toX = (x: number) => (x + TAG.width / 2) * scale;
  const toY = (y: number) => (TAG.hole - y) * scale;

  ink.strokeStyle = "#57101f";
  ink.globalAlpha = 0.72;
  ink.lineWidth = 7;
  ink.lineJoin = "round";
  ink.beginPath();
  tagShape(0.105)
    .getPoints(24)
    .forEach((p, i) => (i ? ink.lineTo(toX(p.x), toY(p.y)) : ink.moveTo(toX(p.x), toY(p.y))));
  ink.closePath();
  ink.stroke();

  ink.globalAlpha = 1;
  ink.fillStyle = "#57101f";
  ink.textAlign = "center";
  const write = (text: string, y: number, size: number, width: number, weight = 700) => {
    ink.font = `${weight} condensed ${size}px ${FONT}, "Arial Narrow", sans-serif`;
    const measured = ink.measureText(text).width;
    if (measured > width) ink.font = `${weight} condensed ${(size * width) / measured}px ${FONT}, "Arial Narrow", sans-serif`;
    ink.fillText(text, canvas.width / 2, toY(y));
  };
  write("Hotel", -0.74, 176, 700);
  write("Grigal", -1.2, 356, 700);
  write("Found me?", -1.6, 92, 560, 600);
  write("Post me back.", -1.76, 92, 560, 600);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

function buildKey(material: THREE.Material) {
  const parts: THREE.Mesh[] = [];
  const add = (geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parts.push(mesh);
    return mesh;
  };

  // The bow: three open rings, joined where the shaft begins.
  for (const [x, y, r] of [
    [0, -0.13, 0.22],
    [-0.27, -0.47, 0.215],
    [0.27, -0.47, 0.215],
  ]) {
    add(new THREE.TorusGeometry(r, 0.052, 18, 60), x, y);
  }
  add(new THREE.SphereGeometry(0.1, 24, 18), 0, -0.52);

  add(new THREE.CylinderGeometry(0.066, 0.066, 1.95, 28), 0, -1.52);
  for (const [y, r] of [
    [-0.74, 0.135],
    [-0.83, 0.105],
    [-2.12, 0.092],
  ]) {
    const collar = add(new THREE.TorusGeometry(r * 0.72, r * 0.4, 14, 36), 0, y);
    collar.rotation.x = Math.PI / 2;
  }
  add(new THREE.SphereGeometry(0.075, 22, 16), 0, -2.5);

  // The bit, with a ward cut out of it.
  const bit = new THREE.Shape();
  (
    [
      [0, 0],
      [0.4, 0],
      [0.4, -0.13],
      [0.25, -0.13],
      [0.25, -0.2],
      [0.4, -0.2],
      [0.4, -0.36],
      [0.13, -0.36],
      [0.13, -0.29],
      [0, -0.29],
    ] as [number, number][]
  ).forEach(([x, y], i) => (i ? bit.lineTo(x, y) : bit.moveTo(x, y)));
  bit.closePath();
  add(
    new THREE.ExtrudeGeometry(bit, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3,
    }),
    0.04,
    -2.08,
    -0.025,
  );
  return parts;
}
