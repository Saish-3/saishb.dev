import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass";
import { PLAYERS } from "../content";

interface Flight {
  from: number;
  to: number;
  shoot: boolean;
  startedAt: number;
  duration: number;
}

interface Props {
  activeIndex: number;
  completedPasses: number;
  flight: Flight | null;
  goal: boolean;
  descentRef: { current: number };
  resetKey: number;
  ballScreenRef: { current: HTMLDivElement | null };
  onUnavailable: () => void;
}

const PITCH_LENGTH = 105;
const PITCH_WIDTH = 68;
const HALF_LENGTH = PITCH_LENGTH / 2;
const HALF_WIDTH = PITCH_WIDTH / 2;
const lime = 0xc5f36b;
const offWhite = 0xf2f2ea;
const deepGreen = 0x071b13;
const CROWD_CAPACITY = 16000;
const finalGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 1 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrain;
    varying vec2 vUv;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float luminance = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
      float shadows = 1.0 - smoothstep(0.035, 0.48, luminance);
      float highlights = smoothstep(0.58, 0.94, luminance);
      color.rgb += vec3(-0.006, 0.012, 0.002) * shadows;
      color.rgb += vec3(0.012, 0.004, -0.006) * highlights;
      float radius = length((vUv - 0.5) * vec2(1.0, 0.88));
      float vignette = smoothstep(0.26, 0.82, radius) * 0.28;
      color.rgb *= 1.0 - vignette;
      float grain = hash(gl_FragCoord.xy + fract(uTime) * 8192.0) - 0.5;
      color.rgb += grain * 0.018 * uGrain;
      gl_FragColor = color;
    }
  `,
};

function makeGrassTexture(maxAnisotropy: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 4096;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to create the pitch grass texture.");
  ctx.fillStyle = "#315d3b";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const stripeWidth = canvas.width / 18;
  for (let i = 0; i < 18; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(197,230,183,.055)" : "rgba(3,20,10,.035)";
    ctx.fillRect(i * stripeWidth, 0, stripeWidth, canvas.height);
  }
  for (let i = 0; i < 42; i += 1) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const radius = 120 + Math.random() * 520;
    const patch = ctx.createRadialGradient(x, y, 0, x, y, radius);
    patch.addColorStop(0, Math.random() > 0.5 ? "rgba(125,155,91,.09)" : "rgba(5,24,12,.1)");
    patch.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = patch;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  for (const [x, y, radius] of [
    [canvas.width / 2, canvas.height / 2, 410],
    [canvas.width / 2, 430, 250],
    [canvas.width / 2, canvas.height - 430, 250],
  ]) {
    const wear = ctx.createRadialGradient(x, y, radius * 0.18, x, y, radius);
    wear.addColorStop(0, "rgba(183,178,112,.16)");
    wear.addColorStop(0.65, "rgba(141,150,87,.09)");
    wear.addColorStop(1, "rgba(141,150,87,0)");
    ctx.fillStyle = wear;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  const edge = ctx.createLinearGradient(0, 0, canvas.width, 0);
  edge.addColorStop(0, "rgba(2,12,7,.25)");
  edge.addColorStop(0.08, "rgba(2,12,7,0)");
  edge.addColorStop(0.92, "rgba(2,12,7,0)");
  edge.addColorStop(1, "rgba(2,12,7,.25)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 36000; i += 1) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const length = 2 + Math.random() * 8;
    ctx.strokeStyle = Math.random() > 0.5 ? "rgba(196,216,151,.055)" : "rgba(3,19,10,.08)";
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 2, y + length);
    ctx.stroke();
  }
  for (let i = 0; i < 52000; i += 1) {
    const shade = Math.random() > 0.5 ? "255,255,255" : "0,0,0";
    ctx.fillStyle = `rgba(${shade},${Math.random() * 0.035})`;
    ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 1, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = bumpCanvas.height = 1024;
  const bumpContext = bumpCanvas.getContext("2d");
  if (!bumpContext) throw new Error("Unable to create the pitch normal texture.");
  bumpContext.fillStyle = "#808080";
  bumpContext.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 12000; i += 1) {
    const shade = 90 + Math.random() * 75;
    bumpContext.fillStyle = `rgb(${shade},${shade},${shade})`;
    bumpContext.fillRect(Math.random() * 1024, Math.random() * 1024, 1, 2 + Math.random() * 4);
  }
  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.wrapS = bumpTexture.wrapT = THREE.RepeatWrapping;
  bumpTexture.anisotropy = Math.min(4, maxAnisotropy);
  return { texture, bumpTexture };
}

function makeSky() {
  const geometry = new THREE.SphereGeometry(360, 32, 16);
  const colors: number[] = [];
  const position = geometry.attributes.position;
  const horizon = new THREE.Color(0x10251c);
  const zenith = new THREE.Color(0x010503);
  for (let i = 0; i < position.count; i += 1) {
    const height = THREE.MathUtils.clamp((position.getY(i) / 360 + 0.05) * 1.8, 0, 1);
    const color = horizon.clone().lerp(zenith, height);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }),
  );
  dome.renderOrder = -10;
  const starPositions: number[] = [];
  for (let i = 0; i < 260; i += 1) {
    const y = Math.random() * 0.95 - 0.2;
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.sqrt(1 - y * y) * 345;
    starPositions.push(Math.cos(angle) * radius, y * 345, Math.sin(angle) * radius);
  }
  const starsGeometry = new THREE.BufferGeometry();
  starsGeometry.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starsGeometry,
    new THREE.PointsMaterial({ color: 0x9ca99d, size: 0.42, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  stars.renderOrder = -9;
  return { dome, stars };
}

function makeCrowdMaterial(uniforms: {
  time: { value: number };
  animation: { value: number };
  goal: { value: number };
  goalTime: { value: number };
}) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCrowdTime = uniforms.time;
    shader.uniforms.uCrowdAnimation = uniforms.animation;
    shader.uniforms.uCrowdGoal = uniforms.goal;
    shader.uniforms.uCrowdGoalTime = uniforms.goalTime;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      uniform float uCrowdTime;
      uniform float uCrowdAnimation;
      uniform float uCrowdGoal;
      uniform float uCrowdGoalTime;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float crowdPhase = float(gl_InstanceID) * 2.39996;
        float crowdBob = sin(uCrowdTime * 2.2 + crowdPhase) * 0.022 * uCrowdAnimation;
        float crowdNear = exp(-abs(instanceMatrix[3].z - 57.0) * 0.045);
        float crowdWave = crowdNear * uCrowdGoal * exp(-uCrowdGoalTime * 1.3)
          * max(0.0, sin(uCrowdGoalTime * 9.0 - abs(instanceMatrix[3].x) * 0.035)) * 0.42;
        transformed.y += crowdBob + crowdWave;
      #endif`,
    );
  };
  return material;
}

function addBeam(
  scene: THREE.Object3D,
  start: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  radialSegments = 6,
) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, direction.length(), radialSegments),
    material,
  );
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  scene.add(mesh);
  return mesh;
}

function addPitchStrip(
  scene: THREE.Scene,
  start: THREE.Vector3,
  end: THREE.Vector3,
  material: THREE.Material,
  width = 0.12,
) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(direction.length(), 0.018, width), material);
  strip.position.copy(start).add(end).multiplyScalar(0.5);
  strip.position.y = 0.025;
  strip.rotation.y = -Math.atan2(direction.z, direction.x);
  scene.add(strip);
  return strip;
}

function playerPosition(index: number) {
  const player = PLAYERS[index];
  return new THREE.Vector3(
    ((player.y / 100) - 0.5) * PITCH_WIDTH,
    0,
    -HALF_LENGTH + (player.x / 100) * PITCH_LENGTH,
  );
}

function makeGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to create the stadium glow texture.");
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,248,218,.75)");
  gradient.addColorStop(0.18, "rgba(255,248,218,.28)");
  gradient.addColorStop(1, "rgba(255,248,218,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function makeBallTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to create the football texture.");
  ctx.fillStyle = "#f2f2ea";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#17201b";
  for (let row = 0; row < 7; row += 1) {
    for (let column = 0; column < 14; column += 1) {
      const cx = column * 38 + (row % 2) * 19;
      const cy = row * 38 - 12;
      ctx.beginPath();
      for (let point = 0; point < 5; point += 1) {
        const angle = -Math.PI / 2 + (point * Math.PI * 2) / 5;
        const x = cx + Math.cos(angle) * 12;
        const y = cy + Math.sin(angle) * 12;
        if (point === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeAdTexture(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;
  paintAdTexture(canvas, text, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function paintAdTexture(canvas: HTMLCanvasElement, text: string, index: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to create the advertising board texture.");
  ctx.fillStyle = "#06130d";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = index % 2 === 0 ? "#c5f36b" : "#f2f2ea";
  ctx.fillRect(8, 8, canvas.width - 16, 5);
  ctx.fillRect(8, canvas.height - 13, canvas.width - 16, 5);
  ctx.fillStyle = "#f2f2ea";
  ctx.font = "bold 48px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
}

function addLine(scene: THREE.Scene, points: THREE.Vector3[], material: THREE.LineBasicMaterial) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const line = new THREE.Line(geometry, material);
  scene.add(line);
  return line;
}

function createScene(maxAnisotropy: number) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030b08);
  scene.fog = new THREE.FogExp2(0x07130e, 0.0065);
  const sky = makeSky();
  scene.add(sky.dome, sky.stars);

  const { texture: grassTexture, bumpTexture } = makeGrassTexture(maxAnisotropy);
  const grassMaterial = new THREE.MeshStandardMaterial({
    map: grassTexture,
    bumpMap: bumpTexture,
    bumpScale: 0.035,
    roughness: 0.9,
    metalness: 0,
  });
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(PITCH_WIDTH, PITCH_LENGTH), grassMaterial);
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.08;
  grass.receiveShadow = true;
  scene.add(grass);

  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH_WIDTH + 8, PITCH_LENGTH + 8),
    new THREE.MeshStandardMaterial({ color: 0x1b3828, roughness: 1 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.11;
  scene.add(apron);
  const trackShape = new THREE.Shape();
  trackShape.moveTo(-45, -63);
  trackShape.lineTo(45, -63);
  trackShape.lineTo(45, 63);
  trackShape.lineTo(-45, 63);
  trackShape.lineTo(-45, -63);
  const trackHole = new THREE.Path();
  trackHole.moveTo(-39, -57);
  trackHole.lineTo(-39, 57);
  trackHole.lineTo(39, 57);
  trackHole.lineTo(39, -57);
  trackHole.lineTo(-39, -57);
  trackShape.holes.push(trackHole);
  const track = new THREE.Mesh(
    new THREE.ShapeGeometry(trackShape),
    new THREE.MeshStandardMaterial({ color: 0x101a15, roughness: 0.82, metalness: 0.12 }),
  );
  track.rotation.x = -Math.PI / 2;
  track.position.y = -0.12;
  scene.add(track);

  scene.add(new THREE.HemisphereLight(0xa6c3d1, 0x07140d, 0.32));
  const keyLight = new THREE.DirectionalLight(0xffe6c6, 3.2);
  keyLight.position.set(-22, 48, 23);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -48;
  keyLight.shadow.camera.right = 48;
  keyLight.shadow.camera.top = 68;
  keyLight.shadow.camera.bottom = -68;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 110;
  keyLight.shadow.bias = -0.00018;
  keyLight.shadow.normalBias = 0.035;
  scene.add(keyLight);

  const lineMaterial = new THREE.MeshStandardMaterial({
    color: 0xe7ede6,
    emissive: 0x25382d,
    emissiveIntensity: 0.45,
    roughness: 0.86,
  });
  const lineY = 0.025;
  const pitchLine = (a: [number, number], b: [number, number]) =>
    addPitchStrip(
      scene,
      new THREE.Vector3(a[0], lineY, a[1]),
      new THREE.Vector3(b[0], lineY, b[1]),
      lineMaterial,
    );
  const outline = [
    [-HALF_WIDTH, -HALF_LENGTH],
    [HALF_WIDTH, -HALF_LENGTH],
    [HALF_WIDTH, HALF_LENGTH],
    [-HALF_WIDTH, HALF_LENGTH],
  ] as Array<[number, number]>;
  outline.forEach((point, index) => pitchLine(point, outline[(index + 1) % outline.length]));
  pitchLine([-HALF_WIDTH, 0], [HALF_WIDTH, 0]);
  const addMarkingRing = (radius: number, x: number, z: number) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.06, radius + 0.06, 96),
      lineMaterial,
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, lineY, z);
    scene.add(ring);
  };
  addMarkingRing(9.15, 0, 0);
  const addBoxMark = (z: number, depth: number, width: number, toward: -1 | 1) => {
    const edge = z + toward * depth;
    pitchLine([-width / 2, z], [-width / 2, edge]);
    pitchLine([width / 2, z], [width / 2, edge]);
    pitchLine([-width / 2, edge], [width / 2, edge]);
    const six = z + toward * 5.5;
    pitchLine([-2.75, z], [-2.75, six]);
    pitchLine([2.75, z], [2.75, six]);
    pitchLine([-2.75, six], [2.75, six]);
  };
  addBoxMark(-HALF_LENGTH, 16.5, 40.3, 1);
  addBoxMark(HALF_LENGTH, 16.5, 40.3, -1);
  for (const x of [-HALF_WIDTH, HALF_WIDTH]) {
    for (const z of [-HALF_LENGTH, HALF_LENGTH]) {
      const arc = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 16, 1, 0, Math.PI / 2), lineMaterial);
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = x < 0 ? 0 : Math.PI / 2;
      arc.position.set(x, lineY, z);
      scene.add(arc);
    }
  }

  const spotMaterial = new THREE.MeshBasicMaterial({ color: offWhite });
  const spotGeometry = new THREE.CircleGeometry(0.18, 12);
  [-HALF_LENGTH + 11, 0, HALF_LENGTH - 11].forEach((z) => {
    const spot = new THREE.Mesh(spotGeometry, spotMaterial);
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(0, 0.04, z);
    scene.add(spot);
  });
  const cornerMaterial = new THREE.LineBasicMaterial({ color: offWhite, opacity: 0.7, transparent: true });
  for (const x of [-HALF_WIDTH, HALF_WIDTH]) {
    for (const z of [-HALF_LENGTH, HALF_LENGTH]) {
      const start = x < 0 ? 0 : Math.PI / 2;
      const center = new THREE.Vector3(x, lineY, z);
      const arc = Array.from({ length: 13 }, (_, i) => {
        const a = start + (Math.PI / 2) * (i / 12);
        return new THREE.Vector3(center.x - Math.cos(a) * 1, lineY, center.z - Math.sin(a) * 1);
      });
      addLine(scene, arc, cornerMaterial);
    }
  }

  const boardMaterial = new THREE.MeshStandardMaterial({ color: deepGreen, emissive: 0x071b13 });
  const boardGeometry = new THREE.BoxGeometry(1, 1, 0.35);
  const endBoardLength = (PITCH_WIDTH - 9) / 2;
  const endBoardCenter = HALF_WIDTH - endBoardLength / 2;
  const boardConfigs = [
    { x: -endBoardCenter, z: -HALF_LENGTH - 0.7, length: endBoardLength, y: 1.2, rot: 0 },
    { x: endBoardCenter, z: -HALF_LENGTH - 0.7, length: endBoardLength, y: 1.2, rot: 0 },
    { x: -endBoardCenter, z: HALF_LENGTH + 0.7, length: endBoardLength, y: 1.2, rot: 0 },
    { x: endBoardCenter, z: HALF_LENGTH + 0.7, length: endBoardLength, y: 1.2, rot: 0 },
    { x: -HALF_WIDTH - 0.7, z: 0, length: PITCH_LENGTH + 1, y: 1.2, rot: Math.PI / 2 },
    { x: HALF_WIDTH + 0.7, z: 0, length: PITCH_LENGTH + 1, y: 1.2, rot: Math.PI / 2 },
  ];
  const adTextures: THREE.CanvasTexture[] = [];
  boardConfigs.forEach((config, index) => {
    const board = new THREE.Mesh(boardGeometry, boardMaterial);
    board.scale.set(config.length, 1.6, 1);
    board.position.set(config.x, config.y, config.z);
    board.rotation.y = config.rot;
    board.castShadow = true;
    scene.add(board);
    const adTexture = makeAdTexture(index % 3 === 0
      ? "THE MAKER'S XI"
      : index % 3 === 1 ? "SAISH BHUJBAL" : "EVERY POSITION HAS A PURPOSE");
    adTextures.push(adTexture);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(config.length * 0.96, 1.38), new THREE.MeshBasicMaterial({
      map: adTexture,
      side: THREE.DoubleSide,
      toneMapped: false,
    }));
    sign.position.set(config.x, config.y, config.z);
    sign.rotation.y = config.rot;
    sign.position.y += 0.02;
    scene.add(sign);
  });

  const standMaterial = new THREE.MeshStandardMaterial({ color: 0x101c17, roughness: 0.88 });
  const tierMaterial = new THREE.MeshStandardMaterial({ color: 0x182720, roughness: 0.88 });
  const stepMaterial = new THREE.MeshStandardMaterial({ color: 0x34433a, roughness: 0.82 });
  const railMaterial = new THREE.MeshStandardMaterial({ color: 0x526259, metalness: 0.62, roughness: 0.38 });
  const standGeometry = new THREE.BoxGeometry(1, 1, 1);
  const addTier = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const tier = new THREE.Mesh(standGeometry, tierMaterial);
    tier.position.set(x, y, z);
    tier.scale.set(sx, sy, sz);
    tier.castShadow = true;
    tier.receiveShadow = true;
    scene.add(tier);
  };
  for (const side of [-1, 1]) {
    for (let row = 0; row < 14; row += 1) {
      const x = side * (38 + row * 1.42);
      const y = 2.8 + row * 1.22;
      for (const z of [-43, -14, 14, 43]) addTier(x, y, z, 4.6, 1.05, 26);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 111), railMaterial);
      rail.position.set(side * (35.8 + row * 1.42), y + 0.5, 0);
      scene.add(rail);
      for (const z of [-28, 0, 28]) {
        const aisle = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.16, 1.8), stepMaterial);
        aisle.position.set(x, y + 0.58, z);
        scene.add(aisle);
      }
    }
    const roof = new THREE.Mesh(standGeometry, standMaterial);
    roof.position.set(side * 52, 23.8, 0);
    roof.scale.set(13, 1.8, 126);
    scene.add(roof);
    addTier(side * 51, 20.5, 0, 1.2, 5.2, 122);
    const trussTop = new THREE.Vector3(side * 46, 22.7, -61);
    const trussBottom = new THREE.Vector3(side * 46, 18.5, -61);
    addBeam(scene, trussTop, new THREE.Vector3(side * 46, 22.7, 61), 0.14, railMaterial);
    addBeam(scene, trussBottom, new THREE.Vector3(side * 46, 18.5, 61), 0.11, railMaterial);
    for (let z = -60; z < 60; z += 8) {
      addBeam(
        scene,
        new THREE.Vector3(side * 46, 18.5, z),
        new THREE.Vector3(side * 46, 22.7, z + 8),
        0.07,
        railMaterial,
      );
      const roofLamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.12, 0.34),
        new THREE.MeshBasicMaterial({ color: 0xffe6bd, toneMapped: false }),
      );
      roofLamp.position.set(side * 45.7, 22.7, z);
      scene.add(roofLamp);
    }
    for (const z of [-42, -14, 14, 42]) {
      const tunnel = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 3.4, 5.2),
        new THREE.MeshBasicMaterial({ color: 0x030907 }),
      );
      tunnel.position.set(side * 36.2, 4.1, z);
      scene.add(tunnel);
    }
  }
  for (const end of [-1, 1]) {
    const rows = end === -1 ? 9 : 5;
    for (let row = 0; row < rows; row += 1) {
      for (let segment = -4; segment <= 4; segment += 1) {
        const x = segment * 12;
        const curve = 9 * (1 - (x / 58) ** 2);
        const z = end * (60 + curve + row * 1.35);
        addTier(x, 2.6 + row * 1.2, z, 11.6, 1.05, 4.2);
      }
    }
    if (end === -1) {
      const farRoof = new THREE.Mesh(standGeometry, standMaterial);
      farRoof.position.set(0, 21.5, -76);
      farRoof.scale.set(116, 1.7, 10);
      scene.add(farRoof);
    }
  }

  const seatColors = [0x24382e, 0x2d4036, 0x33453c, 0x283b31].map((color) => new THREE.Color(color));
  const seatGeometry = new THREE.BoxGeometry(0.72, 0.14, 0.48);
  const seats = new THREE.InstancedMesh(
    seatGeometry,
    new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.05 }),
    7000,
  );
  const seatDummy = new THREE.Object3D();
  let seatIndex = 0;
  const addSeat = (x: number, y: number, z: number) => {
    seatDummy.position.set(x, y, z);
    seatDummy.updateMatrix();
    seats.setMatrixAt(seatIndex, seatDummy.matrix);
    seats.setColorAt(seatIndex, seatColors[Math.floor(Math.random() * seatColors.length)]);
    seatIndex += 1;
  };
  for (const side of [-1, 1]) {
    for (let row = 0; row < 14; row += 1) {
      const x = side * (38 + row * 1.42);
      const y = 3.55 + row * 1.22;
      for (let i = 0; i < 76; i += 1) addSeat(x, y, -56 + i * 1.48);
    }
  }
  for (const end of [-1, 1]) {
    for (let row = 0; row < (end < 0 ? 8 : 4); row += 1) {
      for (let x = -48; x <= 48; x += 1.65) {
        const curve = 9 * (1 - (x / 58) ** 2);
        addSeat(x, 3.45 + row * 1.2, end * (60 + curve + row * 1.35));
      }
    }
  }
  seats.count = seatIndex;
  seats.instanceMatrix.needsUpdate = true;
  if (seats.instanceColor) seats.instanceColor.needsUpdate = true;
  seats.castShadow = false;
  scene.add(seats);

  const crowdUniforms = {
    time: { value: 0 },
    animation: { value: 1 },
    goal: { value: 0 },
    goalTime: { value: 0 },
  };
  const crowdMaterial = makeCrowdMaterial(crowdUniforms);
  const crowdGeometry = new THREE.CapsuleGeometry(0.18, 0.34, 2, 5);
  const crowdHeadGeometry = new THREE.SphereGeometry(0.105, 6, 5);
  const scarfGeometry = new THREE.BoxGeometry(0.52, 0.105, 0.13);
  const crowd = new THREE.InstancedMesh(crowdGeometry, crowdMaterial, CROWD_CAPACITY);
  const crowdHeads = new THREE.InstancedMesh(crowdHeadGeometry, crowdMaterial, CROWD_CAPACITY);
  const crowdScarves = new THREE.InstancedMesh(
    scarfGeometry,
    new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.02 }),
    Math.floor(CROWD_CAPACITY * 0.07),
  );
  crowd.castShadow = crowdHeads.castShadow = crowdScarves.castShadow = false;
  crowd.receiveShadow = crowdHeads.receiveShadow = crowdScarves.receiveShadow = false;
  const dummy = new THREE.Object3D();
  const crowdPositions: THREE.Vector3[] = [];
  const crowdPalette = [0x718078, 0x687a84, 0x8c7770, 0x9c9887, 0x52646a, 0x6d625a, 0x72736a];
  let crowdIndex = 0;
  let scarfIndex = 0;
  const putCrowd = (x: number, y: number, z: number) => {
    if (crowdIndex >= CROWD_CAPACITY) return;
    const scale = 0.72 + Math.random() * 0.3;
    const rotation = Math.random() * Math.PI * 2;
    const color = new THREE.Color(crowdPalette[Math.floor(Math.random() * crowdPalette.length)]);
    const shade = Math.max(0.22, 0.83 - y * 0.018 - Math.abs(z) * 0.0007);
    color.multiplyScalar(shade);
    if (y < 8) color.lerp(new THREE.Color(0x24432d), 0.12);
    dummy.position.set(x, y, z);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.y = rotation;
    dummy.updateMatrix();
    crowd.setMatrixAt(crowdIndex, dummy.matrix);
    crowd.setColorAt(crowdIndex, color);
    dummy.position.set(x, y + 0.31 * scale, z);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    crowdHeads.setMatrixAt(crowdIndex, dummy.matrix);
    crowdHeads.setColorAt(crowdIndex, color.clone().multiplyScalar(1.05));
    if (Math.random() < 0.06 && scarfIndex < crowdScarves.count) {
      dummy.position.set(x, y + 0.19 * scale, z + Math.sin(rotation) * 0.1);
      dummy.scale.setScalar(scale);
      dummy.rotation.y = rotation;
      dummy.updateMatrix();
      crowdScarves.setMatrixAt(scarfIndex, dummy.matrix);
      crowdScarves.setColorAt(
        scarfIndex,
        new THREE.Color(Math.random() < 0.5 ? lime : offWhite).multiplyScalar(shade),
      );
      scarfIndex += 1;
    }
    crowdPositions.push(new THREE.Vector3(x, y, z));
    crowdIndex += 1;
  };
  for (const side of [-1, 1]) {
    for (let row = 0; row < 14; row += 1) {
      const x = side * (38 + row * 1.42);
      for (let i = 0; i < 380; i += 1) {
        const z = -57 + Math.random() * 114;
        const y = 4.2 + row * 1.15 + Math.random() * 0.45;
        putCrowd(x + (Math.random() - 0.5) * 1.1, y, z);
      }
    }
  }
  for (const end of [-1, 1]) {
    for (let row = 0; row < (end < 0 ? 8 : 5); row += 1) {
      for (let i = 0; i < 400; i += 1) {
        const x = -52 + Math.random() * 104;
        const curve = 9 * (1 - (x / 58) ** 2);
        const z = end * (60 + curve + row * 1.35);
        putCrowd(x, 4 + row * 1.2 + Math.random() * 0.4, z);
      }
    }
  }
  for (const mesh of [crowd, crowdHeads, crowdScarves]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
  }
  crowd.count = crowdHeads.count = crowdIndex;
  crowdScarves.count = scarfIndex;

  const glowTexture = makeGlowTexture();
  const floodLights: THREE.SpotLight[] = [];
  const floodSprites: THREE.Sprite[] = [];
  const floodCones: THREE.Mesh[] = [];
  const towerMaterial = new THREE.MeshStandardMaterial({ color: 0x34423a, metalness: 0.62, roughness: 0.42 });
  const lampMaterial = new THREE.MeshBasicMaterial({ color: 0xfff2d8, toneMapped: false });
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const tx = x * 53;
      const tz = z * 65;
      for (const dx of [-1, 1]) {
        for (const dz of [-1, 1]) {
          addBeam(
            scene,
            new THREE.Vector3(tx + dx * 1.3, 0, tz + dz * 1.3),
            new THREE.Vector3(tx + dx * 0.72, 32, tz + dz * 0.72),
            0.16,
            towerMaterial,
          );
        }
      }
      for (const y of [5, 12, 19, 26, 32]) {
        addBeam(
          scene,
          new THREE.Vector3(tx - 1.4, y, tz - 1.4),
          new THREE.Vector3(tx + 1.4, y, tz + 1.4),
          0.07,
          towerMaterial,
        );
        addBeam(
          scene,
          new THREE.Vector3(tx - 1.4, y, tz + 1.4),
          new THREE.Vector3(tx + 1.4, y, tz - 1.4),
          0.07,
          towerMaterial,
        );
      }
      const bank = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.8, 0.5), towerMaterial);
      bank.position.set(tx, 33, tz);
      scene.add(bank);
      for (let column = 0; column < 9; column += 1) {
        for (let row = 0; row < 3; row += 1) {
          const bulb = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.32), lampMaterial);
          bulb.position.set(tx - 1.9 + column * 0.48, 32.55 + row * 0.42, tz - 0.28);
          scene.add(bulb);
        }
      }
      const lamp = new THREE.SpotLight(0xffe9c9, 16000, 175, 0.57, 0.72, 2);
      lamp.position.set(tx, 33.5, tz);
      lamp.target.position.set(x * 15, 0, z * 12);
      lamp.castShadow = false;
      scene.add(lamp, lamp.target);
      floodLights.push(lamp);

      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(15, 34, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffe9c9,
          transparent: true,
          opacity: 0.045,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      cone.position.set(tx, 16.7, tz);
      scene.add(cone);
      floodCones.push(cone);

      const spriteMaterial = new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xfff2d5,
        transparent: true,
        opacity: 0.64,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(spriteMaterial);
      sprite.position.copy(lamp.position);
      sprite.scale.set(15, 15, 1);
      scene.add(sprite);
      floodSprites.push(sprite);
    }
  }

  const cornerFlags: THREE.Group[] = [];
  for (const x of [-HALF_WIDTH, HALF_WIDTH]) {
    for (const z of [-HALF_LENGTH, HALF_LENGTH]) {
      const flag = new THREE.Group();
      flag.position.set(x, 0, z);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.045, 1.65, 6),
        new THREE.MeshStandardMaterial({ color: 0xd5d6c5, metalness: 0.3, roughness: 0.55 }),
      );
      pole.position.y = 0.82;
      const cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(0.55, 0.34),
        new THREE.MeshStandardMaterial({ color: lime, side: THREE.DoubleSide, roughness: 0.7 }),
      );
      cloth.position.set(0.28, 1.43, 0);
      flag.add(pole, cloth);
      scene.add(flag);
      cornerFlags.push(flag);
    }
  }

  const dugoutMaterial = new THREE.MeshStandardMaterial({
    color: 0x16241d,
    roughness: 0.35,
    metalness: 0.18,
    transparent: true,
    opacity: 0.76,
  });
  for (const side of [-1, 1]) {
    const dugout = new THREE.Group();
    dugout.position.set(side * 39, 0, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(8, 0.22, 2.2), towerMaterial);
    roof.position.y = 2.2;
    dugout.add(roof);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(7.7, 1.85, 0.12), dugoutMaterial);
    glass.position.set(0, 1.1, side * -0.75);
    dugout.add(glass);
    for (let seat = 0; seat < 5; seat += 1) {
      const chair = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.68, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x34433a, roughness: 0.8 }),
      );
      chair.position.set(-3.2 + seat * 1.6, 0.58, side * 0.1);
      dugout.add(chair);
    }
    scene.add(dugout);
  }
  const gantry = new THREE.Group();
  gantry.position.set(0, 11.5, -63);
  const gantryTop = new THREE.Mesh(new THREE.BoxGeometry(12, 0.35, 1), towerMaterial);
  gantryTop.position.y = 4;
  gantry.add(gantryTop);
  for (const x of [-5, -2.5, 0, 2.5, 5]) {
    addBeam(gantry, new THREE.Vector3(x, 0, 0), new THREE.Vector3(x, 4, 0), 0.09, towerMaterial);
  }
  scene.add(gantry);

  const stewardMaterials = [
    new THREE.MeshStandardMaterial({ color: 0xb9d847, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x27342d, roughness: 0.88 }),
  ];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i += 1) {
      const z = -45 + i * 11;
      const steward = new THREE.Group();
      steward.position.set(side * 35.5, 0, z);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.46, 2, 5), stewardMaterials[0]);
      body.position.y = 0.66;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), stewardMaterials[1]);
      head.position.y = 1.16;
      steward.add(body, head);
      scene.add(steward);
    }
  }
  for (let i = -4; i <= 4; i += 1) {
    const photographer = new THREE.Group();
    photographer.position.set(i * 1.5, 0, HALF_LENGTH + 6.4);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.65, 0.3), stewardMaterials[1]);
    body.position.y = 0.65;
    const cameraBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.28), towerMaterial);
    cameraBody.position.set(0, 1.15, -0.32);
    photographer.add(body, cameraBody);
    scene.add(photographer);
  }

  const goalFrameMaterial = new THREE.MeshStandardMaterial({
    color: offWhite,
    roughness: 0.28,
    metalness: 0.16,
    emissive: 0x22221e,
  });
  const postGeometry = new THREE.CylinderGeometry(0.06, 0.06, 2.44, 12);
  const crossbarGeometry = new THREE.CylinderGeometry(0.06, 0.06, 7.32, 12);
  const netMaterial = new THREE.MeshBasicMaterial({
    color: offWhite,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  const netLineMaterial = new THREE.LineBasicMaterial({
    color: offWhite,
    transparent: true,
    opacity: 0.2,
  });
  const nets: THREE.Mesh[] = [];
  const netOriginals: Float32Array[] = [];
  for (const end of [-1, 1]) {
    const lineZ = end * HALF_LENGTH;
    for (const x of [-3.66, 3.66]) {
      const post = new THREE.Mesh(postGeometry, goalFrameMaterial);
      post.position.set(x, 1.22, lineZ);
      scene.add(post);
    }
    const bar = new THREE.Mesh(crossbarGeometry, goalFrameMaterial);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 2.44, lineZ);
    scene.add(bar);
    const depth = 2.5;
    const netGeometry = new THREE.PlaneGeometry(7.32, 2.44, 24, 10);
    const net = new THREE.Mesh(netGeometry, netMaterial);
    net.position.set(0, 1.22, lineZ + end * depth);
    net.rotation.y = end === -1 ? 0 : Math.PI;
    scene.add(net);
    nets.push(net);
    netOriginals.push(netGeometry.attributes.position.array.slice() as Float32Array);
    const netZ = lineZ + end * depth;
    const netGrid: THREE.Vector3[] = [];
    for (let column = 0; column <= 16; column += 1) {
      const x = -3.66 + (7.32 * column) / 16;
      netGrid.push(new THREE.Vector3(x, 0.05, netZ), new THREE.Vector3(x, 2.39, netZ));
    }
    for (let row = 0; row <= 8; row += 1) {
      const y = (2.44 * row) / 8;
      netGrid.push(new THREE.Vector3(-3.66, y, netZ), new THREE.Vector3(3.66, y, netZ));
    }
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(netGrid), netLineMaterial));
    for (const side of [-1, 1]) {
      const sideGeometry = new THREE.PlaneGeometry(depth, 2.44, 8, 10);
      const sideNet = new THREE.Mesh(sideGeometry, netMaterial);
      sideNet.position.set(side * 3.66, 1.22, lineZ + end * depth / 2);
      sideNet.rotation.y = side * Math.PI / 2;
      scene.add(sideNet);
      nets.push(sideNet);
      netOriginals.push(sideGeometry.attributes.position.array.slice() as Float32Array);
    }
    const roofGeometry = new THREE.PlaneGeometry(7.32, depth, 24, 8);
    const roofNet = new THREE.Mesh(roofGeometry, netMaterial);
    roofNet.position.set(0, 2.44, lineZ + end * depth / 2);
    roofNet.rotation.x = -Math.PI / 2;
    scene.add(roofNet);
    nets.push(roofNet);
    netOriginals.push(roofGeometry.attributes.position.array.slice() as Float32Array);
    for (const side of [-1, 1]) {
      const support = new THREE.Mesh(postGeometry, goalFrameMaterial);
      support.position.set(side * 3.66, 1.22, lineZ + end * depth);
      scene.add(support);
    }
  }

  const shirtMaterial = new THREE.MeshStandardMaterial({ color: lime, roughness: 0.7 });
  const shortsMaterial = new THREE.MeshStandardMaterial({ color: deepGreen, roughness: 0.8 });
  const sockMaterial = new THREE.MeshStandardMaterial({ color: lime, roughness: 0.72 });
  const bootMaterial = new THREE.MeshStandardMaterial({ color: 0x121914, roughness: 0.6 });
  const opponentMaterial = new THREE.MeshStandardMaterial({ color: 0x343936, roughness: 0.78 });
  const orangeMaterial = new THREE.MeshStandardMaterial({ color: 0xe87539, roughness: 0.72 });
  const skinMaterial = new THREE.MeshStandardMaterial({ color: 0xc99772, roughness: 0.9 });
  const offWhiteMaterial = new THREE.MeshStandardMaterial({ color: offWhite, roughness: 0.8 });
  const limbGeometry = new THREE.CylinderGeometry(0.1, 0.13, 0.75, 6);
  const torsoGeometry = new THREE.CylinderGeometry(0.3, 0.36, 0.72, 8, 1);
  const headGeometry = new THREE.SphereGeometry(0.2, 10, 7);
  const legGeometry = new THREE.CylinderGeometry(0.105, 0.09, 0.58, 7);
  const shortsGeometry = new THREE.CylinderGeometry(0.29, 0.25, 0.38, 6);
  const glovesGeometry = new THREE.SphereGeometry(0.12, 6, 5);
  const players: Array<{ root: THREE.Group; legs: THREE.Group[]; base: THREE.Vector3 }> = [];
  const myPlayers = PLAYERS.map((_, index) => playerPosition(index));
  myPlayers.forEach((position, index) => {
    const root = new THREE.Group();
    root.position.copy(position);
    const keeper = index === 0;
    const shirtKit = keeper
      ? new THREE.MeshStandardMaterial({ color: 0x4aa6b5, transparent: true })
      : shirtMaterial.clone();
    shirtKit.transparent = true;
    shirtKit.opacity = 1;
    const shirt = new THREE.Mesh(torsoGeometry, shirtKit);
    shirt.position.y = 1.12;
    shirt.castShadow = true;
    root.add(shirt);
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.035, 5, 14),
      keeper ? offWhiteMaterial : shortsMaterial,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.48;
    root.add(collar);
    const shorts = new THREE.Mesh(shortsGeometry, shortsMaterial);
    shorts.position.y = 0.62;
    root.add(shorts);
    const head = new THREE.Mesh(headGeometry, skinMaterial);
    head.position.y = 1.66;
    head.castShadow = true;
    root.add(head);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2.2),
      bootMaterial,
    );
    hair.position.y = 1.69;
    root.add(hair);
    const legs: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.16, 0.48, 0);
      const mesh = new THREE.Mesh(legGeometry, sockMaterial);
      mesh.position.y = -0.31;
      mesh.castShadow = true;
      leg.add(mesh);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.29), bootMaterial);
      boot.position.set(0, -0.62, 0.06);
      leg.add(boot);
      root.add(leg);
      legs.push(leg);
    }
    const arms: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.34, 1.33, 0);
      const mesh = new THREE.Mesh(limbGeometry, shirtKit);
      mesh.position.y = -0.25;
      arm.add(mesh);
      const forearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.09, 0.32, 6),
        skinMaterial,
      );
      forearm.position.y = -0.62;
      arm.add(forearm);
      root.add(arm);
      arms.push(arm);
    }
    if (index === 0) {
      const gloves = new THREE.Mesh(glovesGeometry, offWhiteMaterial);
      gloves.position.set(0.43, 1.05, 0);
      root.add(gloves);
    }
    root.userData.arms = arms;
    root.userData.shirtMaterial = shirtKit;
    root.scale.setScalar(1.12);
    scene.add(root);
    players.push({ root, legs, base: position.clone() });
  });

  const opponentPositions = [
    [-3, 1, -8], [5, 1, -7], [-15, 1, -3], [16, 1, -2],
    [-25, 1, 1], [-9, 1, 9], [9, 1, 8], [25, 1, 2],
    [-12, 1, 24], [13, 1, 26],
  ];
  opponentPositions.forEach(([x, , z], index) => {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    const shirtKit = opponentMaterial.clone();
    const shirt = new THREE.Mesh(torsoGeometry, shirtKit);
    shirt.position.y = 1.12;
    root.add(shirt);
    const sleeveTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.11, 0.5),
      orangeMaterial,
    );
    sleeveTrim.position.set(0, 1.4, 0.02);
    root.add(sleeveTrim);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.75, 0.12), orangeMaterial);
    stripe.position.set(0.12, 1.14, 0.3);
    root.add(stripe);
    const shorts = new THREE.Mesh(shortsGeometry, opponentMaterial);
    shorts.position.y = 0.62;
    root.add(shorts);
    const head = new THREE.Mesh(headGeometry, skinMaterial);
    head.position.y = 1.66;
    root.add(head);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2.2),
      bootMaterial,
    );
    hair.position.y = 1.69;
    root.add(hair);
    const legs: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.16, 0.48, 0);
      const mesh = new THREE.Mesh(legGeometry, offWhiteMaterial);
      mesh.position.y = -0.34;
      leg.add(mesh);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.29), bootMaterial);
      boot.position.set(0, -0.62, 0.06);
      leg.add(boot);
      root.add(leg);
      legs.push(leg);
    }
    root.userData.shirtMaterial = shirtKit;
    root.scale.setScalar(1.12);
    scene.add(root);
    players.push({ root, legs, base: root.position.clone().setY(0) });
  });

  PLAYERS.forEach((player, index) => {
    const outlineCanvas = document.createElement("canvas");
    outlineCanvas.width = 128;
    outlineCanvas.height = 128;
    const outlineContext = outlineCanvas.getContext("2d");
    if (!outlineContext) throw new Error("Unable to create player number labels.");
    outlineContext.font = "bold 76px Arial";
    outlineContext.textAlign = "center";
    outlineContext.textBaseline = "middle";
    outlineContext.clearRect(0, 0, 128, 128);
    outlineContext.strokeStyle = "#071b13";
    outlineContext.lineWidth = 12;
    outlineContext.strokeText(player.shirt, 64, 66);
    outlineContext.fillStyle = "#c5f36b";
    outlineContext.fillText(player.shirt, 64, 66);
    const texture = new THREE.CanvasTexture(outlineCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
    sprite.scale.set(0.9, 0.9, 1);
    const pos = myPlayers[index];
    sprite.position.set(pos.x, 2.5, pos.z);
    sprite.visible = false;
    scene.add(sprite);
    players[index].root.userData.numberSprite = sprite;
    const shirtNumber = new THREE.Mesh(
      new THREE.PlaneGeometry(0.26, 0.33),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    shirtNumber.position.set(0, 1.18, -0.325);
    players[index].root.add(shirtNumber);
  });

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 0.72, 48),
    new THREE.MeshBasicMaterial({ color: lime, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.055;
  scene.add(ring);

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 16, 12),
    new THREE.MeshStandardMaterial({
      map: makeBallTexture(),
      color: offWhite,
      roughness: 0.48,
      transparent: true,
    }),
  );
  ball.castShadow = true;
  scene.add(ball);
  const ballShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 18),
    new THREE.MeshBasicMaterial({ color: 0x020503, transparent: true, opacity: 0.42, depthWrite: false }),
  );
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.y = 0.025;
  scene.add(ballShadow);

  const passLines: THREE.Mesh[] = [];
  for (let i = 0; i < 11; i += 1) {
    const start = i < 10 ? myPlayers[i].clone() : myPlayers[10].clone();
    const end = i < 10 ? myPlayers[i + 1].clone() : new THREE.Vector3(0, 0, HALF_LENGTH + 3.2);
    start.y = end.y = 0.065;
    const direction = new THREE.Vector3().subVectors(end, start);
    const side = new THREE.Vector3(-direction.z, 0, direction.x).normalize().multiplyScalar(0.13);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([
      start.x - side.x, start.y, start.z - side.z,
      start.x + side.x, start.y, start.z + side.z,
      end.x - side.x, end.y, end.z - side.z,
      end.x + side.x, end.y, end.z + side.z,
    ], 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 1, 1], 2));
    geometry.setIndex([0, 1, 2, 2, 1, 3]);
    const ribbon = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uOpacity: { value: 0 },
          uProgress: { value: 0 },
          uActive: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          uniform float uProgress;
          uniform float uActive;
          varying vec2 vUv;
          void main() {
            float dash = 1.0 - smoothstep(0.015, 0.12, abs(vUv.x - uProgress));
            float fade = 1.0 - vUv.x * 0.42;
            float alpha = (uOpacity + dash * uActive * 0.76) * fade;
            gl_FragColor = vec4(0.77, 0.96, 0.4, alpha);
          }
        `,
      }),
    );
    ribbon.visible = false;
    scene.add(ribbon);
    passLines.push(ribbon);
  }
  const trailPositions = new Float32Array(16 * 3);
  const trailGeometry = new THREE.BufferGeometry();
  trailGeometry.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
  const trailMaterial = new THREE.LineBasicMaterial({ color: lime, transparent: true, opacity: 0.4 });
  const trail = new THREE.Line(trailGeometry, trailMaterial);
  trail.visible = false;
  scene.add(trail);

  const ballGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture,
    color: lime,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  ballGlow.scale.set(2.4, 2.4, 1);
  scene.add(ballGlow);
  const ringGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture,
    color: lime,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  ringGlow.scale.set(3.2, 3.2, 1);
  scene.add(ringGlow);

  const confettiGeometry = new THREE.BoxGeometry(0.12, 0.42, 0.025);
  const confettiMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const confetti = new THREE.InstancedMesh(confettiGeometry, confettiMaterial, 220);
  const confettiBases: THREE.Vector3[] = [];
  for (let i = 0; i < confetti.count; i += 1) {
    const base = new THREE.Vector3(
      (Math.random() - 0.5) * 112,
      6 + Math.random() * 24,
      (Math.random() - 0.5) * 132,
    );
    confettiBases.push(base);
    dummy.position.copy(base);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    confetti.setMatrixAt(i, dummy.matrix);
    confetti.setColorAt(i, new THREE.Color(i % 3 === 0 ? lime : offWhite));
  }
  confetti.count = 0;
  confetti.instanceMatrix.needsUpdate = true;
  if (confetti.instanceColor) confetti.instanceColor.needsUpdate = true;
  scene.add(confetti);

  return {
    scene,
    grassTexture,
    bumpTexture,
    glowTexture,
    sky,
    keyLight,
    camera: new THREE.PerspectiveCamera(46, 1, 0.1, 500),
    players,
    ball,
    ballShadow,
    ring,
    passLines,
    trail,
    trailPositions,
    crowd,
    crowdHeads,
    crowdScarves,
    crowdPositions,
    crowdUniforms,
    crowdCount: crowdIndex,
    crowdScarfCount: scarfIndex,
    floodLights,
    floodSprites,
    floodCones,
    cornerFlags,
    adTextures,
    ballGlow,
    ringGlow,
    confetti,
    confettiBases,
    nets,
    netOriginals,
    renderer: null as THREE.WebGLRenderer | null,
  };
}

export default function PitchScene({
  activeIndex,
  completedPasses,
  flight,
  goal,
  descentRef,
  resetKey,
  ballScreenRef,
  onUnavailable,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const stateRef = useRef({ activeIndex, completedPasses, flight, goal, resetKey });
  stateRef.current = { activeIndex, completedPasses, flight, goal, resetKey };
  const unavailableRef = useRef(onUnavailable);
  unavailableRef.current = onUnavailable;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let world: ReturnType<typeof createScene>;
    let renderer: THREE.WebGLRenderer | null = null;
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let finalPass: ShaderPass | null = null;
    let outputPass: OutputPass | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
      world = createScene(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
      world.renderer = renderer;
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(world.scene, world.camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.6, 0.85);
      composer.addPass(bloomPass);
      finalPass = new ShaderPass(finalGradeShader);
      composer.addPass(finalPass);
      outputPass = new OutputPass();
      composer.addPass(outputPass);
    } catch (error) {
      composer?.dispose();
      renderer?.dispose();
      renderer?.forceContextLoss();
      console.error("Unable to initialize the 3D pitch:", error);
      setFailed(true);
      unavailableRef.current();
      return;
    }
    const { scene, camera } = world;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.setAttribute("aria-label", "3D football pitch showing the passing move");
    renderer.domElement.setAttribute("role", "img");
    host.appendChild(renderer.domElement);
    host.dataset.qualityTier = "0";
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    world.crowdUniforms.animation.value = reducedMotion ? 0 : 1;
    const ballWorld = new THREE.Vector3();
    const projected = new THREE.Vector3();
    const cameraTarget = new THREE.Vector3();
    const cameraGoal = new THREE.Vector3();
    const cameraForward = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const confettiDummy = new THREE.Object3D();
    const aerialPosition = new THREE.Vector3(0, 140, 0);
    const aerialLookAt = new THREE.Vector3(0, 0, 0);
    const broadcastPosition = new THREE.Vector3();
    const broadcastLookAt = new THREE.Vector3(0, 0, -4);
    const shotTarget = new THREE.Vector3(0, 0.22, HALF_LENGTH + 4);
    const goalShotStart = new THREE.Vector3(0, 0.5, HALF_LENGTH - 0.85);
    const goalShotEnd = new THREE.Vector3(0, 0.5, HALF_LENGTH + 4);
    let raf = 0;
    let running = false;
    let disposed = false;
    let active = false;
    let prevGoal = false;
    let goalStartedAt = 0;
    let prevResetKey = stateRef.current.resetKey;
    let qualityWindowStart = performance.now();
    let qualityWindowTotal = 0;
    let qualityWindowFrames = 0;
    let qualityTier = 0;
    let lastAdUpdate = 0;
    let lastAdIndex = -1;
    const applyQualityTier = (tier: number) => {
      qualityTier = Math.min(3, Math.max(qualityTier, tier));
      host.dataset.qualityTier = String(qualityTier);
      if (bloomPass) bloomPass.enabled = qualityTier === 0;
      if (finalPass) finalPass.material.uniforms.uGrain.value = qualityTier === 0 ? 1 : 0;
      world.crowd.count = qualityTier >= 2 ? Math.floor(world.crowdCount / 2) : world.crowdCount;
      world.crowdHeads.count = world.crowd.count;
      world.crowdScarves.count = qualityTier >= 2
        ? Math.floor(world.crowdScarfCount / 2)
        : world.crowdScarfCount;
      world.crowdUniforms.animation.value = qualityTier >= 3 || reducedMotion ? 0 : 1;
      world.floodCones.forEach((cone) => (cone.visible = qualityTier < 3));
      if (qualityTier >= 2 && renderer) {
        world.keyLight.shadow.mapSize.set(1024, 1024);
        world.keyLight.shadow.map?.dispose();
        world.keyLight.shadow.map = null;
        renderer.shadowMap.needsUpdate = true;
      }
    };
    const updateSize = () => {
      if (!host || !renderer) return;
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      composer?.setSize(width, height);
      camera.aspect = width / height;
      camera.fov = width < 768 ? 56 : 46;
      camera.updateProjectionMatrix();
    };
    updateSize();

    const draw = (now: number) => {
      if (disposed || !running || document.hidden) return;
      const frameStartedAt = performance.now();
      syncState();
      const state = stateRef.current;
      const elapsed = now * 0.001;
      const t = THREE.MathUtils.clamp((descentRef.current - 0.52) / 0.48, 0, 1);
      const transition = t * t * (3 - 2 * t);
      const portrait = window.innerWidth < 768;
      broadcastPosition.set(0, portrait ? 27 : 15, portrait ? 82 : 66);
      cameraGoal.copy(aerialPosition).lerp(broadcastPosition, transition);
      if (!reducedMotion) {
        cameraGoal.x += Math.sin(elapsed * 0.16) * 0.5 * transition;
        if (state.goal) {
          const pull = Math.min(1, (now - goalStartedAt) / 2000);
          cameraGoal.y += pull * 2;
          cameraGoal.z -= pull * 4;
        }
      }
      camera.position.lerp(cameraGoal, 0.12);

      const flightState = state.flight;
      const receiverIndex = flightState
        ? flightState.to
        : state.activeIndex;
      if (flightState) {
        const from = flightState.shoot
          ? world.players[10].base
          : world.players[flightState.from].base;
        const to = flightState.shoot
          ? shotTarget
          : world.players[flightState.to].base;
        const elapsedMs = now - flightState.startedAt;
        const raw = THREE.MathUtils.clamp(elapsedMs / flightState.duration, 0, 1);
        const eased = reducedMotion
          ? raw
          : flightState.shoot
            ? 1 - Math.pow(1 - raw, 3)
            : raw * raw * (3 - 2 * raw);
        if (reducedMotion) {
          ballWorld.copy(raw < 0.5 ? from : to);
          world.ball.material.opacity = raw < 0.5 ? 1 - raw * 2 : (raw - 0.5) * 2;
        } else {
          ballWorld.lerpVectors(from, to, eased);
          world.ball.material.opacity = 1;
        }
        const lift = flightState.shoot ? 4.2 : 1.6 + Math.sin(Math.PI * eased) * 1.5;
        ballWorld.y = reducedMotion ? 0.34 : 0.34 + Math.sin(Math.PI * eased) * lift;
        world.ball.position.copy(ballWorld);
        if (!reducedMotion) world.ball.material.opacity = 1;
        direction.subVectors(to, from);
        world.ball.rotation.x += direction.z * 0.025;
        world.ball.rotation.z -= direction.x * 0.025;
        world.ballShadow.position.set(ballWorld.x, 0.025, ballWorld.z);
        world.ballShadow.scale.setScalar(Math.max(0.38, 1 - ballWorld.y * 0.07));
        world.ballGlow.position.copy(ballWorld);
        world.ballGlow.material.opacity = reducedMotion ? 0 : 0.54;

        const line = world.passLines[flightState.shoot ? 10 : flightState.from];
        if (line) {
          line.visible = true;
          const material = line.material as THREE.ShaderMaterial;
          material.uniforms.uOpacity.value = 0.13;
          material.uniforms.uActive.value = reducedMotion ? 0 : 1;
          material.uniforms.uProgress.value = eased;
        }
        const positions = world.trailPositions;
        for (let i = 15; i > 0; i -= 1) {
          positions[i * 3] = positions[(i - 1) * 3];
          positions[i * 3 + 1] = positions[(i - 1) * 3 + 1];
          positions[i * 3 + 2] = positions[(i - 1) * 3 + 2];
        }
        positions[0] = ballWorld.x;
        positions[1] = ballWorld.y;
        positions[2] = ballWorld.z;
        world.trail.geometry.attributes.position.needsUpdate = true;
        world.trail.visible = true;
      } else {
        const holder = world.players[Math.min(receiverIndex, 10)].base;
        ballWorld.copy(holder);
        ballWorld.y = 0.34;
        world.ball.position.copy(ballWorld);
        world.ballShadow.position.set(holder.x, 0.025, holder.z);
        world.ballShadow.scale.setScalar(1);
        world.trail.visible = false;
        world.ring.position.set(holder.x, 0.055, holder.z);
        world.ballGlow.position.copy(ballWorld);
        world.ballGlow.material.opacity = 0.06;
      }
      const goalAge = state.goal ? now - goalStartedAt : Infinity;
      if (!reducedMotion && goalAge >= 0 && goalAge < 600) {
        const progress = THREE.MathUtils.clamp(goalAge / 600, 0, 1);
        const eased = progress * progress * (3 - 2 * progress);
        ballWorld.lerpVectors(goalShotStart, goalShotEnd, eased);
        ballWorld.y += Math.sin(Math.PI * progress) * 1.25;
        world.ball.position.copy(ballWorld);
        world.ballShadow.position.set(ballWorld.x, 0.025, ballWorld.z);
        world.ballShadow.scale.setScalar(Math.max(0.38, 1 - ballWorld.y * 0.07));
        world.ballGlow.position.copy(ballWorld);
        world.ballGlow.material.opacity = 0.54;
      }
      world.ringGlow.position.set(world.ring.position.x, 0.18, world.ring.position.z);
      const ringPulse = reducedMotion ? 1 : 1 + Math.sin(elapsed * 3.2) * 0.07;
      world.ring.scale.setScalar(ringPulse);
      world.ringGlow.scale.setScalar(3.2 * ringPulse);
      world.ringGlow.material.opacity = 0.12 + (ringPulse - 1) * 0.4;

      for (let i = 0; i < world.passLines.length; i += 1) {
        const line = world.passLines[i];
        const material = line.material as THREE.ShaderMaterial;
        const uniforms = material.uniforms;
        if (i < state.completedPasses || (state.goal && i === 10)) {
          line.visible = true;
          uniforms.uOpacity.value = 0.3;
          uniforms.uActive.value = 0;
        } else if (!flightState || i !== (flightState.shoot ? 10 : flightState.from)) {
          line.visible = false;
        }
      }

      for (let index = 0; index < world.players.length; index += 1) {
        const player = world.players[index];
        const isHome = index < 11;
        const isActive = isHome && index === receiverIndex;
        const moving = !!flightState && isHome && (index === flightState.from || index === flightState.to);
        const sway = reducedMotion ? 0 : Math.sin(elapsed * 2 + index) * 0.035;
        player.root.rotation.y = flightState && index === flightState.from
          ? Math.atan2(
              world.players[flightState.to]?.base.x - player.base.x || 0,
              world.players[flightState.to]?.base.z - player.base.z || 1,
            )
          : sway;
        if (isHome) {
          const sprite = player.root.userData.numberSprite as THREE.Sprite | undefined;
          if (sprite) sprite.visible = isActive && !flightState;
        }
        const shirtMaterial = player.root.userData.shirtMaterial as THREE.Material | undefined;
        if (shirtMaterial && "opacity" in shirtMaterial) {
          shirtMaterial.opacity = !isHome || state.goal || isActive ? 1 : 0.68;
        }
        for (let legIndex = 0; legIndex < player.legs.length; legIndex += 1) {
          const leg = player.legs[legIndex];
          leg.rotation.x = moving
            ? Math.sin(elapsed * 12 + legIndex * Math.PI) * 0.55
            : reducedMotion ? 0 : Math.sin(elapsed * 1.8 + index) * 0.045;
        }
        if (moving) {
          const armList = player.root.userData.arms as THREE.Group[];
          for (let armIndex = 0; armIndex < armList.length; armIndex += 1) {
            const arm = armList[armIndex];
            arm.rotation.x = Math.sin(elapsed * 12 + armIndex * Math.PI) * 0.3;
          }
        }
      }

      for (let index = 0; index < world.nets.length; index += 1) {
        const net = world.nets[index];
        const geometry = net.geometry as THREE.PlaneGeometry;
        const positions = geometry.attributes.position;
        const original = world.netOriginals[index];
        const ripple = state.goal && !reducedMotion
          ? Math.exp(-Math.max(0, now - goalStartedAt) / 550) * Math.max(0, Math.sin((now - goalStartedAt) / 75))
          : 0;
        for (let i = 0; i < positions.count; i += 1) {
          const z = original[i * 3 + 2] ?? 0;
          positions.setZ(i, z + ripple * Math.sin(i * 0.72) * 0.9);
        }
        positions.needsUpdate = true;
        geometry.computeVertexNormals();
      }

      world.crowdUniforms.time.value = elapsed;
      world.crowdUniforms.goal.value = state.goal && !reducedMotion ? 1 : 0;
      world.crowdUniforms.goalTime.value = state.goal ? Math.max(0, (now - goalStartedAt) / 1000) : 0;
      world.confetti.count = !reducedMotion && state.goal && goalAge < 5200 ? world.confettiBases.length : 0;
      if (world.confetti.count > 0) {
        for (let i = 0; i < world.confettiBases.length; i += 1) {
          const base = world.confettiBases[i];
          const phase = ((goalAge / 4200) + i * 0.137) % 1;
          confettiDummy.position.set(
            base.x + Math.sin(elapsed * 1.7 + i) * phase * 2.5,
            Math.max(0.3, base.y - phase * 34),
            base.z + Math.cos(elapsed * 1.2 + i * 0.7) * phase * 2,
          );
          confettiDummy.rotation.set(phase * 9 + i, phase * 7, Math.sin(elapsed + i) * 0.8);
          confettiDummy.updateMatrix();
          world.confetti.setMatrixAt(i, confettiDummy.matrix);
        }
        world.confetti.instanceMatrix.needsUpdate = true;
      }

      const flash = state.goal && !reducedMotion
        ? 1 + Math.max(0, Math.sin((now - goalStartedAt) / 105)) * Math.exp(-(now - goalStartedAt) / 700) * 0.9
        : 1;
      if (bloomPass) bloomPass.strength = 0.35 + (flash - 1) * 0.28;
      world.floodLights.forEach((light) => (light.intensity = 16000 * flash));
      for (const sprite of world.floodSprites) {
        (sprite.material as THREE.SpriteMaterial).opacity = 0.64 * flash;
      }
      world.cornerFlags.forEach((flag, index) => {
        flag.rotation.x = reducedMotion ? 0 : Math.sin(elapsed * 1.5 + index) * 0.075;
      });

      const adIndex = Math.floor(elapsed / 4.5) % 3;
      if (adIndex !== lastAdIndex && now - lastAdUpdate > 600) {
        lastAdIndex = adIndex;
        lastAdUpdate = now;
        const messages = ["THE MAKER'S XI", "SAISH BHUJBAL", "EVERY POSITION HAS A PURPOSE"];
        world.adTextures.forEach((texture, index) => {
          const canvas = texture.image as HTMLCanvasElement;
          paintAdTexture(canvas, messages[(adIndex + index) % messages.length], (adIndex + index) % 2);
          texture.needsUpdate = true;
        });
      }

      lookTarget.set(
        reducedMotion ? 0 : THREE.MathUtils.clamp(ballWorld.x * 0.17, -6, 6) * transition,
        0,
        reducedMotion ? 5 : 5 + THREE.MathUtils.clamp((ballWorld.z - 5) * 0.18, -15, 15) * transition,
      );
      cameraTarget.copy(aerialLookAt).lerp(broadcastLookAt, transition);
      cameraForward.copy(cameraTarget).lerp(lookTarget, transition);
      camera.lookAt(cameraForward);
      if (!reducedMotion) camera.rotation.z += Math.sin(elapsed * 0.75) * 0.0026 * transition;

      if (ballScreenRef.current) {
        projected.copy(world.ball.position);
        projected.project(camera);
        const x = (projected.x * 0.5 + 0.5) * host.clientWidth;
        const y = (-projected.y * 0.5 + 0.5) * host.clientHeight;
        ballScreenRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        ballScreenRef.current.style.opacity = projected.z < 1 ? "1" : "0";
      }
      if (finalPass) finalPass.material.uniforms.uTime.value = elapsed;
      composer.render();
      const frameDuration = performance.now() - frameStartedAt;
      qualityWindowTotal += frameDuration;
      qualityWindowFrames += 1;
      if (now - qualityWindowStart >= 2000) {
        const averageFrameMs = qualityWindowTotal / Math.max(1, qualityWindowFrames);
        if (averageFrameMs > 20 && qualityTier < 3) applyQualityTier(qualityTier + 1);
        qualityWindowStart = now;
        qualityWindowTotal = 0;
        qualityWindowFrames = 0;
      }
      raf = requestAnimationFrame(draw);
    };

    const start = () => {
      if (running || document.hidden || !active) return;
      running = true;
      raf = requestAnimationFrame(draw);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        active = entry.isIntersecting;
        if (active) start();
        else stop();
      },
      { rootMargin: "100% 0px" },
    );
    observer.observe(host);
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(host);
    const onVisibility = () => (document.hidden ? stop() : start());
    const onContextLost = (event: Event) => {
      event.preventDefault();
      stop();
      renderer.domElement.style.display = "none";
      setFailed(true);
      unavailableRef.current();
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    document.addEventListener("visibilitychange", onVisibility);

    const reset = () => {
      world.players.forEach((player, index) => {
        player.root.position.copy(player.base);
        player.root.rotation.set(0, 0, 0);
        player.legs.forEach((leg) => (leg.rotation.x = 0));
        if (index < 11) {
          const sprite = player.root.userData.numberSprite as THREE.Sprite | undefined;
          if (sprite) sprite.visible = index === 0;
        }
      });
      world.passLines.forEach((line) => {
        line.visible = false;
        const material = line.material as THREE.ShaderMaterial;
        material.uniforms.uOpacity.value = 0;
        material.uniforms.uActive.value = 0;
      });
      world.trail.visible = false;
      world.ballGlow.material.opacity = 0;
      world.confetti.count = 0;
      world.crowdUniforms.goal.value = 0;
      world.crowdUniforms.goalTime.value = 0;
      world.floodCones.forEach((cone) => (cone.visible = qualityTier < 3));
      world.nets.forEach((net, index) => {
        const positions = net.geometry.attributes.position;
        const original = world.netOriginals[index];
        for (let i = 0; i < positions.count; i += 1) {
          positions.setZ(i, original[i * 3 + 2] ?? 0);
        }
        positions.needsUpdate = true;
        net.geometry.computeVertexNormals();
      });
      world.ball.position.copy(world.players[0].base);
      world.ball.position.y = 0.34;
      world.ring.position.set(world.players[0].base.x, 0.055, world.players[0].base.z);
      world.ringGlow.position.set(world.players[0].base.x, 0.18, world.players[0].base.z);
      goalStartedAt = 0;
      camera.position.set(0, 140, 0);
    };

    const syncState = () => {
      const state = stateRef.current;
      if (state.resetKey !== prevResetKey) {
        prevResetKey = state.resetKey;
        reset();
      }
      if (state.goal && !prevGoal) {
        goalStartedAt = performance.now();
        goalShotEnd.copy(shotTarget);
        goalShotEnd.y = 0.5;
      }
      prevGoal = state.goal;
    };
    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      host.removeChild(renderer.domElement);
      composer.dispose();
      bloomPass.dispose();
      finalPass.material.dispose();
      outputPass.dispose();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material;
        const materials = Array.isArray(material) ? material : material ? [material] : [];
        materials.forEach((item) => {
          for (const value of Object.values(item)) {
            if (value instanceof THREE.Texture) value.dispose();
          }
          item.dispose();
        });
      });
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [ballScreenRef, descentRef]);

  return (
    <div className="pitch-scene" ref={hostRef} data-testid="pitch-scene">
      <div className={`pitch-scene-fallback${failed ? " visible" : ""}`} />
    </div>
  );
}
