/**
 * @module scene/scene
 * Three.js WebGL scene lifecycle, damped spherical orbit controls, procedural
 * studio IBL, and recursive GPU resource disposal.
 *
 * Idle-sleep rendering invariant:
 * - The `requestAnimationFrame` loop runs only while orbit/focus damping is
 *   settling, `state.autoRotate` is enabled, or `requestRender()` is triggered.
 *   Once deltas drop below epsilon, the loop halts (`rafId = null`) for zero
 *   idle CPU/GPU usage and wakes automatically on pointer, wheel, or state events.
 */

/**
 * Recursively removes all children from `root` and disposes their geometries,
 * materials, and textures while preserving shared bank assets tagged with
 * `userData.sharedCached = true`.
 *
 * @param {object} root - Three.js `Object3D` or `Group` container to clear.
 */
export function disposeObject3DRecursive(root) {
  if (!root) return;
  const disposedGeoms = new Set();
  const disposedMats = new Set();
  const disposeChild = (obj) => {
    if (!obj) return;
    if (obj.children && obj.children.length) {
      while (obj.children.length > 0) {
        const child = obj.children.pop();
        disposeChild(child);
      }
    }
    if (obj.geometry && typeof obj.geometry.dispose === 'function' && !disposedGeoms.has(obj.geometry)) {
      disposedGeoms.add(obj.geometry);
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !m.userData?.sharedCached && typeof m.dispose === 'function' && !disposedMats.has(m)) {
          disposedMats.add(m);
          ['map', 'normalMap', 'roughnessMap', 'bumpMap', 'metalnessMap', 'aoMap', 'emissiveMap'].forEach(k => {
            const tex = m[k];
            if (tex && !tex.userData?.sharedCached && typeof tex.dispose === 'function') tex.dispose();
          });
          m.dispose();
        }
      }
    }
  };
  while (root.children.length > 0) {
    disposeChild(root.children.pop());
  }
}

/**
 * Creates the WebGL scene manager, damped orbit controller, and lighting rig.
 *
 * @param {object} deps - Injected dependencies (`THREE`, `state`, `configureTexture`, `onInitialBuild`).
 * @returns {object} Scene lifecycle, camera preset, lighting, and render-scheduling API.
 */
export function createSceneManager({ THREE, state, configureTexture, onInitialBuild }) {
    let renderer, scene, camera, rifleGroup, studioEnvTex;
    let hemiLight, keyLight, fillLight, rimLight, studioGrid;
    // Damped spherical orbit & focus targets for silky-smooth CAD handling
    let targetSpherical = { theta: 0.42, phi: 1.32, radius: 54 };
    let currentSpherical = { theta: 0.42, phi: 1.32, radius: 54 };
    let targetFocus = new THREE.Vector3(-1.5, -1.2, 0);
    let currentFocus = new THREE.Vector3(-1.5, -1.2, 0);
    let isDragging = false, isPanning = false, lastMouse = { x: 0, y: 0 };
    let activePointers = new Map();
    let lastPinchDist = 0;
    let rebuildQueued = false;
    let needsRender = true;
    let rafId = null;
    function ensureLoop() {
      if (rafId === null) {
        rafId = requestAnimationFrame(animateLoop);
      }
    }
    const requestRender = () => { needsRender = true; ensureLoop(); };

    function buildStudioEnvMap(rend) {
      const pmrem = new THREE.PMREMGenerator(rend);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x3a4659);

      // Procedural HDR Studio Gradient Dome (zenith -> workshop horizon -> negative-fill floor)
      const domeCanvas = document.createElement('canvas');
      domeCanvas.width = 256; domeCanvas.height = 128;
      const dCtx = domeCanvas.getContext('2d');
      const dGrad = dCtx.createLinearGradient(0, 0, 0, 128);
      dGrad.addColorStop(0.0, '#1e2738');
      dGrad.addColorStop(0.42, '#2d3748');
      dGrad.addColorStop(0.54, '#1b1d24');
      dGrad.addColorStop(1.0, '#0a0d12');
      dCtx.fillStyle = dGrad;
      dCtx.fillRect(0, 0, 256, 128);
      const domeTex = new THREE.CanvasTexture(domeCanvas);
      const envDome = new THREE.Mesh(
        new THREE.SphereGeometry(48, 32, 16),
        new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide })
      );
      envScene.add(envDome);

      const makeHdrPanel = (w, h, r, g, b) => {
        const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(r, g, b) });
        return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      };

      // 1. High-Luminance Linear Overhead Strip Softbox (crisp rolled specular streak down barrel & comb)
      const stripTop = makeHdrPanel(42, 5.5, 3.6, 3.45, 3.15);
      stripTop.position.set(0, 15, 3.5);
      stripTop.lookAt(0, 0, 0);
      envScene.add(stripTop);

      // 2. Warm Right-Front Key Softbox (HDR luminance for blued steel & clearcoat walnut)
      const keyBox = makeHdrPanel(20, 12, 2.85, 2.45, 1.95);
      keyBox.position.set(17, 10, 15);
      keyBox.lookAt(0, 0, 0);
      envScene.add(keyBox);

      // 3. Cool Left-Rear Rim Strip (separates receiver flats & cheekpiece shadow-line)
      const rimBox = makeHdrPanel(30, 6.5, 2.1, 2.6, 3.5);
      rimBox.position.set(-14, 8.5, -15);
      rimBox.lookAt(0, 0, 0);
      envScene.add(rimBox);

      // 4. Low Specular Kicker Strip (catches bevel chamfers on receiver, trigger guard & barrel underside)
      const kickerBox = makeHdrPanel(24, 3.2, 1.75, 1.55, 1.35);
      kickerBox.position.set(8, -4.5, 16);
      kickerBox.lookAt(0, 0, 0);
      envScene.add(kickerBox);

      // 5. Negative-Fill Studio Floor for Deep Metallic Contrast
      const warmBounce = new THREE.Mesh(
        new THREE.PlaneGeometry(40, 40),
        new THREE.MeshBasicMaterial({ color: 0x1a1512 })
      );
      warmBounce.position.set(0, -11, 0);
      warmBounce.rotation.x = -Math.PI / 2;
      envScene.add(warmBounce);

      const rt = pmrem.fromScene(envScene, 0.025);
      pmrem.dispose();
      disposeObject3DRecursive(envScene);
      domeTex.dispose();
      return rt.texture;
    }

    function initThreeJS() {
      const host = document.getElementById('webgl-host-main');
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x1e2633);

      camera = new THREE.PerspectiveCamera(32, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 220);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(host.clientWidth, host.clientHeight);
      if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace; else renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.touchAction = 'none';
      renderer.domElement.style.cursor = 'grab';
      renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); }, false);
      renderer.domElement.addEventListener('webglcontextrestored', () => { requestRender(); }, false);
      host.appendChild(renderer.domElement);

      studioEnvTex = buildStudioEnvMap(renderer);
      scene.environment = studioEnvTex;

      // Balanced Studio Lighting
      hemiLight = new THREE.HemisphereLight(0xfff8ee, 0x475569, 1.85);
      scene.add(hemiLight);

      keyLight = new THREE.DirectionalLight(0xfff1dc, 3.4);
      keyLight.position.set(14, 22, 18);
      keyLight.castShadow = true;
      const shRes = window.innerWidth < 768 ? 1024 : 2048;
      keyLight.shadow.mapSize.set(shRes, shRes);
      if (keyLight.shadow.camera) {
        keyLight.shadow.camera.left = -26;
        keyLight.shadow.camera.right = 26;
        keyLight.shadow.camera.top = 14;
        keyLight.shadow.camera.bottom = -14;
        keyLight.shadow.camera.near = 4;
        keyLight.shadow.camera.far = 64;
      }
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
      scene.add(keyLight);

      fillLight = new THREE.DirectionalLight(0xcbe0ff, 1.85);
      fillLight.position.set(-18, 10, -16);
      scene.add(fillLight);

      rimLight = new THREE.DirectionalLight(0xffb86c, 1.45);
      rimLight.position.set(-8, -6, -18);
      scene.add(rimLight);

      // Studio Floor with Soft Grounded Contact Shadows & Subtle Precision Grid
      const floorCanvas = document.createElement('canvas');
      floorCanvas.width = 512; floorCanvas.height = 512;
      const fCtx = floorCanvas.getContext('2d');
      const radGrad = fCtx.createRadialGradient(256, 256, 20, 256, 256, 256);
      radGrad.addColorStop(0, '#1d2330');
      radGrad.addColorStop(0.55, '#131720');
      radGrad.addColorStop(1, '#0d1017');
      fCtx.fillStyle = radGrad;
      fCtx.fillRect(0, 0, 512, 512);
      const floorTex = configureTexture(new THREE.CanvasTexture(floorCanvas), true);
      const studioFloor = new THREE.Mesh(
        new THREE.CircleGeometry(44, 64),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.08 })
      );
      studioFloor.rotation.x = -Math.PI / 2;
      studioFloor.position.y = -6.35;
      studioFloor.receiveShadow = true;
      scene.add(studioFloor);

      // Soft Grounded Contact Shadow Oval directly beneath rifle
      const csCanvas = document.createElement('canvas');
      csCanvas.width = 512; csCanvas.height = 128;
      const csCtx = csCanvas.getContext('2d');
      const csGrad = csCtx.createRadialGradient(256, 64, 12, 256, 64, 240);
      csGrad.addColorStop(0.0, 'rgba(0,0,0,0.62)');
      csGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
      csGrad.addColorStop(1.0, 'rgba(0,0,0,0.0)');
      csCtx.fillStyle = csGrad;
      csCtx.fillRect(0, 0, 512, 128);
      const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(38, 7.5),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(csCanvas), transparent: true, depthWrite: false })
      );
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.set(2, -6.32, 0);
      scene.add(contactShadow);

      studioGrid = new THREE.GridHelper(56, 28, 0x2a3345, 0x181d28);
      studioGrid.position.y = -6.33;
      studioGrid.material.opacity = 0.42;
      studioGrid.material.transparent = true;
      scene.add(studioGrid);

      window.studioAxes = new THREE.AxesHelper(8);
      window.studioAxes.visible = !!state.showAxes;
      scene.add(window.studioAxes);

      rifleGroup = new THREE.Group();
      scene.add(rifleGroup);

      updateCameraFromSpherical();
      attachOrbitControls(renderer.domElement);
      if (typeof onInitialBuild === "function") onInitialBuild();
      requestRender();
    }

    function applyLightingPreset() {
      requestRender();
      if (state.lighting === 'workshop') {
        scene.background = new THREE.Color(0x1e2633);
        hemiLight.intensity = 1.85;
        keyLight.color.setHex(0xfff1dc); keyLight.intensity = 3.4;
        fillLight.color.setHex(0xcbe0ff); fillLight.intensity = 1.85;
        rimLight.color.setHex(0xffb86c); rimLight.intensity = 1.45;
        renderer.toneMappingExposure = 1.25;
      } else if (state.lighting === 'daylight') {
        scene.background = new THREE.Color(0x1c222e);
        hemiLight.intensity = 2.35;
        keyLight.color.setHex(0xffffff); keyLight.intensity = 3.8;
        fillLight.color.setHex(0xe2eeff); fillLight.intensity = 2.2;
        rimLight.color.setHex(0xdbeafe); rimLight.intensity = 0.45;
        renderer.toneMappingExposure = 1.35;
      } else {
        scene.background = new THREE.Color(0x090b0f);
        hemiLight.intensity = 0.35;
        keyLight.color.setHex(0xffe0b2); keyLight.intensity = 1.65;
        fillLight.color.setHex(0x4b6b99); fillLight.intensity = 0.35;
        rimLight.color.setHex(0xf59e0b); rimLight.intensity = 1.2;
        renderer.toneMappingExposure = 1.05;
      }
    }

    function updateCameraFromSpherical() {
      const sinP = Math.sin(currentSpherical.phi);
      camera.position.set(
        currentFocus.x + currentSpherical.radius * sinP * Math.sin(currentSpherical.theta),
        currentFocus.y + currentSpherical.radius * Math.cos(currentSpherical.phi),
        currentFocus.z + currentSpherical.radius * sinP * Math.cos(currentSpherical.theta)
      );
      camera.lookAt(currentFocus);
    }

    function panCameraInViewPlane(dx, dy) {
      const panSpeed = currentSpherical.radius * 0.0014;
      camera.updateMatrixWorld();
      const rightVec = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const upVec = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      targetFocus.addScaledVector(rightVec, -dx * panSpeed);
      targetFocus.addScaledVector(upVec, dy * panSpeed);
      targetFocus.x = Math.max(-24, Math.min(24, targetFocus.x));
      targetFocus.y = Math.max(-10, Math.min(10, targetFocus.y));
      targetFocus.z = Math.max(-10, Math.min(10, targetFocus.z));
    }

    function attachOrbitControls(el) {
      el.addEventListener('contextmenu', e => e.preventDefault());
      el.addEventListener('dblclick', () => setCameraPreset('iso'));
      const raycaster = new THREE.Raycaster();
      const pointerNDC = new THREE.Vector2();
      el.addEventListener('pointermove', e => {
        if (!state.showPartTooltips || state.activePane !== 'assembly' || isDragging || isPanning || !rifleGroup) {
          const tt = document.getElementById('asm-hover-tooltip');
          if (tt) tt.classList.add('hidden');
          return;
        }
        const rect = el.getBoundingClientRect();
        pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(rifleGroup.children, true);
        const hit = hits.find(h => h.object && h.object.userData && h.object.userData.partInfo);
        const tt = document.getElementById('asm-hover-tooltip');
        if (hit && tt) {
          document.getElementById('asm-hover-title').textContent = hit.object.userData.partInfo.title;
          document.getElementById('asm-hover-sub').textContent = hit.object.userData.partInfo.sub;
          tt.classList.remove('hidden');
          el.style.cursor = 'pointer';
        } else if (tt) {
          tt.classList.add('hidden');
          el.style.cursor = 'grab';
        }
      });

      el.addEventListener('pointerdown', e => {
        ensureLoop();
        el.setPointerCapture(e.pointerId);
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size === 1) {
          lastMouse = { x: e.clientX, y: e.clientY };
          if (e.button === 2 || e.button === 1 || e.shiftKey) {
            isPanning = true;
            el.style.cursor = 'move';
          } else {
            isDragging = true;
            el.style.cursor = 'grabbing';
          }
        } else if (activePointers.size === 2) {
          isDragging = false;
          isPanning = false;
          const pts = Array.from(activePointers.values());
          lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          lastMouse = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
        }
      });

      el.addEventListener('pointermove', e => {
        if (!activePointers.has(e.pointerId)) return;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activePointers.size === 2) {
          const pts = Array.from(activePointers.values());
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
          if (lastPinchDist > 0) {
            const delta = lastPinchDist - dist;
            targetSpherical.radius = Math.max(9, Math.min(62, targetSpherical.radius + delta * 0.08));
          }
          panCameraInViewPlane(mid.x - lastMouse.x, mid.y - lastMouse.y);
          lastPinchDist = dist;
          lastMouse = mid;
          requestRender();
          return;
        }

        if (!isDragging && !isPanning) return;
        const dx = e.clientX - lastMouse.x;
        const dy = e.clientY - lastMouse.y;
        lastMouse = { x: e.clientX, y: e.clientY };
        if (isDragging) {
          targetSpherical.theta -= dx * 0.0075;
          targetSpherical.phi = Math.max(0.10, Math.min(Math.PI - 0.10, targetSpherical.phi - dy * 0.0075));
        } else if (isPanning) {
          panCameraInViewPlane(dx, dy);
        }
        requestRender();
      });

      const endPtr = e => {
        activePointers.delete(e.pointerId);
        if (activePointers.size === 0) {
          isDragging = false;
          isPanning = false;
          lastPinchDist = 0;
          el.style.cursor = 'grab';
        }
      };
      el.addEventListener('pointerup', endPtr);
      el.addEventListener('pointercancel', endPtr);

      el.addEventListener('wheel', e => {
        e.preventDefault();
        const step = Math.sign(e.deltaY) * Math.min(4.5, Math.abs(e.deltaY) * 0.025);
        targetSpherical.radius = Math.max(9, Math.min(62, targetSpherical.radius + step));
        requestRender();
      }, { passive: false });
    }

    function setCameraPreset(preset) {
      requestRender();
      targetFocus.set(-1.5, -1.2, 0);
      if (preset === 'iso') { targetSpherical = { theta: 0.44, phi: 1.30, radius: 54 }; }
      else if (preset === 'left') { targetSpherical = { theta: Math.PI, phi: Math.PI / 2, radius: 56 }; }
      else if (preset === 'right') { targetSpherical = { theta: 0, phi: Math.PI / 2, radius: 56 }; }
      else if (preset === 'top') { targetSpherical = { theta: 0.001, phi: 0.12, radius: 58 }; }
      else if (preset === 'butt') { targetFocus.set(-14, -2.5, 0); targetSpherical = { theta: -Math.PI / 2, phi: 1.44, radius: 17 }; }
      else if (preset === 'inlet') { targetFocus.set(-0.8, -0.5, 0); targetSpherical = { theta: 0.45, phi: 0.85, radius: 13.5 }; }
    }


    function mountWebGLIntoActiveHost() {
      if (!renderer) return;
      let targetId = 'webgl-host-main';
      if (state.activePane === 'quad') targetId = 'webgl-host-quad';
      else if (state.activePane === 'assembly') targetId = 'webgl-host-assembly';
      const host = document.getElementById(targetId);
      if (host && renderer.domElement.parentElement !== host) {
        host.appendChild(renderer.domElement);
      }
      resizeWebGL();
    }

    function resizeWebGL() {
      if (!renderer || !camera) return;
      const host = renderer.domElement.parentElement;
      if (!host) return;
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w > 10 && h > 10) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) requestRender();
      });
    }

    function animateLoop() {
      rafId = null;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (state.autoRotate && !isDragging && !isPanning) {
        targetSpherical.theta += 0.005;
      }
      // Smooth exponential damping + True Idle-Sleep Rendering (v5.2.9: halts rAF when settled)
      const damp = 0.14;
      const dTheta = targetSpherical.theta - currentSpherical.theta;
      const dPhi = targetSpherical.phi - currentSpherical.phi;
      const dRad = targetSpherical.radius - currentSpherical.radius;
      const dFocus = currentFocus.distanceToSquared(targetFocus);
      const isMoving = isDragging || isPanning || state.autoRotate ||
        Math.abs(dTheta) > 1e-4 || Math.abs(dPhi) > 1e-4 || Math.abs(dRad) > 1e-3 || dFocus > 1e-5;

      if (isMoving || needsRender) {
        currentSpherical.theta += dTheta * damp;
        currentSpherical.phi += dPhi * damp;
        currentSpherical.radius += dRad * damp;
        currentFocus.lerp(targetFocus, damp);
        updateCameraFromSpherical();
        if (renderer && scene && camera && (state.activePane === 'studio3d' || state.activePane === 'quad' || state.activePane === 'assembly')) {
          renderer.render(scene, camera);
        }
        needsRender = false;
        if (isMoving) ensureLoop();
      }
    }

  return {
    buildStudioEnvMap,
    initThreeJS,
    applyLightingPreset,
    updateCameraFromSpherical,
    panCameraInViewPlane,
    attachOrbitControls,
    setCameraPreset,
    mountWebGLIntoActiveHost,
    resizeWebGL,
    animateLoop,
    getRenderer: () => renderer,
    getScene: () => scene,
    getCamera: () => camera,
    getRifleGroup: () => rifleGroup,
    getStudioGrid: () => studioGrid,
    getTargetSpherical: () => targetSpherical,
    getTargetFocus: () => targetFocus,
    requestRender,
    zoomBy: (delta) => { targetSpherical.radius = Math.max(8, Math.min(72, targetSpherical.radius + delta)); requestRender(); },
    setZoom: (r) => { targetSpherical.radius = r; requestRender(); },
  };
}
