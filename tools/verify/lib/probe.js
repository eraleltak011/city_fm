// =========================================================================
// ページ内で使う計測・操作関数（addInitScript で注入し、window.__probe から呼ぶ）
//   アプリのモジュールは動的 import で取得する（同じURLなのでアプリと同一インスタンス）。
//   リファクタでファイルの場所が変わったら、run.mjs の APP_MODULES だけを直す。
// =========================================================================
(({ modules }) => {
  const mod = {};
  async function load() {
    if (mod.loaded) return mod;
    mod.graphics = await import(modules.graphics);
    mod.state = (await import(modules.state)).state;
    mod.controls = await import(modules.controls);
    mod.loaded = true;
    return mod;
  }

  // ---------------------------------------------------------------------
  // ハッシュ（FNV-1a 32bit を2本走らせて 64bit 相当にする）
  // ---------------------------------------------------------------------
  function hashBytes(bytes) {
    let h1 = 0x811c9dc5, h2 = 0x01000193 ^ bytes.length;
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      h1 = Math.imul(h1 ^ b, 0x01000193);
      h2 = Math.imul(h2 ^ b, 0x5bd1e995);
    }
    return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
  }
  function hashArray(arr) {
    if (!arr) return null;
    return hashBytes(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
  }

  const texCanvas = document.createElement('canvas');
  const texCtx = texCanvas.getContext('2d', { willReadFrequently: true });
  function hashImage(img) {
    if (!img) return null;
    if (Array.isArray(img)) return img.map(hashImage).join('|');
    if (img.data && img.width !== undefined) return `data:${img.width}x${img.height}:${hashArray(img.data)}`;
    const w = img.width, h = img.height;
    if (!w || !h) return `empty:${img.constructor && img.constructor.name}`;
    const drawable = img instanceof HTMLCanvasElement || img instanceof HTMLImageElement ||
      (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) ||
      (typeof OffscreenCanvas !== 'undefined' && img instanceof OffscreenCanvas);
    if (!drawable) return `obj:${w}x${h}`;
    let ctx;
    if (img instanceof HTMLCanvasElement) {
      ctx = img.getContext('2d', { willReadFrequently: true });
    }
    if (!ctx) {
      texCanvas.width = w; texCanvas.height = h;
      texCtx.clearRect(0, 0, w, h);
      texCtx.drawImage(img, 0, 0);
      ctx = texCtx;
    }
    return `img:${w}x${h}:${hashArray(ctx.getImageData(0, 0, w, h).data)}`;
  }

  // ---------------------------------------------------------------------
  // 値の直列化（数値はそのまま＝完全一致で比較する）
  // ---------------------------------------------------------------------
  function plain(v, refs) {
    if (v === null || v === undefined) return v ?? null;
    const t = typeof v;
    if (t === 'number' || t === 'boolean' || t === 'string') return v;
    if (t === 'function') return undefined;
    if (v.isColor) return ['color', v.r, v.g, v.b];
    if (v.isVector2) return ['v2', v.x, v.y];
    if (v.isVector3) return ['v3', v.x, v.y, v.z];
    if (v.isVector4) return ['v4', v.x, v.y, v.z, v.w];
    if (v.isEuler) return ['euler', v.x, v.y, v.z, v.order];
    if (v.isQuaternion) return ['quat', v.x, v.y, v.z, v.w];
    if (v.isMatrix3 || v.isMatrix4) return ['mat', ...v.elements];
    if (v.isTexture) return refs.texture(v);
    if (v.isMaterial) return refs.material(v);
    if (Array.isArray(v)) return v.map(x => plain(x, refs));
    return undefined;
  }

  const MATERIAL_SKIP = new Set(['uuid', 'version', 'userData', 'onBeforeCompile', 'customProgramCacheKey', '_listeners']);
  const TEXTURE_KEYS = ['wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'format', 'type', 'colorSpace',
    'generateMipmaps', 'flipY', 'premultiplyAlpha', 'offset', 'repeat', 'center', 'rotation', 'channel'];

  // ---------------------------------------------------------------------
  // シーンの状態スナップショット
  // ---------------------------------------------------------------------
  async function snapshot({ lite = false } = {}) {
    const { graphics, state } = await load();
    const { scene, camera } = graphics;
    const materials = new Map();
    const textures = new Map();
    const geometries = new Map();

    const refs = {
      texture(tex) {
        if (!textures.has(tex.id)) {
          textures.set(tex.id, null);
          const entry = { id: tex.id, class: tex.constructor.name, image: lite ? null : hashImage(tex.image), imageVersion: tex.version };
          for (const k of TEXTURE_KEYS) entry[k] = plain(tex[k], refs);
          textures.set(tex.id, entry);
        }
        return ['tex', tex.id];
      },
      material(mat) {
        if (!materials.has(mat.id)) {
          materials.set(mat.id, null);
          const entry = { id: mat.id, type: mat.type, programKey: mat.customProgramCacheKey ? mat.customProgramCacheKey() : null };
          for (const k of Object.keys(mat).sort()) {
            if (MATERIAL_SKIP.has(k)) continue;
            const v = plain(mat[k], refs);
            if (v !== undefined) entry[k] = v;
          }
          if (mat.defines) entry.defines = JSON.parse(JSON.stringify(mat.defines));
          if (mat.uniforms) {
            entry.uniforms = {};
            for (const k of Object.keys(mat.uniforms).sort()) entry.uniforms[k] = plain(mat.uniforms[k].value, refs);
          }
          materials.set(mat.id, entry);
        }
        return ['mat', mat.id];
      }
    };

    function geometry(geo) {
      if (lite) return geo.id;
      if (!geometries.has(geo.id)) {
        const attrs = {};
        for (const name of Object.keys(geo.attributes).sort()) {
          const a = geo.attributes[name];
          attrs[name] = { itemSize: a.itemSize, count: a.count, normalized: a.normalized, hash: hashArray(a.array) };
        }
        geometries.set(geo.id, {
          id: geo.id,
          type: geo.type,
          attrs,
          index: geo.index ? { count: geo.index.count, hash: hashArray(geo.index.array) } : null,
          groups: geo.groups.map(g => [g.start, g.count, g.materialIndex]),
          drawRange: [geo.drawRange.start, geo.drawRange.count]
        });
      }
      return geo.id;
    }

    scene.updateMatrixWorld();
    const objects = [];
    scene.traverse(obj => {
      const o = {
        id: obj.id,
        type: obj.type,
        name: obj.name,
        parent: obj.parent ? obj.parent.id : null,
        visible: obj.visible,
        position: [obj.position.x, obj.position.y, obj.position.z],
        quaternion: [obj.quaternion.x, obj.quaternion.y, obj.quaternion.z, obj.quaternion.w],
        scale: [obj.scale.x, obj.scale.y, obj.scale.z],
        renderOrder: obj.renderOrder,
        frustumCulled: obj.frustumCulled,
        layers: obj.layers.mask,
        matrixAutoUpdate: obj.matrixAutoUpdate
      };
      if (obj.geometry) o.geometry = geometry(obj.geometry);
      if (obj.material) o.material = Array.isArray(obj.material) ? obj.material.map(m => refs.material(m)) : refs.material(obj.material);
      if (obj.isInstancedMesh) {
        o.instanceCount = obj.count;
        o.instanceMatrix = hashArray(obj.instanceMatrix.array);
        o.instanceColor = obj.instanceColor ? hashArray(obj.instanceColor.array) : null;
      }
      if (obj.isLight) {
        o.color = plain(obj.color, refs);
        o.intensity = obj.intensity;
        if (obj.groundColor) o.groundColor = plain(obj.groundColor, refs);
      }
      if (obj.isCamera) {
        o.fov = obj.fov; o.near = obj.near; o.far = obj.far; o.aspect = obj.aspect; o.zoom = obj.zoom;
      }
      objects.push(o);
    });

    const stateCopy = {};
    for (const k of Object.keys(state)) {
      const v = state[k];
      if (v === null || typeof v !== 'object') stateCopy[k] = v;
      else stateCopy[k] = JSON.parse(JSON.stringify(v));
    }

    return {
      fog: scene.fog ? { color: plain(scene.fog.color, refs), density: scene.fog.density } : null,
      background: plain(scene.background, refs) ?? null,
      environment: scene.environment ? scene.environment.id : null,
      camera: { position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), fov: camera.fov },
      state: stateCopy,
      counts: { objects: objects.length, geometries: geometries.size, materials: materials.size, textures: textures.size },
      objects,
      geometries: [...geometries.values()].sort((a, b) => a.id - b.id),
      materials: [...materials.values()].sort((a, b) => a.id - b.id),
      textures: [...textures.values()].sort((a, b) => a.id - b.id)
    };
  }

  // ---------------------------------------------------------------------
  // フレームを進めて、最後のフレームの直後にキャンバスを PNG で取得する
  //   preserveDrawingBuffer なしでも、描画と同じタスク内なら読み出せる。
  // ---------------------------------------------------------------------
  async function stepAndCapture(frames, dtMs, capture) {
    const { graphics } = await load();
    if (frames > 1) window.__verify.step(frames - 1, dtMs);
    const info = graphics.renderer.info;
    info.autoReset = false;
    info.reset();
    const wall0 = window.__realNow();
    window.__verify.step(1, dtMs);
    const wall = window.__realNow() - wall0;
    const metrics = {
      calls: info.render.calls,
      triangles: info.render.triangles,
      points: info.render.points,
      lines: info.render.lines,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs ? info.programs.length : null,
      lastFrameWallMs: wall
    };
    info.autoReset = true;
    const png = capture ? graphics.renderer.domElement.toDataURL('image/png') : null;
    return { metrics, png };
  }

  // ---------------------------------------------------------------------
  // 操作（UIと同じ状態変化を直接起こす）
  // ---------------------------------------------------------------------
  async function act(action) {
    const { state, controls } = await load();
    switch (action.type) {
      case 'start': {
        // 旧スタート画面のボタン。cruise.html はロード完了と同時に走り出すので、無ければ何もしない
        const btn = document.getElementById('start-btn');
        if (btn) btn.click();
        return state.isStarted;
      }
      case 'location':
        controls.applyLocation(action.value, false);
        return state.location;
      case 'mood':
        controls.applyMood(action.value);
        return state.mood;
      case 'camera':
        // controls.js の setCameraMode と同じ状態変化（DOMのクラスは描画に影響しない）
        state.cameraMode = action.value;
        state.orbitYaw = 0;
        state.orbitPitch = action.value === 'highway' ? -0.06 : 0.08;
        document.body.classList.toggle('cockpit-mode', action.value === 'cockpit');
        return state.cameraMode;
      case 'lap':
        state.lapDistance = action.value;
        return state.lapDistance;
      case 'advanceClock':
        // フレームを描かずに時計だけ進める（次のフレームの dt はアプリ側で 0.05s に丸められる）
        window.__verify.advance(action.value);
        return window.__verify.now;
      case 'filter':
        controls.applyFilter(action.value);
        return state.screenFilter;
      default:
        throw new Error(`unknown action: ${action.type}`);
    }
  }

  // 街の更新処理だけの所要時間（実時間）を測る：同じフレームを複数回描画せずに済むよう、
  // アプリのループは使わず scene.updateMatrixWorld のみ計測する。
  async function timeMatrixUpdate(iter) {
    const { graphics } = await load();
    const t0 = window.__realNow();
    for (let i = 0; i < iter; i++) graphics.scene.updateMatrixWorld();
    return (window.__realNow() - t0) / iter;
  }

  window.__probe = { load, snapshot, stepAndCapture, act, timeMatrixUpdate };
})(__PROBE_OPTIONS__);
