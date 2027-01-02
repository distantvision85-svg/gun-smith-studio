/**
 * @module scene/pbr-materials
 * Procedural and photo-backed PBR texture bank for stock finishes, checkering,
 * knurling, and brushed steel.
 *
 * GPU memory invariants:
 * - Cached textures are tagged `userData.sharedCached = true` so recursive
 *   scene disposal (`disposeObject3DRecursive`) skips them across rebuilds.
 * - Procedural 2D canvases are cached separately from `THREE.CanvasTexture`
 *   instances so normal/roughness-only maps (`brushed_steel`) never allocate an
 *   unused albedo GPU texture or run a synchronous 512x512 PNG encode.
 * - Fallback wood textures created while photo skins are still loading are
 *   explicitly disposed once the `<img>` `load` callback replaces them.
 */

/**
 * Creates a texture/PBR map bank bound to the active Three.js instance and renderer.
 *
 * @param {object} deps - Injected dependencies (`THREE`, `SKIN_CATALOG`, `lerp`, `getRenderer`, `onTextureReady`).
 * @returns {object} Texture cache and PBR map factory methods.
 */
export function createPBRMaterialBank({ THREE, SKIN_CATALOG, lerp, getRenderer, onTextureReady }) {
  const rebuildRifle3D = () => { if (typeof onTextureReady === 'function') onTextureReady(); };
    const textureCache = {};
    const proceduralCanvasCache = {};
    const pbrMapCache = {};
    const texLoader = new THREE.TextureLoader();

    function configureTexture(tex, isColor = true) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      const _rend = typeof getRenderer === "function" ? getRenderer() : null;
      tex.anisotropy = _rend ? Math.min(16, _rend.capabilities.getMaxAnisotropy()) : 8;
      if ('colorSpace' in tex && THREE.SRGBColorSpace) {
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : (THREE.NoColorSpace || '');
      } else if (THREE.sRGBEncoding !== undefined) {
        tex.encoding = isColor ? THREE.sRGBEncoding : THREE.LinearEncoding;
      }
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.userData = Object.assign({}, tex.userData, { sharedCached: true });
      tex.needsUpdate = true;
      return tex;
    }

    // Synthesize tangent-space Normal Map (Sobel filter) & Pore Roughness Map from any wood/composite source
    function synthesizePBRMaps(sourceEl, strength = 2.2, baseRoughMin = 0.26, baseRoughMax = 0.82) {
      const sz = 256;
      const srcC = document.createElement('canvas');
      srcC.width = sz; srcC.height = sz;
      const sCtx = srcC.getContext('2d');
      sCtx.drawImage(sourceEl, 0, 0, sz, sz);
      const srcData = sCtx.getImageData(0, 0, sz, sz).data;

      const gray = new Float32Array(sz * sz);
      for (let i = 0; i < sz * sz; i++) {
        gray[i] = (srcData[i * 4] * 0.299 + srcData[i * 4 + 1] * 0.587 + srcData[i * 4 + 2] * 0.114) / 255.0;
      }

      const normC = document.createElement('canvas');
      normC.width = sz; normC.height = sz;
      const nCtx = normC.getContext('2d');
      const nImg = nCtx.createImageData(sz, sz);

      const roughC = document.createElement('canvas');
      roughC.width = sz; roughC.height = sz;
      const rCtx = roughC.getContext('2d');
      const rImg = rCtx.createImageData(sz, sz);

      for (let y = 0; y < sz; y++) {
        const ym = (y - 1 + sz) % sz, yp = (y + 1) % sz;
        for (let x = 0; x < sz; x++) {
          const xm = (x - 1 + sz) % sz, xp = (x + 1) % sz;
          // 3x3 Sobel gradient for crisp grain & pore normals
          const tl = gray[ym * sz + xm], t = gray[ym * sz + x], tr = gray[ym * sz + xp];
          const l = gray[y * sz + xm], c = gray[y * sz + x], r = gray[y * sz + xp];
          const bl = gray[yp * sz + xm], b = gray[yp * sz + x], br = gray[yp * sz + xp];
          const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
          const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
          let nx = -dx * strength, ny = -dy * strength, nz = 1.0;
          const invL = 1.0 / Math.hypot(nx, ny, nz);
          const idx = (y * sz + x) * 4;
          nImg.data[idx] = Math.round((nx * invL * 0.5 + 0.5) * 255);
          nImg.data[idx + 1] = Math.round((ny * invL * 0.5 + 0.5) * 255);
          nImg.data[idx + 2] = Math.round((nz * invL * 0.5 + 0.5) * 255);
          nImg.data[idx + 3] = 255;

          // Darker wood pores -> higher roughness; denser lighter grain -> sleeker sheen
          const roughVal = Math.round(lerp(baseRoughMax, baseRoughMin, Math.pow(c, 0.85)) * 255);
          rImg.data[idx] = roughVal;
          rImg.data[idx + 1] = roughVal;
          rImg.data[idx + 2] = roughVal;
          rImg.data[idx + 3] = 255;
        }
      }
      nCtx.putImageData(nImg, 0, 0);
      rCtx.putImageData(rImg, 0, 0);
      return {
        normalMap: configureTexture(new THREE.CanvasTexture(normC), false),
        roughnessMap: configureTexture(new THREE.CanvasTexture(roughC), false)
      };
    }

    function createProceduralCanvas(kind) {
      if (proceduralCanvasCache[kind]) return proceduralCanvasCache[kind];
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      if (kind === 'birch_laminate') {
        const colors = ['#1f2329', '#383d46', '#696e75', '#2a2e35', '#8b8f94', '#1b1e24'];
        for (let y = 0; y < 512; y++) {
          const wave = Math.sin(y * 0.045) * 5;
          const idx = Math.floor(Math.abs(y + wave) / 9) % colors.length;
          ctx.fillStyle = colors[idx];
          ctx.fillRect(0, y, 512, 1);
          ctx.fillStyle = 'rgba(0,0,0,0.08)';
          for (let k = 0; k < 14; k++) ctx.fillRect((y * 37 + k * 79) % 512, y, 16, 1);
        }
      } else if (kind === 'carbon_twill') {
        ctx.fillStyle = '#181b20';
        ctx.fillRect(0, 0, 512, 512);
        const cell = 8;
        for (let y = 0; y < 512; y += cell) {
          for (let x = 0; x < 512; x += cell) {
            const phase = ((x / cell) + (y / cell)) % 4;
            const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
            if (phase < 2) { g.addColorStop(0, '#2c323c'); g.addColorStop(1, '#14171c'); }
            else { g.addColorStop(0, '#14171c'); g.addColorStop(1, '#373e4c'); }
            ctx.fillStyle = g;
            ctx.fillRect(x, y, cell - 1, cell - 1);
          }
        }
      } else if (kind === 'checkering') {
        c.width = 512; c.height = 512;
        ctx.fillStyle = '#bcbcbc';
        ctx.fillRect(0, 0, 512, 512);
        // Classic 20 LPI 60-degree diamond checkering pattern with crisp V-grooves & border mullion
        ctx.strokeStyle = '#121212';
        ctx.lineWidth = 3.2;
        for (let i = -512; i < 1024; i += 18) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 320, 512); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(i, 512); ctx.lineTo(i + 320, 0); ctx.stroke();
        }
        // Subtle bevel highlight inside diamond tips
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.0;
        for (let i = -512; i < 1024; i += 18) {
          ctx.beginPath(); ctx.moveTo(i + 2, 0); ctx.lineTo(i + 322, 512); ctx.stroke();
        }
      } else if (kind === 'brushed_steel') {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y++) {
          const v = 115 + Math.floor(Math.sin(y * 1.7) * 18 + (Math.random() - 0.5) * 24);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(0, y, 512, 1);
        }
      }
      proceduralCanvasCache[kind] = c;
      return c;
    }

    /**
     * Returns a cached procedural `THREE.CanvasTexture` and its backing canvas.
     * Pass `{ includeDataUrl: false }` when only GPU maps are needed, or
     * `{ swatchSize: 64 }` for compact CSS thumbnail data URLs.
     *
     * @param {string} kind - Procedural pattern key (`birch_laminate`, `carbon_twill`, `checkering`, `brushed_steel`).
     * @param {{ includeDataUrl?: boolean, swatchSize?: number }} [opts={}] - Data URL generation options.
     * @returns {{ tex: any, canvas: HTMLCanvasElement, dataUrl: string|null }}
     */
    function createProceduralCanvasTexture(kind, opts = {}) {
      const c = createProceduralCanvas(kind);
      let tex = textureCache[kind];
      if (!tex) {
        tex = configureTexture(new THREE.CanvasTexture(c), kind !== 'checkering' && kind !== 'brushed_steel');
        textureCache[kind] = tex;
      }
      let dataUrl = null;
      if (opts.includeDataUrl !== false) {
        const swatchSize = Number(opts.swatchSize) || 0;
        if (swatchSize > 0 && swatchSize < c.width) {
          const thumb = document.createElement('canvas');
          thumb.width = swatchSize; thumb.height = swatchSize;
          thumb.getContext('2d').drawImage(c, 0, 0, swatchSize, swatchSize);
          dataUrl = thumb.toDataURL('image/png');
        } else {
          dataUrl = c.toDataURL('image/png');
        }
      }
      return { tex, canvas: c, dataUrl };
    }

    function createPOTWoodFallbackCanvas(baseHex) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex || '#7a4b2a';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = 'rgba(25, 12, 5, 0.28)';
      ctx.lineWidth = 2;
      for (let y = 0; y < 512; y += 6) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(170, y + Math.sin(y * 0.05) * 14, 340, y - Math.cos(y * 0.04) * 14, 512, y);
        ctx.stroke();
      }
      return c;
    }

    function resampleImgToPOTCanvas(imgEl, size = 512) {
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      const ctx = c.getContext('2d');
      ctx.drawImage(imgEl, 0, 0, size, size);
      return c;
    }

    function getSkinPBRSet(skinId) {
      if (pbrMapCache[skinId]) return pbrMapCache[skinId];
      const skin = SKIN_CATALOG[skinId] || SKIN_CATALOG.turkish_walnut;
      if (skin.type === 'img') {
        const imgEl = document.getElementById(skin.imgId);
        const set = { map: null, normalMap: null, roughnessMap: null };
        const applyImg = () => {
          const prevMaps = [set.map, set.normalMap, set.roughnessMap];
          const potCanvas = resampleImgToPOTCanvas(imgEl, 512);
          set.map = configureTexture(new THREE.CanvasTexture(potCanvas), true);
          const maps = synthesizePBRMaps(potCanvas, 1.85, 0.24, 0.78);
          set.normalMap = maps.normalMap;
          set.roughnessMap = maps.roughnessMap;
          prevMaps.forEach(t => { if (t && typeof t.dispose === 'function') t.dispose(); });
        };
        if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
          applyImg();
        } else {
          const fbCanvas = createPOTWoodFallbackCanvas(skin.baseColor);
          set.map = configureTexture(new THREE.CanvasTexture(fbCanvas), true);
          const maps = synthesizePBRMaps(fbCanvas, 1.6, 0.24, 0.76);
          set.normalMap = maps.normalMap;
          set.roughnessMap = maps.roughnessMap;
          if (imgEl) {
            imgEl.addEventListener('load', () => {
              applyImg();
              if (typeof onTextureReady === 'function') onTextureReady();
            }, { once: true });
          }
        }
        pbrMapCache[skinId] = set;
        return set;
      } else {
        const res = createProceduralCanvasTexture(skinId, { includeDataUrl: false });
        const maps = synthesizePBRMaps(res.canvas, skinId === 'carbon_twill' ? 3.2 : 1.6, 0.22, 0.72);
        const set = { map: res.tex, normalMap: maps.normalMap, roughnessMap: maps.roughnessMap };
        pbrMapCache[skinId] = set;
        return set;
      }
    }

    function getBrushedSteelMaps() {
      if (pbrMapCache._steel) return pbrMapCache._steel;
      const canvas = createProceduralCanvas('brushed_steel');
      const maps = synthesizePBRMaps(canvas, 0.85, 0.16, 0.34);
      pbrMapCache._steel = maps;
      return maps;
    }

    function getKnurlMaps() {
      if (pbrMapCache._knurl) return pbrMapCache._knurl;
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#a0a0a0';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#181818';
      ctx.lineWidth = 2.0;
      for (let i = -256; i < 512; i += 10) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, 256); ctx.lineTo(i + 256, 0); ctx.stroke();
      }
      const maps = synthesizePBRMaps(c, 3.6, 0.35, 0.78);
      pbrMapCache._knurl = maps;
      return maps;
    }

    function getCheckeringMaps() {
      if (pbrMapCache._checkering) return pbrMapCache._checkering;
      const res = createProceduralCanvasTexture('checkering', { includeDataUrl: false });
      const maps = synthesizePBRMaps(res.canvas, 4.2, 0.65, 0.96);
      pbrMapCache._checkering = { map: res.tex, ...maps };
      return pbrMapCache._checkering;
    }


  return {
    textureCache,
    configureTexture,
    synthesizePBRMaps,
    createProceduralCanvasTexture,
    createPOTWoodFallbackCanvas,
    resampleImgToPOTCanvas,
    getSkinPBRSet,
    getBrushedSteelMaps,
    getKnurlMaps,
    getCheckeringMaps,
  };
}
