import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DEFAULT_INFLATE, foodById } from "./config.js";
import { createUnitState, emit, isEndless } from "./gameState.js";
import { publicUrl } from "./publicUrl.js";
import { isTouch } from "./device.js";

const PROP_NAME = /broom|brush|mop|dustpan|扫|刷|weapon|prop|tool|stick|刀|枪/i;
const loader = new GLTFLoader();
const _fwd = new THREE.Vector3();
let seq = 1;

function damp(cur, target, lambda, dt) {
  return THREE.MathUtils.damp(cur, target, lambda, dt);
}

const VERTEX_MORPH = `{
  vec4 worldP = modelMatrix * vec4(transformed, 1.0);
  float ny = clamp((worldP.y - uBaseY) / max(uHeight, 0.001), 0.0, 1.0);
  float bw = max(uBellyW, 0.09);
  vec3 worldN = normalize(mat3(modelMatrix) * objectNormal);
  vec3 fwd = normalize(vec3(uFwdX, 0.0, uFwdZ) + vec3(0.0, 0.0, 0.0001));
  vec3 fromSpine = vec3(worldP.x - uRootX, 0.0, worldP.z - uRootZ);
  float flare = length(fromSpine);
  vec3 fromN = flare > 0.0001 ? fromSpine / flare : fwd;
  float plane = dot(fromSpine, fwd);
  float frontKeep = smoothstep(-0.012 * uHeight, 0.03 * uHeight, plane);
  float notBack = smoothstep(-0.05 * uHeight, -0.006 * uHeight, plane);
  float limbKill = 1.0 - smoothstep(uHeight * 0.18, uHeight * 0.36, flare);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  float lat = dot(fromSpine, right);

  float wBelly = 0.55 * exp(-pow((ny - uBellyNy) / (bw * 1.7), 2.0));
  wBelly += 0.30 * exp(-pow((ny - uBellyNy) / 0.16, 2.0));
  wBelly += 0.50 * exp(-pow((ny - (uBellyNy - 0.08)) / 0.11, 2.0));
  float wChest = exp(-pow((ny - (uBellyNy + 0.12)) / 0.11, 2.0)) * 0.22;
  float wCheek = exp(-pow((ny - uCheekNy) / 0.075, 2.0)) * 0.72;

  float wH = smoothstep(0.0, 0.88, clamp((wBelly + wChest) * limbKill, 0.0, 1.0));
  float fat = smoothstep(0.08, 0.98, uA);
  float cheekFat = smoothstep(0.0, 0.68, uA) * uFaceK;

  float frontness = smoothstep(0.0, uHeight * 0.14, max(plane, 0.0));
  float extra = fat * wH * frontKeep * uHeight * mix(0.28, 0.33, frontness);
  vec3 dir = normalize(fwd + vec3(0.0, -0.12, 0.0));
  worldP.xyz += dir * extra;
  float sidePush = tanh(lat * 11.0 / max(uHeight, 0.001));
  worldP.xyz += right * (sidePush * fat * wH * notBack * uHeight * 0.26);
  worldP.xyz += dir * (sin(uTime * 1.6) * 0.01 * wH * fat * frontKeep);

  float wCk = smoothstep(0.0, 0.88, clamp(wCheek * frontKeep, 0.0, 1.0));
  float outie = mix(0.62, 1.0, smoothstep(-0.15, 0.4, dot(worldN, fwd)));
  worldP.xyz += worldN * (cheekFat * wCk * outie * uHeight * 0.15);

  transformed = (inverse(modelMatrix) * worldP).xyz;
  float pear = max(wBelly * limbKill, 0.22);
  transformed.x *= 1.0 + uB * 0.38 * pear;
  transformed.z *= 1.0 + uB * 0.28 * pear;
  transformed.y *= 1.0 + uC * 0.32;
  transformed.x += sin(uTime * 16.0) * uB * 0.018;
}`;

const YELLOW = new THREE.Color(1, 0.86, 0);

function patchMaterial(mat, uniforms) {
  const m = mat.clone();
  m.metalness = 0;
  if (m.roughness < 0.35) m.roughness = 0.45;
  m.envMapIntensity = 0.35;
  m.userData.baseColor = m.color.clone();
  if (m.emissive) m.userData.baseEmissive = m.emissive.clone();
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uA = uniforms.uA;
    shader.uniforms.uB = uniforms.uB;
    shader.uniforms.uC = uniforms.uC;
    shader.uniforms.uD = uniforms.uD;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uBaseY = uniforms.uBaseY;
    shader.uniforms.uHeight = uniforms.uHeight;
    shader.uniforms.uBellyNy = uniforms.uBellyNy;
    shader.uniforms.uBellyW = uniforms.uBellyW;
    shader.uniforms.uCheekNy = uniforms.uCheekNy;
    shader.uniforms.uFaceK = uniforms.uFaceK;
    shader.uniforms.uFwdX = uniforms.uFwdX;
    shader.uniforms.uFwdZ = uniforms.uFwdZ;
    shader.uniforms.uRootX = uniforms.uRootX;
    shader.uniforms.uRootZ = uniforms.uRootZ;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
uniform float uA; uniform float uB; uniform float uC; uniform float uD; uniform float uTime;
uniform float uBaseY; uniform float uHeight;
uniform float uBellyNy; uniform float uBellyW; uniform float uCheekNy; uniform float uFaceK;
uniform float uFwdX; uniform float uFwdZ; uniform float uRootX; uniform float uRootZ;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
${VERTEX_MORPH}`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
uniform float uA; uniform float uB; uniform float uC; uniform float uD;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
{
  float y = clamp(uB, 0.0, 1.0);
  vec3 yellow = vec3(1.0, 0.88, 0.08);
  diffuseColor.rgb = mix(diffuseColor.rgb, yellow, y * 0.42);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.22, 0.18, 0.16), uC * 0.65);
}`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>
{
  float y = clamp(uB, 0.0, 1.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.86, 0.05), y * 0.28);
}
`
    );
  };
  m.customProgramCacheKey = () => "ganfan-actor-v18-yellow";
  m.needsUpdate = true;
  return m;
}

function hideProps(group) {
  group.traverse((obj) => {
    if (obj.name && PROP_NAME.test(obj.name)) obj.visible = false;
  });
}

/** 拖把嵌在粉发身体网格里，没有独立节点，按连通块剔除细长道具。 */
function stripDetachedTools(group) {
  group.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.index) return;
    const geo = obj.geometry;
    const pos = geo.attributes.position;
    const idxAttr = geo.index;
    const n = pos.count;
    const parent = new Int32Array(n);
    for (let i = 0; i < n; i++) parent[i] = i;
    const find = (x) => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const idx = idxAttr.array;
    const uni = (a, b) => {
      a = find(a);
      b = find(b);
      if (a !== b) parent[b] = a;
    };
    for (let i = 0; i < idx.length; i += 3) {
      uni(idx[i], idx[i + 1]);
      uni(idx[i + 1], idx[i + 2]);
    }
    const islands = new Map();
    for (let i = 0; i < n; i++) {
      const r = find(i);
      if (!islands.has(r)) islands.set(r, []);
      islands.get(r).push(i);
    }
    const drop = new Uint8Array(n);
    for (const verts of islands.values()) {
      let minX = Infinity;
      let minY = Infinity;
      let minZ = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let maxZ = -Infinity;
      for (const i of verts) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;
      }
      const dx = maxX - minX;
      const dy = maxY - minY;
      const dz = maxZ - minZ;
      const longest = Math.max(dx, dy, dz);
      const shortest = Math.max(Math.min(dx, dy, dz), 1e-6);
      const cy = (minY + maxY) * 0.5;
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const radial = Math.hypot(cx, cz);
      const pole = longest > 0.8 && longest / shortest > 12 && dy < 0.08;
      const head =
        verts.length <= 40 &&
        cy > 0.25 &&
        cy < 0.5 &&
        dy < 0.16 &&
        (dx > 0.15 || dz > 0.15) &&
        radial > 0.35;
      const nub = verts.length <= 12 && cy > 0.25 && cy < 0.5 && radial > 0.25 && longest < 0.08;
      if (pole || head || nub) {
        for (const i of verts) drop[i] = 1;
      }
    }
    let any = false;
    for (let i = 0; i < n; i++) {
      if (drop[i]) {
        any = true;
        break;
      }
    }
    if (!any) return;
    const next = [];
    for (let i = 0; i < idx.length; i += 3) {
      if (drop[idx[i]] || drop[idx[i + 1]] || drop[idx[i + 2]]) continue;
      next.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    geo.setIndex(next);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  });
}

/** 把视觉中心和脚底对齐到包裹盒原点，圈和名字才不会偏。 */
function wrapAndCenter(model, height) {
  const wrapper = new THREE.Group();
  wrapper.add(model);
  model.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const s = height / Math.max(size.y, 0.001);
  model.scale.multiplyScalar(s);
  model.updateWorldMatrix(true, true);
  const box2 = new THREE.Box3().setFromObject(model);
  const center = box2.getCenter(new THREE.Vector3());
  model.position.x += -center.x;
  model.position.y += -box2.min.y;
  model.position.z += -center.z;
  return wrapper;
}

function disposeGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m) return;
      if (m.map) m.map.dispose();
      m.dispose();
    });
  });
}

export class Actor {
  constructor({ preset, root, name }) {
    this.id = `a${seq++}`;
    this.preset = preset;
    this.root = root;
    this.name = name;
    this.unit = createUnitState();
    this.place = new THREE.Vector3().copy(root.position);
    this.baseScale = new THREE.Vector3().copy(root.scale);
    const inf = { ...DEFAULT_INFLATE, ...(preset.inflate || {}) };
    this.uniforms = {
      uA: { value: 0 },
      uB: { value: 0 },
      uC: { value: 0 },
      uD: { value: 0 },
      uTime: { value: 0 },
      uBaseY: { value: 0 },
      uHeight: { value: 1.28 },
      uBellyNy: { value: inf.bellyNy },
      uBellyW: { value: inf.bellyW },
      uCheekNy: { value: inf.cheekNy },
      uFaceK: { value: inf.faceK },
      uFwdX: { value: 0 },
      uFwdZ: { value: 1 },
      uRootX: { value: 0 },
      uRootZ: { value: 0 },
    };
    this.display = { A: 0, B: 0, C: 0, D: 0 };
    this.headYaw = 0;
    this.headYawTarget = 0;
    this.chew = 0;
    this.punchT = -1;
    this.nextPunch = 2.2;
    this.flyT = 0;
    this.danceT = 0;
    this.danceThenFly = false;
    this.gone = false;
    this.selected = false;
    this.faceYaw = 0;
    this.firstPerson = false;

    root.traverse((obj) => {
      if (!obj.isMesh) return;
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => patchMaterial(m, this.uniforms));
      } else {
        obj.material = patchMaterial(obj.material, this.uniforms);
      }
    });

    const fist = new THREE.Group();
    fist.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xd4a574, roughness: 0.6 })
      )
    );
    fist.visible = false;
    fist.scale.setScalar(1 / (this.baseScale.x || 1));
    root.add(fist);
    this.fist = fist;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.018, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xc45c26, transparent: true, opacity: 0 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);
    this.ring = ring;

    const wrap = document.createElement("div");
    wrap.className = "name-tag";
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 8;
    input.value = name;
    input.placeholder = "起个名字";
    input.addEventListener("input", () => {
      this.name = input.value.trim() || name;
      emit();
    });
    input.addEventListener("pointerdown", (e) => e.stopPropagation());
    input.addEventListener("pointerup", (e) => e.stopPropagation());
    wrap.appendChild(input);
    this.nameInput = input;
    wrap.style.pointerEvents = "auto";
    input.style.pointerEvents = "auto";
    const label = new CSS2DObject(wrap);
    label.position.set(0, 1.55, 0);
    root.add(label);
    this.label = label;

    const thought = document.createElement("div");
    thought.className = "thought";
    thought.innerHTML = `<span class="thought-puff thought-puff-a"></span><span class="thought-puff thought-puff-b"></span><div class="thought-cloud"><img alt="" /><span></span></div>`;
    const thoughtObj = new CSS2DObject(thought);
    thoughtObj.position.set(0.42, 1.28, 0);
    thoughtObj.element.style.pointerEvents = "none";
    root.add(thoughtObj);
    this.thoughtEl = thought;
    this.thought = thoughtObj;
    this.paintWant();
    this.layoutHud();
  }

  layoutHud() {
    if (!isTouch) return;
    const i = this.slotIndex ?? 0;
    const right = i % 2 === 1;
    const back = i >= 2;
    if (this.label) this.label.position.set(right ? 0.22 : -0.22, back ? 1.95 : 1.58, 0);
    if (this.thought) {
      this.thought.position.set(right ? 0.58 : -0.58, back ? 1.12 : 1.02, 0);
      this.thoughtEl?.classList.toggle("thought-left", !right);
    }
  }

  paintWant() {
    const food = foodById(this.unit.wantId);
    if (!this.thoughtEl || !food) return;
    const img = this.thoughtEl.querySelector("img");
    const label = this.thoughtEl.querySelector(".thought-cloud span");
    img.src = publicUrl(`food/${encodeURI(food.pic || food.name)}.png`);
    img.alt = food.name;
    label.textContent = food.name;
    this.syncThought();
  }

  syncThought() {
    const hide = isEndless() || this.unit.dancing || this.unit.flying;
    if (this.thoughtEl) this.thoughtEl.style.opacity = hide ? "0" : "";
    if (this.thought) this.thought.visible = !hide;
  }

  setSelected(on) {
    this.selected = on;
    this.ring.material.opacity = on ? 0.9 : 0;
    this.nameInput.closest(".name-tag")?.classList.toggle("on", on);
  }

  setPlace(x, y, z) {
    this.place.set(
      THREE.MathUtils.clamp(x, -5.5, 5.5),
      THREE.MathUtils.clamp(y, 0, 2.2),
      THREE.MathUtils.clamp(z, -5.5, 5.5)
    );
  }

  reactLike() {
    this.headYawTarget = 0;
    this.chew = 1;
  }

  reactDislike() {
    this.headYawTarget = 0.55;
    window.setTimeout(() => {
      if (!this.gone) this.headYawTarget = 0;
    }, 700);
  }

  startDance({ thenFly = false } = {}) {
    if (this.unit.dancing) {
      this.danceThenFly = thenFly || this.danceThenFly;
      return;
    }
    this.unit.dancing = true;
    this.danceT = 0;
    this.danceThenFly = thenFly;
  }

  startFly() {
    this.unit.flying = true;
    this.unit.dancing = false;
    this.flyT = 0;
    if (this.thoughtEl) this.thoughtEl.style.opacity = "0";
  }

  tick(dt, time) {
    const u = this.unit;
    this.display.A = damp(this.display.A, u.A / 100, 2.0, dt);
    this.display.B = damp(this.display.B, u.B / 100, 1.35, dt);
    this.display.C = damp(this.display.C, u.C / 100, 3.6, dt);
    this.display.D = damp(this.display.D, u.D / 100, 3.6, dt);
    this.uniforms.uA.value = this.display.A;
    this.uniforms.uB.value = this.display.B;
    this.uniforms.uC.value = this.display.C;
    this.uniforms.uD.value = this.display.D;
    const yGlow = Math.min(1, this.display.B) * 0.4;
    this.root.traverse((obj) => {
      if (!obj.isMesh) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        if (mat.userData.baseColor) mat.color.copy(mat.userData.baseColor).lerp(YELLOW, yGlow);
        if (mat.emissive) {
          mat.emissive.setRGB(yGlow, 0.78 * yGlow, 0);
          mat.emissiveIntensity = yGlow * 0.7;
        }
      }
    });
    this.syncThought();
    this.uniforms.uTime.value = time;
    this.uniforms.uBaseY.value = this.root.position.y;
    this.uniforms.uHeight.value = 1.28 * (this.root.scale.y / Math.max(this.baseScale.y, 0.0001));

    this.headYaw = damp(this.headYaw, this.headYawTarget, 8, dt);
    this.chew = damp(this.chew, 0, 6, dt);

    const dancing = u.dancing && !u.flying;
    if (dancing) {
      this.danceT += dt;
      const pulse = 1 + Math.max(0, Math.sin(this.danceT * 14)) * 0.22;
      this.root.scale.set(this.baseScale.x * pulse, this.baseScale.y * pulse, this.baseScale.z * pulse);
      this.root.rotation.y = this.danceT * 9.5;
      this.root.rotation.x = Math.sin(this.danceT * 13) * 0.14;
      this.root.rotation.z = Math.sin(this.danceT * 11) * 0.2;
      const hop = Math.abs(Math.sin(this.danceT * 16)) * 0.24;
      this.root.position.set(
        this.place.x + Math.sin(this.danceT * 19) * 0.14,
        this.place.y + hop,
        this.place.z + Math.cos(this.danceT * 15) * 0.14
      );
      if (this.danceThenFly && this.danceT > 2.8) this.startFly();
    } else {
      this.root.rotation.y = this.faceYaw + this.headYaw;
      this.root.rotation.x = this.chew * 0.14;
      this.root.rotation.z = 0;
      this.root.scale.copy(this.baseScale);
      if (this.firstPerson) {
        this.root.position.set(this.place.x, this.place.y, this.place.z);
      } else {
        const hover = u.flying ? 0 : Math.sin(time * 1.7) * this.display.C * 0.08;
        const sway = u.flying ? 0 : Math.sin(time * 1.15) * this.display.C * 0.03;
        const laugh = u.flying ? 0 : Math.sin(time * 20) * this.display.B * 0.015;
        this.root.position.set(this.place.x + laugh + sway, this.place.y + hover, this.place.z);
      }
    }

    _fwd.set(0, 0, 1).applyQuaternion(this.root.quaternion);
    _fwd.y = 0;
    if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, 1);
    _fwd.normalize();
    this.uniforms.uFwdX.value = _fwd.x;
    this.uniforms.uFwdZ.value = _fwd.z;
    this.uniforms.uRootX.value = this.root.position.x;
    this.uniforms.uRootZ.value = this.root.position.z;

    if (u.flying) {
      this.flyT += dt;
      this.place.y += dt * 2.4;
      const fade = Math.max(0, 1 - this.flyT / 1.15);
      this.root.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          m.transparent = true;
          m.opacity = fade;
        });
      });
      if (this.label?.element) this.label.element.style.opacity = String(fade);
      if (this.flyT > 1.2) this.gone = true;
    }

    if (u.elbowUnlocked && this.display.C > 0.2 && !u.flying && !u.dancing) {
      this.nextPunch -= dt;
      if (this.nextPunch <= 0 && this.punchT < 0) {
        this.punchT = 0;
        this.nextPunch = 2.4 + Math.random() * 2.2;
      }
    }
    if (this.punchT >= 0 && this.fist) {
      this.punchT += dt;
      const k =
        this.punchT < 0.12 ? this.punchT / 0.12 : Math.max(0, 1 - (this.punchT - 0.12) / 0.28);
      this.fist.visible = k > 0.02;
      const inv = this.baseScale.x || 1;
      this.fist.position.set((0.22 + k * 0.18) / inv, (0.7 + k * 0.08) / inv, (0.04 + k * 0.42) / inv);
      if (this.punchT > 0.42) {
        this.punchT = -1;
        this.fist.visible = false;
      }
    }
  }

  dispose() {
    this.label?.element?.remove();
    this.thoughtEl?.remove();
    if (this.root.parent) this.root.parent.remove(this.root);
    disposeGroup(this.root);
  }
}

export async function loadActorRoot(url) {
  const gltf = await loader.loadAsync(url);
  hideProps(gltf.scene);
  stripDetachedTools(gltf.scene);
  return wrapAndCenter(gltf.scene, 1.28);
}
