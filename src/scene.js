import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { setCaptureHandle } from "./capture.js";
import { tickWorld, pickActor, selectActor, selectedActor, listActors, TOUCH_SLOTS, actorInSlot } from "./world.js";
import { paint as paintSticker } from "./sticker.js";
import { isEndless } from "./gameState.js";
import { setDanceMusicActive } from "./audio.js";
import { isTouch } from "./device.js";

export async function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouch ? 1.5 : 2));
  renderer.setClearColor(0xe8dcc4, 1);
  renderer.shadowMap.enabled = !isTouch;

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(canvas.clientWidth, canvas.clientHeight);
  labelRenderer.domElement.style.position = "absolute";
  labelRenderer.domElement.style.inset = "0";
  labelRenderer.domElement.style.pointerEvents = "none";
  canvas.parentElement.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe8dcc4, 8, 18);

  const camera = new THREE.PerspectiveCamera(isTouch ? 48 : 32, 1, 0.1, 80);
  camera.position.set(0, isTouch ? 3.55 : 2.1, isTouch ? 7.35 : 5.2);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xfff4e5, 0x6b4f3a, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe6c8, 1.35);
  sun.position.set(2.2, 5, 3);
  sun.castShadow = true;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xc9e4ff, 0.35);
  fill.position.set(-3, 1.5, -1);
  scene.add(fill);

  const discoPalette = [
    new THREE.Color(0xff2a2a),
    new THREE.Color(0xff4fb2),
    new THREE.Color(0xff8a1a),
    new THREE.Color(0xffe14a),
    new THREE.Color(0x2ee66a),
    new THREE.Color(0x1fd6e8),
    new THREE.Color(0x3a6bff),
    new THREE.Color(0xb44dff),
  ];
  const flashCol = new THREE.Color();
  const mixCol = new THREE.Color();
  let flashIdx = 0;
  let lastFlash = -1;

  function restoreLights() {
    renderer.setClearColor(0xe8dcc4, 1);
    if (scene.fog) scene.fog.color.set(0xe8dcc4);
    hemi.color.set(0xfff4e5);
    hemi.groundColor.set(0x6b4f3a);
    hemi.intensity = 1.15;
    sun.color.set(0xffe6c8);
    sun.intensity = 1.35;
    fill.color.set(0xc9e4ff);
    fill.intensity = 0.35;
  }

  function tickClub(t) {
    const dancing = listActors().some((a) => a.unit.dancing && !a.unit.flying);
    setDanceMusicActive(dancing);
    const party = isEndless() && dancing;
    if (!party) {
      restoreLights();
      lastFlash = -1;
      return;
    }
    if (lastFlash < 0 || t - lastFlash > 0.26) {
      lastFlash = t;
      let next = Math.floor(Math.random() * discoPalette.length);
      if (next === flashIdx) next = (next + 1 + Math.floor(Math.random() * 6)) % discoPalette.length;
      flashIdx = next;
    }
    const burst = Math.pow(Math.max(0, 1 - (t - lastFlash) / 0.16), 1.25);
    const k = 0.42 + burst * 0.48;
    flashCol.copy(discoPalette[flashIdx]);
    mixCol.set(0xfff4e5).lerp(flashCol, k);
    hemi.color.copy(mixCol);
    mixCol.set(0x6b4f3a).lerp(flashCol, k * 0.55);
    hemi.groundColor.copy(mixCol);
    mixCol.set(0xffe6c8).lerp(flashCol, k);
    sun.color.copy(mixCol);
    mixCol.set(0xc9e4ff).lerp(flashCol, k);
    fill.color.copy(mixCol);
    mixCol.set(0xe8dcc4).lerp(flashCol, k * 0.62);
    renderer.setClearColor(mixCol, 1);
    if (scene.fog) scene.fog.color.copy(mixCol);
    hemi.intensity = 1.2 + burst * 0.65;
    sun.intensity = 1.4 + burst * 0.85;
    fill.intensity = 0.5 + burst * 1.1;
  }

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(7, 64),
    new THREE.MeshStandardMaterial({ color: 0xd9cbb3, roughness: 1 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const slotPads = [];
  if (isTouch) {
    TOUCH_SLOTS.forEach((pos, i) => {
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(1.58, 1.32),
        new THREE.MeshStandardMaterial({
          color: 0xc4a574,
          roughness: 0.92,
          metalness: 0,
        })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(pos.x, 0.012, pos.z);
      pad.userData.slotIndex = i;
      scene.add(pad);
      const plus = document.createElement("div");
      plus.className = "slot-plus";
      plus.textContent = "添加";
      const plusObj = new CSS2DObject(plus);
      plusObj.position.set(pos.x, 0.04, pos.z);
      scene.add(plusObj);
      pad.userData.plus = plus;
      slotPads.push(pad);
    });
  }

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enabled = !isTouch;
  controls.enablePan = !isTouch;
  controls.minDistance = 1.6;
  controls.maxDistance = 14;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = Math.PI - 0.18;
  controls.keys = { LEFT: "", UP: "", RIGHT: "", BOTTOM: "" };
  controls.target.set(0, isTouch ? 0.42 : 0.55, isTouch ? -0.15 : 0);
  controls.update();
  if (isTouch) camera.lookAt(controls.target);

  const homeCam = camera.position.clone();
  const homeTarget = controls.target.clone();

  const keys = new Set();
  const moveFwd = new THREE.Vector3();
  const moveRight = new THREE.Vector3();
  const moveVec = new THREE.Vector3();
  let fpsActor = null;
  let lookYaw = 0;
  let lookPitch = 0;

  function typing() {
    const el = document.activeElement;
    return el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT");
  }

  function exitFps() {
    if (!fpsActor) return;
    fpsActor.firstPerson = false;
    fpsActor.root.visible = true;
    if (fpsActor.thoughtEl) fpsActor.thoughtEl.style.opacity = "";
    if (fpsActor.label?.element) fpsActor.label.element.style.opacity = "";
    fpsActor = null;
    controls.enabled = true;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    const hair = document.getElementById("crosshair");
    if (hair) hair.hidden = true;
  }

  function enterFps(actor) {
    if (!actor || actor.unit.flying) return;
    if (fpsActor && fpsActor !== actor) exitFps();
    fpsActor = actor;
    actor.firstPerson = true;
    actor.root.visible = false;
    if (actor.thoughtEl) actor.thoughtEl.style.opacity = "0";
    if (actor.label?.element) actor.label.element.style.opacity = "0";
    selectActor(actor);
    controls.enabled = false;
    lookYaw = actor.faceYaw || 0;
    lookPitch = 0;
    canvas.requestPointerLock?.();
    const hair = document.getElementById("crosshair");
    if (hair) hair.hidden = false;
  }

  window.addEventListener(
    "keydown",
    (e) => {
      if (isTouch || typing()) return;
      keys.add(e.code);
      if (e.code === "Escape") exitFps();
      if (["KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)) e.preventDefault();
      const digit = e.code.match(/^Digit([1-8])$/);
      if (digit && fpsActor) {
        e.preventDefault();
        api.onFpsShoot?.(Number(digit[1]) - 1);
      }
    },
    { capture: true }
  );
  window.addEventListener(
    "keyup",
    (e) => keys.delete(e.code),
    { capture: true }
  );
  document.addEventListener("pointerlockchange", () => {
    if (!fpsActor && document.pointerLockElement === canvas) document.exitPointerLock();
  });
  document.addEventListener("mousemove", (e) => {
    if (!fpsActor || document.pointerLockElement !== canvas) return;
    lookYaw -= e.movementX * 0.0024;
    lookPitch -= e.movementY * 0.002;
    lookPitch = THREE.MathUtils.clamp(lookPitch, -1.15, 1.05);
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const planeHit = new THREE.Vector3();
  const grabOffset = new THREE.Vector3();
  const xzPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const camDir = new THREE.Vector3();
  const liftPlane = new THREE.Plane();
  let dragging = null;
  let lifting = false;

  function setPointer(e) {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  }

  function pick(e) {
    setPointer(e);
    raycaster.setFromCamera(pointer, camera);
    return pickActor(raycaster);
  }

  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0) return;
      if (isTouch) return;
      if (fpsActor) {
        if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
        return;
      }
      const found = pick(e);
      if (!found) return;
      e.stopImmediatePropagation();
      dragging = found.actor;
      lifting = e.shiftKey;
      selectActor(dragging);
      controls.enabled = false;
      canvas.setPointerCapture(e.pointerId);
      grabOffset.copy(dragging.place).sub(found.hit.point);
      if (lifting) {
        camera.getWorldDirection(camDir);
        liftPlane.setFromNormalAndCoplanarPoint(camDir, found.hit.point);
      } else {
        xzPlane.constant = -dragging.place.y;
      }
      canvas.style.cursor = "grabbing";
    },
    true
  );

  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) {
      canvas.style.cursor = pick(e) ? "grab" : "";
      return;
    }
    setPointer(e);
    raycaster.setFromCamera(pointer, camera);
    if (lifting || e.shiftKey) {
      camera.getWorldDirection(camDir);
      liftPlane.setFromNormalAndCoplanarPoint(camDir, dragging.root.position);
      if (!raycaster.ray.intersectPlane(liftPlane, planeHit)) return;
      dragging.setPlace(planeHit.x + grabOffset.x, planeHit.y + grabOffset.y, planeHit.z + grabOffset.z);
    } else {
      xzPlane.constant = -dragging.place.y;
      if (!raycaster.ray.intersectPlane(xzPlane, planeHit)) return;
      dragging.setPlace(planeHit.x + grabOffset.x, dragging.place.y, planeHit.z + grabOffset.z);
    }
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = null;
    lifting = false;
    controls.enabled = true;
    canvas.style.cursor = "";
    if (e && canvas.hasPointerCapture?.(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  }
  let tapStart = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (!isTouch || e.button !== 0) return;
    tapStart = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", (e) => {
    tapStart = null;
    endDrag(e);
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!isTouch || !tapStart) return;
    const dx = e.clientX - tapStart.x;
    const dy = e.clientY - tapStart.y;
    tapStart = null;
    if (Math.hypot(dx, dy) > 16) return;
    const found = pick(e);
    if (found) {
      selectActor(found.actor);
      api.onStageTap?.({ actor: found.actor, slot: found.actor.slotIndex });
      return;
    }
    setPointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(slotPads, false);
    const slot = hits[0]?.object?.userData?.slotIndex;
    if (slot == null) return;
    api.onStageTap?.({ actor: null, slot });
  });
  canvas.addEventListener("click", (e) => {
    if (isTouch || fpsActor) return;
    const found = pick(e);
    if (found) {
      selectActor(found.actor);
      api.onPickActor?.(found.actor);
    }
  });
  canvas.addEventListener("dblclick", (e) => {
    e.preventDefault();
    if (isTouch) return;
    endDrag(e);
    const found = pick(e);
    if (found) enterFps(found.actor);
    else exitFps();
  });

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    labelRenderer.setSize(w, h);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(resize).observe(canvas);
  }
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    const boot = document.getElementById("boot");
    if (boot) {
      boot.hidden = false;
      boot.innerHTML = "<p>画面中断了，请刷新页面</p>";
    }
  });
  resize();

  const goneQueue = [];
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const gone = tickWorld(dt, now / 1000);
    if (gone.length) goneQueue.push(...gone);
    if (fpsActor && (fpsActor.gone || fpsActor.unit.flying)) exitFps();

    const shiftHeld = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const flyingCam = !isTouch && !fpsActor && !dragging && !typing() && shiftHeld;
    if (flyingCam) {
      controls.enableRotate = false;
      controls.enablePan = false;
      camera.getWorldDirection(moveFwd);
      if (moveFwd.lengthSq() > 1e-6) {
        moveFwd.normalize();
        moveVec.copy(moveFwd).multiplyScalar(4.6 * dt);
        camera.position.add(moveVec);
        controls.target.add(moveVec);
      }
    } else if (!fpsActor) {
      controls.enableRotate = true;
      controls.enablePan = !isTouch;
    }

    if (fpsActor && !typing()) {
      const w = keys.has("KeyW") ? 1 : 0;
      const s = keys.has("KeyS") ? 1 : 0;
      const a = keys.has("KeyA") ? 1 : 0;
      const d = keys.has("KeyD") ? 1 : 0;
      if (w || s || a || d) {
        camera.rotation.set(lookPitch, lookYaw, 0, "YXZ");
        camera.getWorldDirection(moveFwd);
        moveFwd.y = 0;
        if (moveFwd.lengthSq() < 1e-6) moveFwd.set(0, 0, -1);
        moveFwd.normalize();
        moveRight.set(moveFwd.z, 0, -moveFwd.x);
        moveVec
          .copy(moveFwd)
          .multiplyScalar(w - s)
          .addScaledVector(moveRight, a - d);
        if (moveVec.lengthSq() > 1e-6) {
          moveVec.normalize().multiplyScalar(2.6 * dt);
          fpsActor.setPlace(
            fpsActor.place.x + moveVec.x,
            fpsActor.place.y,
            fpsActor.place.z + moveVec.z
          );
        }
      }
    }

    if (fpsActor) {
      fpsActor.faceYaw = lookYaw;
      camera.position.set(fpsActor.place.x, fpsActor.place.y + 1.16, fpsActor.place.z);
      camera.rotation.set(lookPitch, lookYaw, 0, "YXZ");
    }

    if (!isTouch) {
      const sel = selectedActor();
      if (sel) paintSticker(sel.display.A, sel.display.B, sel.display.C, sel.display.D, now / 1000);
      else paintSticker(0, 0, 0, 0, 0);
    }
    tickClub(now / 1000);
    if (isTouch) {
      for (const pad of slotPads) {
        const taken = !!actorInSlot(pad.userData.slotIndex);
        if (pad.userData.plus) pad.userData.plus.style.opacity = taken ? "0" : "1";
      }
    }
    if (!fpsActor && !flyingCam && !isTouch) controls.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  setCaptureHandle({
    grabSticker(actor) {
      if (!actor?.root) return null;

      const hidden = [];
      scene.traverse((obj) => {
        if (!obj.isMesh && !obj.isSkinnedMesh && !obj.isSprite) return;
        let p = obj;
        let under = false;
        while (p) {
          if (p === actor.root) {
            under = true;
            break;
          }
          p = p.parent;
        }
        if (!under) {
          hidden.push([obj, obj.visible]);
          obj.visible = false;
        }
      });

      const mats = [];
      actor.root.visible = true;
      actor.root.traverse((obj) => {
        obj.visible = true;
        const list = obj.material ? [].concat(obj.material) : [];
        for (const m of list) {
          if (!m) continue;
          mats.push([m, m.opacity, m.transparent]);
          m.opacity = 1;
          if ("transparent" in m) m.transparent = false;
        }
      });
      const extras = [actor.ring, actor.fist].filter(Boolean);
      const extraVis = extras.map((o) => o.visible);
      extras.forEach((o) => {
        o.visible = false;
      });

      const hemiI = hemi.intensity;
      const sunI = sun.intensity;
      const fillI = fill.intensity;
      hemi.intensity = 1.15;
      sun.intensity = 1.35;
      fill.intensity = 0.45;

      const box = new THREE.Box3().setFromObject(actor.root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const dist = Math.max(size.x, size.y * 0.62, size.z, 0.4) * 2.45 + 0.4;
      const yaw = actor.faceYaw || 0;
      const shotCam = new THREE.PerspectiveCamera(30, 1, 0.05, 40);
      shotCam.position.set(
        center.x + Math.sin(yaw) * dist,
        center.y + size.y * 0.06,
        center.z + Math.cos(yaw) * dist
      );
      shotCam.lookAt(center.x, center.y + size.y * 0.02, center.z);

      const fog = scene.fog;
      scene.fog = null;
      const prevC = renderer.getClearColor(new THREE.Color());
      const prevA = renderer.getClearAlpha();
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(1024, 1024, false);
      renderer.render(scene, shotCam);

      const copy = document.createElement("canvas");
      copy.width = 1024;
      copy.height = 1024;
      const ctx = copy.getContext("2d");
      ctx.drawImage(renderer.domElement, 0, 0, 1024, 1024);
      const img = ctx.getImageData(0, 0, 1024, 1024);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 18) {
          d[i] = 0;
          d[i + 1] = 0;
          d[i + 2] = 0;
          d[i + 3] = 0;
        }
      }
      ctx.putImageData(img, 0, 0);

      extras.forEach((o, i) => {
        o.visible = extraVis[i];
      });
      for (const [obj, vis] of hidden) obj.visible = vis;
      for (const [m, op, tr] of mats) {
        m.opacity = op;
        if ("transparent" in m) m.transparent = tr;
      }
      hemi.intensity = hemiI;
      sun.intensity = sunI;
      fill.intensity = fillI;
      scene.fog = fog;
      renderer.setClearColor(prevC, prevA);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouch ? 1.5 : 2));
      resize();
      renderer.render(scene, camera);
      return copy;
    },
  });

  const mouthWorld = new THREE.Vector3();
  const api = {
    scene,
    camera,
    renderer,
    onFpsShoot: null,
    onPickActor: null,
    onStageTap: null,
    takeGone() {
      return goneQueue.splice(0, goneQueue.length);
    },
    pickAt(x, y) {
      const r = canvas.getBoundingClientRect();
      pointer.x = ((x - r.left) / r.width) * 2 - 1;
      pointer.y = -((y - r.top) / r.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const found = pickActor(raycaster);
      return found?.actor || null;
    },
    fpsActor() {
      return fpsActor;
    },
    pickCenter() {
      pointer.x = 0;
      pointer.y = 0;
      raycaster.setFromCamera(pointer, camera);
      const found = pickActor(raycaster);
      return found?.actor || null;
    },
    mouthScreen(actor) {
      if (!actor) return null;
      const yaw = actor.faceYaw || 0;
      mouthWorld.set(
        actor.place.x + Math.sin(yaw) * 0.12,
        actor.place.y + 1.08,
        actor.place.z + Math.cos(yaw) * 0.12
      );
      mouthWorld.project(camera);
      const r = canvas.getBoundingClientRect();
      return {
        x: r.left + (mouthWorld.x * 0.5 + 0.5) * r.width,
        y: r.top + (-mouthWorld.y * 0.5 + 0.5) * r.height,
      };
    },
    canvasCenter() {
      const r = canvas.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    },
    resetView() {
      exitFps();
      camera.position.copy(homeCam);
      controls.target.copy(homeTarget);
      if (isTouch) camera.lookAt(controls.target);
      else controls.update();
    },
    frameActor(actor) {
      if (!actor) return;
      exitFps();
      controls.target.copy(actor.place);
      camera.position.set(actor.place.x, actor.place.y + 1.6, actor.place.z + 3.2);
      controls.update();
    },
  };
  return api;
}

