// Shared between badge/index.html and shop/index.html — each page sets
// window.RENDER_LS_PREFIX (and optionally RENDER_GRID_DEFAULT_VISIBLE) in an
// inline <script> before loading this file. Defaults below match badge's
// original standalone behavior, so badge/index.html doesn't need to set them.
const LS_PREFIX = window.RENDER_LS_PREFIX || 'badge2_';

// ── Project settings template ──────────────────────────────────
let projectSettingsTemplate = null;
fetch('../badge/project_settings_template.json').then(r=>r.json()).then(t=>{projectSettingsTemplate=t;}).catch(()=>{});

// ── Three.js setup ─────────────────────────────────────────────
const canvas   = document.getElementById('canvas');
const pane     = document.getElementById('previewPane');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
} catch (e) {
  console.error('WebGL context creation failed:', e);
  pane.insertAdjacentHTML('beforeend', '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:20px;color:var(--muted,#999)">3D preview unavailable — your browser/GPU couldn\'t create a WebGL context. Try closing other tabs or restarting your browser.</div>');
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(parseInt(localStorage.getItem(LS_PREFIX+'bgColour') || '0x18181b'));
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
scene.add(new THREE.AmbientLight(0xffffff, 0.5));
const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(50, -50, 100); scene.add(dl);
const fl = new THREE.DirectionalLight(0xffffff, 0.3); fl.position.set(-50, 50, 50);  scene.add(fl);

const grid = new THREE.GridHelper(300, 30, 0x333337, 0x222225);
grid.visible = window.RENDER_GRID_DEFAULT_VISIBLE !== false;
const badgeGroup = new THREE.Group();
scene.add(badgeGroup);
badgeGroup.add(grid);

function resize() {
  if (!renderer) return;
  const w = pane.clientWidth, h = pane.clientHeight;
  if (!w || !h) return; // container not laid out yet — wait for the next ResizeObserver tick rather than set a NaN/Infinity aspect
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(pane);
resize();

// ── Camera controls ────────────────────────────────────────────
let defRotX = parseFloat(localStorage.getItem(LS_PREFIX+'defRotX') ?? '-0.4');
let defRotY = parseFloat(localStorage.getItem(LS_PREFIX+'defRotY') ?? '0.2');
let defZoom = parseFloat(localStorage.getItem(LS_PREFIX+'defZoom') ?? '1');
let rotX = defRotX, rotY = defRotY, zoom = defZoom;
let scrollZoomSpeed = 0.01;

let isDragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('mousedown', e => { isDragging = true; lastX = e.clientX; lastY = e.clientY; });
window.addEventListener('mouseup', () => isDragging = false);
window.addEventListener('mousemove', e => {
  if (!isDragging) return;
  rotY += (e.clientX - lastX) * 0.01;
  rotX += (e.clientY - lastY) * 0.01;
  rotX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, rotX));
  lastX = e.clientX; lastY = e.clientY;
  syncSlidersFromView();
});
canvas.addEventListener('wheel', e => {
  const f = 1 + scrollZoomSpeed;
  zoom *= e.deltaY > 0 ? f : 1 / f;
  zoom = Math.max(0.3, Math.min(4, zoom));
  syncSlidersFromView();
  e.preventDefault();
}, { passive: false });
let ltX = 0, ltY = 0;
canvas.addEventListener('touchstart', e => { ltX = e.touches[0].clientX; ltY = e.touches[0].clientY; });
canvas.addEventListener('touchmove', e => {
  rotY += (e.touches[0].clientX - ltX) * 0.01;
  rotX += (e.touches[0].clientY - ltY) * 0.01;
  ltX = e.touches[0].clientX; ltY = e.touches[0].clientY;
  e.preventDefault();
}, { passive: false });

function animate() {
  requestAnimationFrame(animate);
  if (!renderer) return;
  badgeGroup.rotation.x = rotX;
  badgeGroup.rotation.y = rotY;
  camera.position.set(0, -80 * zoom, 160 * zoom);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
}
animate();

// ── Camera helpers ─────────────────────────────────────────────
function resetView() { rotX = defRotX; rotY = defRotY; zoom = defZoom; syncSlidersFromView(); }
function toggleGrid() { grid.visible = !grid.visible; document.getElementById('toggleGridBtn').style.opacity = grid.visible ? '1' : '0.4'; }
function setBg(colour, el) { scene.background = new THREE.Color(colour); document.querySelectorAll('#viewportPanel [onclick^="setBg"]').forEach(e => e.style.border = '1px solid var(--border2)'); el.style.border = '2px solid var(--accent)'; localStorage.setItem(LS_PREFIX+'bgColour', colour); }
function toggleCamPanel(id) { const panels = ['camAnglePanel','camZoomPanel','viewportPanel']; panels.forEach(p => { if (p !== id) document.getElementById(p).style.display = 'none'; }); const el = document.getElementById(id); el.style.display = el.style.display === 'none' ? 'block' : 'none'; }
function applyCam() { rotX = parseFloat(document.getElementById('camRotX').value); rotY = parseFloat(document.getElementById('camRotY').value); zoom = parseFloat(document.getElementById('camZoom').value); }
function syncNum(sId, nId) { const v = parseFloat(document.getElementById(sId).value); const step = parseFloat(document.getElementById(sId).step || '0.01'); const dec = step.toString().includes('.') ? step.toString().split('.')[1].length : 2; document.getElementById(nId).value = v.toFixed(dec); }
function syncSlider(sId, nId) { const v = parseFloat(document.getElementById(nId).value); if (!isNaN(v)) document.getElementById(sId).value = v; }
function syncSlidersFromView() {
  const pairs = [['camRotX','camRotXN',rotX],['camRotY','camRotYN',rotY],['camZoom','camZoomN',zoom]];
  pairs.forEach(([sid,nid,val]) => { const s = document.getElementById(sid), n = document.getElementById(nid); if (s) s.value = val; if (n) n.value = val.toFixed(2); });
}
async function saveDefaultAngle() {
  defRotX = rotX; defRotY = rotY; defZoom = zoom;
  localStorage.setItem(LS_PREFIX+'defRotX', rotX); localStorage.setItem(LS_PREFIX+'defRotY', rotY); localStorage.setItem(LS_PREFIX+'defZoom', zoom);
  if (currentUser && currentModel) await sbUpsert('badge_user_preferences', { user_id: currentUser.id, model_id: currentModel.id, def_rot_x: rotX, def_rot_y: rotY, def_zoom: zoom, zoom_speed: scrollZoomSpeed, updated_at: new Date().toISOString() });
  const btn = event.currentTarget; const orig = btn.innerHTML; btn.innerHTML = '✓ Saved!'; setTimeout(() => btn.innerHTML = orig, 1500);
}
function saveZoomSpeed() {
  scrollZoomSpeed = parseFloat(document.getElementById('zoomSpd').value) || 0.01;
  syncNum('zoomSpd', 'zoomSpdN');
  if (currentUser && currentModel) sbUpsert('badge_user_preferences', { user_id: currentUser.id, model_id: currentModel.id, def_rot_x: defRotX, def_rot_y: defRotY, def_zoom: defZoom, zoom_speed: scrollZoomSpeed, updated_at: new Date().toISOString() });
}

document.addEventListener('click', e => {
  ['camAnglePanel','camZoomPanel','viewportPanel'].forEach(id => {
    const p = document.getElementById(id);
    if (p && p.style.display !== 'none' && !e.target.closest('#'+id) && !e.target.closest('.preview-controls')) p.style.display = 'none';
  });
  if (typeof openPickerId !== 'undefined' && openPickerId !== null && !e.target.closest('.colour-picker-wrap')) {
    const el = document.getElementById('cplist-' + openPickerId); if (el) el.style.display = 'none'; openPickerId = null;
  }
  if (typeof openCombo !== 'undefined' && openCombo && !e.target.closest('#cpwCombo')) {
    const el = document.getElementById('comboList'); if (el) el.style.display = 'none'; openCombo = false;
  }
});

// ── Constants ──────────────────────────────────────────────────
const FONT_SIZE_MM = 49;
const HOLE_W       = 46;
const HOLE_H       = 14;
const SCALE        = 1000;
const FONT_PATH    = '../badge/LEGO-Extended.ttf';

let font = null, timer = null;

// ── Spinner helpers ────────────────────────────────────────────
function stepInput(input, dir) {
  const step = parseFloat(input.step) || 1;
  const min  = input.min !== '' ? parseFloat(input.min) : -Infinity;
  const max  = input.max !== '' ? parseFloat(input.max) :  Infinity;
  const dec  = step.toString().includes('.') ? step.toString().split('.')[1].length : 0;
  const newVal = Math.min(max, Math.max(min, (parseFloat(input.value) || 0) + dir * step));
  input.value = newVal.toFixed(dec);
  input.dispatchEvent(new Event('change', { bubbles: true }));
}
function wrapSpinners(container) {
  if (!container) return;
  container.querySelectorAll('input[type="number"]').forEach(input => {
    if (input.closest('.spin-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'spin-wrap';
    input.parentNode.insertBefore(wrap, input);
    const minus = document.createElement('button');
    minus.className = 'spin-btn'; minus.type = 'button'; minus.textContent = '−';
    minus.onclick = () => stepInput(input, -1);
    const plus = document.createElement('button');
    plus.className = 'spin-btn'; plus.type = 'button'; plus.textContent = '+';
    plus.onclick = () => stepInput(input, 1);
    wrap.appendChild(minus); wrap.appendChild(input); wrap.appendChild(plus);
  });
}

// ── Backing coord override ─────────────────────────────────────
let backingOverride = null;
let backingSlots = [{ x: 0, y: 0 }]; // position of each backing cutout (magnet/pin/dog-tag/plaque)
let lastBadgeWH = { width: 60, height: 20 };
let slotDragTimer = null;

function updateBackingCoords() {
  const bc = getBackingConfig();
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  if (!bc || bc.type === 'keychain') {
    set('bcX', ''); set('bcY', ''); set('bcZ', '');
  } else if (bc.type === 'round') {
    set('bcX', bc.diameter.toFixed(2));
    set('bcY', bc.diameter.toFixed(2));
    set('bcZ', bc.depth.toFixed(2));
  } else {
    set('bcX', bc.w); set('bcY', bc.h); set('bcZ', bc.d);
  }
  wrapSpinners(document.getElementById('accordionBody'));
  renderBackingSlotsUI();
}

function resetBackingOverride() { backingOverride = null; backingSlots = [{ x: 0, y: 0 }]; scheduleRender(); }

// ── Backing slots: add/remove + drag-to-move pad ────────────────
function addBackingSlot() { backingSlots.push({ x: 0, y: 0 }); renderBackingSlotsUI(); scheduleRender(); }
function removeBackingSlot(i) { if (backingSlots.length <= 1) return; backingSlots.splice(i, 1); renderBackingSlotsUI(); scheduleRender(); }

function renderBackingSlotsUI() {
  const bc = getBackingConfig();
  const listEl = document.getElementById('backingSlotsList');
  const padEl  = document.getElementById('backingPad');
  const addBtn = document.getElementById('addBackingBtn');
  if (!listEl || !padEl) return;
  const show = !!bc && bc.type !== 'round' && bc.type !== 'keychain';
  listEl.style.display = show ? '' : 'none';
  padEl.style.display  = show ? '' : 'none';
  if (addBtn) addBtn.style.display = show ? '' : 'none';
  if (!show) return;

  listEl.innerHTML = backingSlots.map((s, i) => `
    <div class="adv-row">
      <label style="white-space:nowrap">Backing ${i + 1}</label>
      <span id="slotXY${i}" style="font-size:11px;color:var(--muted);flex:1;text-align:right">x: ${s.x.toFixed(1)}  y: ${s.y.toFixed(1)}</span>
      <input type="checkbox" title="Unlock to drag in the box below" id="slotUnlock${i}" style="width:16px;height:16px;cursor:pointer;accent-color:var(--accent);flex-shrink:0">
      ${i > 0 ? `<button class="btn sm" title="Remove" onclick="removeBackingSlot(${i})" style="flex-shrink:0;padding:0 8px"><i class="ti ti-trash"></i></button>` : ''}
    </div>`).join('');

  const padW = padEl.clientWidth || 200, padH = 90;
  const rangeX = Math.max((lastBadgeWH.width || 60) + 30, 90);
  const scale = padW / rangeX;
  const rw = lastBadgeWH.width * scale, rh = Math.min(lastBadgeWH.height * scale, padH - 4);

  padEl.innerHTML =
    `<div style="position:absolute;left:${padW / 2 - rw / 2}px;top:${padH / 2 - rh / 2}px;width:${rw}px;height:${rh}px;border:1px dashed var(--border2);pointer-events:none"></div>` +
    backingSlots.map((s, i) => `<div class="backing-dot" data-i="${i}" style="position:absolute;width:14px;height:14px;border-radius:50%;background:var(--accent);border:2px solid #fff;left:${padW / 2 + s.x * scale - 7}px;top:${padH / 2 - s.y * scale - 7}px;cursor:grab;touch-action:none"></div>`).join('');

  padEl.querySelectorAll('.backing-dot').forEach(dot => {
    const i = +dot.dataset.i;
    dot.addEventListener('pointerdown', e => {
      if (!document.getElementById('slotUnlock' + i)?.checked) return;
      dot.setPointerCapture(e.pointerId);
      dot.dataset.dragging = '1';
      dot.dataset.startClientX = e.clientX; dot.dataset.startClientY = e.clientY;
      dot.dataset.startX = backingSlots[i].x; dot.dataset.startY = backingSlots[i].y;
    });
    dot.addEventListener('pointermove', e => {
      if (dot.dataset.dragging !== '1') return;
      const dx = (e.clientX - dot.dataset.startClientX) / scale;
      const dy = (e.clientY - dot.dataset.startClientY) / scale;
      const s = backingSlots[i];
      s.x = +dot.dataset.startX + dx;
      s.y = +dot.dataset.startY - dy;
      dot.style.left = (padW / 2 + s.x * scale - 7) + 'px';
      dot.style.top  = (padH / 2 - s.y * scale - 7) + 'px';
      const label = document.getElementById('slotXY' + i);
      if (label) label.textContent = `x: ${s.x.toFixed(1)}  y: ${s.y.toFixed(1)}`;
      clearTimeout(slotDragTimer); slotDragTimer = setTimeout(buildBadge, 150);
    });
    dot.addEventListener('pointerup', () => { dot.dataset.dragging = '0'; });
  });
}

function onBackingCoordChange(field) {
  const val = document.getElementById('modelSelect')?.value || 'badge-magnet';
  const v   = parseFloat(document.getElementById(field === 'x' ? 'bcX' : field === 'y' ? 'bcY' : 'bcZ')?.value);
  if (isNaN(v)) return;
  if (val === 'badge-round-magnet') {
    if (field === 'x' || field === 'y') {
      const dEl = document.getElementById('rndMagDiam'); if (dEl) dEl.value = v;
    } else {
      const dEl = document.getElementById('rndMagDepth'); if (dEl) dEl.value = v;
    }
    saveRndMagSettings();
  } else if (val !== 'keychain') {
    backingOverride = backingOverride || {};
    if (field === 'x') backingOverride.w = v;
    else if (field === 'y') backingOverride.h = v;
    else backingOverride.d = v;
  }
  scheduleRender();
}

function scheduleRender() { clearTimeout(timer); updateBackingCoords(); timer = setTimeout(buildBadge, 300); }

// ── Build badge ────────────────────────────────────────────────
function buildBadge() {
  if (!font || !layerConfig.length) return;
  const text = (document.getElementById('nameInput').value || 'NAME').toUpperCase();
  const fsize = parseFloat(document.getElementById('fontSize')?.value) || FONT_SIZE_MM;
  const spacing = parseFloat(document.getElementById('letterSpacing')?.value) || 0;
  const wordSpacing = parseFloat(document.getElementById('wordSpacing')?.value) || 0;

  badgeGroup.children.filter(c => c !== grid).forEach(c => badgeGroup.remove(c));

  const polys = commandsToClipper(getTextCommands(font, text, fsize, spacing, wordSpacing));
  if (!polys.length) return;

  const unioned = clipperUnion(polys);
  const { offX, offY, width, height } = bboxCentre(unioned);
  lastBadgeWH = { width, height };
  const sizeLabel = document.getElementById('badgeSizeLabel');
  if (sizeLabel) sizeLabel.textContent = `${width.toFixed(1)} × ${height.toFixed(1)} mm`;

  const isKeychain = getBackingConfig()?.type === 'keychain';

  let zAfterRed = 0;
  let z = 0;
  for (let i = 0; i < layerConfig.length; i++) {
    const layer  = layerConfig[i];
    const colour = parseInt(layer.hex.replace('#', ''), 16);

    if (layer.isText) {
      addTextLayer(getTextCommands(font, text, fsize, spacing, wordSpacing), offX, offY, colour, layer.depth, z);
      z += layer.depth;
    } else if (layer.hasSlot) {
      const bc = getBackingConfig();
      const slotD = bc?.type === 'keychain' ? 0 : (bc?.d ?? bc?.depth ?? 2);
      if (slotD > 0) addLayer(unioned, layer.border, offX, offY, colour, slotD, z, true);
      addLayer(unioned, layer.border, offX, offY, colour, layer.depth, z + slotD, false);
      z += slotD + layer.depth;
    } else {
      addLayer(unioned, layer.border, offX, offY, colour, layer.depth, z, false);
      z += layer.depth;
    }
    if (isKeychain && i === 0) zAfterRed = z;
  }

  // Keychain frame: red outline (red shape minus yellow shape), 3mm thick, starts at top of red layer
  if (isKeychain && layerConfig.length >= 2) {
    const redLayer    = layerConfig[0];
    const yellowLayer = layerConfig[1];
    const redColour   = parseInt(redLayer.hex.replace('#', ''), 16);
    const redPoly     = redLayer.border    > 0 ? clipperOffset(unioned, redLayer.border)    : unioned;
    const yellowPoly  = yellowLayer.border > 0 ? clipperOffset(unioned, yellowLayer.border) : unioned;
    const redOuters    = redPoly.filter(p => ClipperLib.Clipper.Orientation(p));
    const yellowOuters = yellowPoly.filter(p => ClipperLib.Clipper.Orientation(p));
    const toVec2 = p => new THREE.Vector2(p.X / SCALE - offX, -(p.Y / SCALE - offY));
    const shapes = redOuters.map(outer => {
      const shape = new THREE.Shape(outer.map(toVec2));
      for (const inner of yellowOuters) shape.holes.push(new THREE.Path([...inner].reverse().map(toVec2)));
      return shape;
    });
    const frameGeo  = new THREE.ExtrudeGeometry(shapes, { depth: 3, bevelEnabled: false });
    const frameMesh = new THREE.Mesh(frameGeo, new THREE.MeshPhongMaterial({ color: redColour, shininess: 40 }));
    frameMesh.position.z = zAfterRed;
    badgeGroup.add(frameMesh);
  }

  // Keychain: ring whose right edge conforms to the badge left outline
  const _kbc = getBackingConfig();
  if (_kbc?.type === 'keychain' && layerConfig.length > 0) {
    const baseLayer = layerConfig[0];
    const colour = parseInt(baseLayer.hex.replace('#', ''), 16);
    const outerPoly = clipperOffset(unioned, baseLayer.border > 0 ? baseLayer.border : 0);
    const outerPolyPts = outerPoly.length ? outerPoly : unioned;
    const ringDepth = 4;
    const ringSide = document.getElementById('ringSide')?.value || 'left';
    const isRight  = ringSide === 'right';

    const keychainDist = parseFloat(document.getElementById('keychainDist')?.value || localStorage.getItem(LS_PREFIX+'keychainDist') || '1.5');
    const holeDiameter = parseFloat(document.getElementById('holeDiameter')?.value || localStorage.getItem(LS_PREFIX+'holeDiameter') || '10');
    const holeWidth    = parseFloat(document.getElementById('holeWidth')?.value    || localStorage.getItem(LS_PREFIX+'holeWidth')    || '3');
    const innerR = holeDiameter / 2;
    const outerR = innerR + 2.5; // fixed 2.5mm wall thickness

    // Find leftmost or rightmost badge boundary within the ring's height band
    let badgeEdge = isRight ? -Infinity : Infinity;
    for (const path of outerPolyPts) {
      for (const pt of path) {
        if (Math.abs(-(pt.Y / SCALE - offY)) < outerR) {
          const x = pt.X / SCALE - offX;
          badgeEdge = isRight ? Math.max(badgeEdge, x) : Math.min(badgeEdge, x);
        }
      }
    }
    if (!isFinite(badgeEdge)) { const { width: w } = bboxCentre(outerPolyPts); badgeEdge = isRight ? w / 2 : -w / 2; }

    // flat side of hole fixed at badgeEdge ∓ keychainDist; ring center shifts with holeWidth
    const ringCenterX = isRight ? badgeEdge + keychainDist + holeWidth : badgeEdge - keychainDist - holeWidth;
    // outer flat side = innerEdge ± outerR (extends into badge for clean slicer connection)
    const extendX     = isRight ? badgeEdge + keychainDist - outerR : badgeEdge - keychainDist + outerR;
    const toClip      = (wx, wy) => ({ X: Math.round((wx + offX) * SCALE), Y: Math.round((offY - wy) * SCALE) });

    // Outer D-shape: semicircle on the far side + flat sides extending into badge
    const N = 48;
    const outerDPath = [];
    for (let i = 0; i <= N; i++) {
      const a = isRight ? -Math.PI / 2 + (Math.PI * i / N) : Math.PI / 2 + (Math.PI * i / N);
      outerDPath.push(toClip(ringCenterX + outerR * Math.cos(a), outerR * Math.sin(a)));
    }
    if (isRight) {
      outerDPath.push(toClip(extendX,  outerR));
      outerDPath.push(toClip(extendX, -outerR));
    } else {
      outerDPath.push(toClip(extendX, -outerR));
      outerDPath.push(toClip(extendX,  outerR));
    }

    // Helper: sample badge boundary x at a given world-y
    const sampleBadgeX = (wy) => {
      const clipY = Math.round((offY - wy) * SCALE);
      let best = isRight ? -Infinity : Infinity;
      for (const path of outerPolyPts) {
        for (let j = 0; j < path.length; j++) {
          const p1 = path[j], p2 = path[(j + 1) % path.length];
          if ((p1.Y <= clipY && p2.Y > clipY) || (p2.Y <= clipY && p1.Y > clipY)) {
            const t = (clipY - p1.Y) / (p2.Y - p1.Y);
            const wx = (p1.X + t * (p2.X - p1.X)) / SCALE - offX;
            best = isRight ? Math.max(best, wx) : Math.min(best, wx);
          }
        }
      }
      return isFinite(best) ? best : (isRight ? badgeEdge : badgeEdge);
    };

    // Inner D-shape hole
    const innerDPath = [];
    const innerEdgeX = isRight ? badgeEdge + keychainDist : badgeEdge - keychainDist;
    const alignHole  = document.getElementById('alignKeychainHole')?.checked || localStorage.getItem(LS_PREFIX+'alignKeychainHole') === '1';
    const holeR = 1, Nf = 8;

    // Arc (same for both modes)
    for (let i = 0; i <= N; i++) {
      const a = isRight ? -Math.PI / 2 + (Math.PI * i / N) : Math.PI / 2 + (Math.PI * i / N);
      innerDPath.push(toClip(ringCenterX + innerR * Math.cos(a), innerR * Math.sin(a)));
    }

    if (alignHole) {
      // Follow badge contour offset by keychainDist — sample from badge edge at 32 y steps
      const NS = 32;
      // For left ring: arc ends at bottom (270°), edge travels bottom→top
      // For right ring: arc ends at top (90°), edge travels top→bottom
      for (let i = 0; i <= NS; i++) {
        const t  = i / NS;
        const wy = isRight ? innerR - 2 * innerR * t : -innerR + 2 * innerR * t;
        const bx = sampleBadgeX(wy);
        innerDPath.push(toClip(isRight ? bx + keychainDist : bx - keychainDist, wy));
      }
    } else if (isRight) {
      // top flat → stop before corner
      innerDPath.push(toClip(innerEdgeX + holeR, innerR));
      // top-left fillet
      for (let i = 0; i <= Nf; i++) {
        const a = Math.PI / 2 + (Math.PI / 2) * i / Nf;
        innerDPath.push(toClip(innerEdgeX + holeR + holeR * Math.cos(a), innerR - holeR + holeR * Math.sin(a)));
      }
      // left edge
      innerDPath.push(toClip(innerEdgeX, -innerR + holeR));
      // bottom-left fillet
      for (let i = 0; i <= Nf; i++) {
        const a = Math.PI + (Math.PI / 2) * i / Nf;
        innerDPath.push(toClip(innerEdgeX + holeR + holeR * Math.cos(a), -innerR + holeR + holeR * Math.sin(a)));
      }
    } else {
      // bottom flat → stop before corner
      innerDPath.push(toClip(innerEdgeX - holeR, -innerR));
      // bottom-right fillet
      for (let i = 0; i <= Nf; i++) {
        const a = -Math.PI / 2 + (Math.PI / 2) * i / Nf;
        innerDPath.push(toClip(innerEdgeX - holeR + holeR * Math.cos(a), -innerR + holeR + holeR * Math.sin(a)));
      }
      // right edge
      innerDPath.push(toClip(innerEdgeX, innerR - holeR));
      // top-right fillet
      for (let i = 0; i <= Nf; i++) {
        const a = (Math.PI / 2) * i / Nf;
        innerDPath.push(toClip(innerEdgeX - holeR + holeR * Math.cos(a), innerR - holeR + holeR * Math.sin(a)));
      }
    }

    const clipperDiff = new ClipperLib.Clipper();
    clipperDiff.AddPath(outerDPath, ClipperLib.PolyType.ptSubject, true);
    clipperDiff.AddPath(innerDPath, ClipperLib.PolyType.ptSubject, true);
    clipperDiff.AddPaths(outerPolyPts, ClipperLib.PolyType.ptClip, true);
    const diffResult = new ClipperLib.Paths();
    clipperDiff.Execute(ClipperLib.ClipType.ctDifference, diffResult, ClipperLib.PolyFillType.pftEvenOdd, ClipperLib.PolyFillType.pftNonZero);

    if (diffResult.length) {
      const toVec2 = p => new THREE.Vector2(p.X / SCALE - offX, -(p.Y / SCALE - offY));
      const ringOuters = diffResult.filter(p =>  ClipperLib.Clipper.Orientation(p));
      const ringHoles  = diffResult.filter(p => !ClipperLib.Clipper.Orientation(p));
      const shapes = ringOuters.map(outer => {
        const shape = new THREE.Shape(outer.map(toVec2));
        for (const h of ringHoles) shape.holes.push(new THREE.Path(h.map(toVec2)));
        return shape;
      });
      const ringGeo = new THREE.ExtrudeGeometry(shapes, { depth: ringDepth, bevelEnabled: false });
      ringGeo.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, z / 2 - ringDepth / 2));
      badgeGroup.add(new THREE.Mesh(ringGeo, new THREE.MeshPhongMaterial({ color: colour, shininess: 40 })));
    }
  }
}

// ── Backing ────────────────────────────────────────────────────
function getBackingConfig() {
  const val = document.getElementById('modelSelect')?.value || 'badge-magnet';
  let cfg = null;
  if (val === 'badge-pin')                                   cfg = { w: 32, h: 7,  d: 2, name: 'pin' };
  else if (['badge-magnet','dog-tag','plaque'].includes(val)) cfg = { w: 46, h: 14, d: 2, name: 'magnet' };
  else if (val === 'keychain')                               cfg = { type: 'keychain' };
  else if (val === 'badge-round-magnet') {
    const diam      = parseFloat(document.getElementById('rndMagDiam')?.value      || localStorage.getItem(LS_PREFIX+'rndDiam')      || '17.15');
    const depth     = parseFloat(document.getElementById('rndMagDepth')?.value     || localStorage.getItem(LS_PREFIX+'rndDepth')     || '2');
    const threshold = parseFloat(document.getElementById('rndMagThreshold')?.value || localStorage.getItem(LS_PREFIX+'rndThreshold') || '60');
    cfg = { type: 'round', diameter: diam, depth, threshold, name: 'round_magnet' };
  }
  if (cfg && cfg.type !== 'round' && cfg.type !== 'keychain') {
    if (backingOverride) cfg = { ...cfg, ...backingOverride };
    cfg.slots = backingSlots;
  }
  return cfg;
}
function makeCutoutGeo(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, -d / 2));
  return geo;
}

// ── Layer builders ─────────────────────────────────────────────
function addTextLayer(cmds, offX, offY, colour, depth, zPos) {
  const shapePath = new THREE.ShapePath();
  for (const c of cmds) {
    if      (c.type === 'M') { shapePath.moveTo(c.x - offX, offY - c.y); }
    else if (c.type === 'L') { shapePath.lineTo(c.x - offX, offY - c.y); }
    else if (c.type === 'C') { shapePath.bezierCurveTo(c.x1-offX, offY-c.y1, c.x2-offX, offY-c.y2, c.x-offX, offY-c.y); }
    else if (c.type === 'Q') { shapePath.quadraticCurveTo(c.x1-offX, offY-c.y1, c.x-offX, offY-c.y); }
    else if (c.type === 'Z') { shapePath.currentPath.closePath(); }
  }
  const shapes = shapePath.toShapes(false);
  const geo  = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false });
  const mat  = new THREE.MeshPhongMaterial({ color: colour, shininess: 40 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.z = zPos;
  badgeGroup.add(mesh);
}

function addStrokeLayer(polys, strokeMM, offX, offY, colour, zPos) {
  const unioned  = clipperUnion(polys);
  const expanded = clipperOffset(unioned, strokeMM);
  const expOuters = [], expHoles = [];
  for (const p of expanded) {
    (ClipperLib.Clipper.Orientation(p) ? expOuters : expHoles).push(p);
  }
  const letterOuters = unioned.filter(p => ClipperLib.Clipper.Orientation(p));
  const toVec2 = p => new THREE.Vector2(p.X / SCALE - offX, -(p.Y / SCALE - offY));
  const shapes = expOuters.map(outer => {
    const shape = new THREE.Shape(outer.map(toVec2));
    for (const h of expHoles)     shape.holes.push(new THREE.Path(h.map(toVec2)));
    for (const h of letterOuters) shape.holes.push(new THREE.Path([...h].reverse().map(toVec2)));
    return shape;
  });
  const geo  = new THREE.ShapeGeometry(shapes);
  const mat  = new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.z = zPos;
  badgeGroup.add(mesh);
}

function addLayer(filledBase, borderMM, offX, offY, colour, depth, zPos, includeSlot) {
  const working = borderMM > 0 ? clipperOffset(filledBase, borderMM) : filledBase;
  const outers = [];
  for (const path of working) {
    if (ClipperLib.Clipper.Orientation(path)) outers.push(path);
  }
  const backing = getBackingConfig();
  const hw = (backing?.w ?? HOLE_W) / 2, hh = (backing?.h ?? HOLE_H) / 2;
  const shapes = outers.map(outer => {
    const shape = new THREE.Shape(
      outer.map(p => new THREE.Vector2(p.X / SCALE - offX, -(p.Y / SCALE - offY)))
    );
    if (includeSlot && backing?.type !== 'keychain') {
      if (backing?.type === 'round') {
        const r = (backing.diameter || 17.15) / 2;
        const bw = _badgeBboxCentre(filledBase).width || 0;
        const n = Math.max(1, Math.ceil(bw / (backing.threshold || 60)));
        for (let k = 1; k <= n; k++) {
          const cx = bw * (2*k - 1 - n) / (2*n);
          const hole = new THREE.Path();
          hole.absarc(cx, 0, r, 0, Math.PI * 2, false);
          shape.holes.push(hole);
        }
      } else {
        for (const s of (backing.slots || [{ x: 0, y: 0 }])) {
          const slot = new THREE.Path();
          slot.moveTo(s.x - hw, s.y - hh); slot.lineTo(s.x + hw, s.y - hh);
          slot.lineTo(s.x + hw, s.y + hh); slot.lineTo(s.x - hw, s.y + hh);
          slot.closePath();
          shape.holes.push(slot);
        }
      }
    }
    return shape;
  });
  const geo  = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false });
  const mat  = new THREE.MeshPhongMaterial({ color: colour, shininess: 40 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.z = zPos;
  badgeGroup.add(mesh);
}

// ── Clipper helpers (thin wrappers — pure logic lives in 3mf.js) ─
const clipperOffset  = (paths, deltaMM) => _badgeClipperOffset(paths, deltaMM);
const clipperUnion   = (polys)          => _badgeClipperUnion(polys);
const bboxCentre     = (paths)          => _badgeBboxCentre(paths);
const commandsToClipper = (cmds)        => _badgeCommandsToClipper(cmds);
const getTextCommands   = (font, text, fsize, letterSpacingMM, wordSpacingMM) => _badgeGetTextCommands(font, text, fsize, letterSpacingMM, wordSpacingMM);

// ── 3MF Export ─────────────────────────────────────────────────
function buildBadgeExport() {
  if (!font || !layerConfig.length) return null;
  const name    = (document.getElementById('nameInput').value || 'NAME').toUpperCase();
  const fsize   = parseFloat(document.getElementById('fontSize')?.value) || FONT_SIZE_MM;
  const spacing = parseFloat(document.getElementById('letterSpacing')?.value) || 0;
  const wordSpacing = parseFloat(document.getElementById('wordSpacing')?.value) || 0;
  const backing = getBackingConfig();
  const keychain = backing?.type === 'keychain';
  setStatus('Generating 3MF…');
  return generate3MF({ name, layerConfig, backing: keychain ? null : backing, font, fsize, spacing, wordSpacing, projectSettingsTemplate, keychain });
}

function exportTMF() {
  setStatus('Generating 3MF…');
  const result = buildBadgeExport();
  if (!result) return;
  const b = new Blob([result.zip], {type:'application/vnd.ms-package.3dmanufacturing-3dmodel+xml'});
  const u = URL.createObjectURL(b); const a = document.createElement('a');
  a.href=u; a.download=result.filename; a.click(); URL.revokeObjectURL(u);
  setStatus(`Exported ${result.filename}`, 'ok');
}
