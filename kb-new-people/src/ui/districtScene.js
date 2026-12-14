import { reducedMotion } from '../core/motion.js';
import { button } from '../core/dom.js';

const MODEL_URL = new URL('../../assets/img/district/winter/winter-day-lite.glb', import.meta.url);
let sceneAssets;

function loadSceneAssets() {
  sceneAssets ||= Promise.all([
    import('../../assets/img/district/winter/viewer.js'),
    fetch(MODEL_URL).then((response) => {
      if (!response.ok) throw new Error(`Модель квартала: HTTP ${response.status}`);
      return response.arrayBuffer();
    }),
  ]).catch((error) => {
    sceneAssets = undefined;
    throw error;
  });
  return sceneAssets;
}

export function preloadDistrictScene() {
  if (!reducedMotion()) loadSceneAssets().catch(() => {});
}

// Положения круглых логотипов в атласе модели «Зимний день».
const LOGO_ROWS = { magnit: 95, perekrestok: 315, pyaterochka: 535 };

function installPins(card, pins, catalog, nav, isDisposed) {
  const map = pins[0]?.material.map;
  const atlas = document.createElement('canvas');
  const source = map?.image;
  const context = atlas.getContext('2d');
  if (source && context) {
    atlas.width = source.width;
    atlas.height = source.height;
    context.drawImage(source, 0, 0);
    map.image = atlas;
    source.close?.();
    map.needsUpdate = true;
  }
  return pins.flatMap((pin) => {
    const id = pin.userData.storeId;
    const brand = catalog.getBrand(id);
    const offer = catalog.offersOfBrand(id).find((item) => item.type === 'cashback');
    if (!brand || !offer) return [];
    const hit = button({
      class: 'district-pin-hit',
      'aria-label': `${brand.name}. Кэшбэк ${offer.cashback}`,
      onClick: () => nav.push(`/offer/${offer.id}`),
    });
    card.append(hit);
    const url = offer.logo || brand.logo;
    if (source && context && url && LOGO_ROWS[id]) {
      const logo = new Image();
      logo.crossOrigin = 'anonymous';
      logo.onload = () => {
        if (isDisposed()) return;
        const x = 96, y = LOGO_ROWS[id], radius = 66;
        context.save();
        context.beginPath();
        context.arc(x, y, radius, 0, 2 * Math.PI);
        context.clip();
        context.fillStyle = '#fff';
        context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        const scale = 2 * radius / Math.min(logo.naturalWidth, logo.naturalHeight);
        const w = logo.naturalWidth * scale, h = logo.naturalHeight * scale;
        context.drawImage(logo, x - w / 2, y - h / 2, w, h);
        context.restore();
        map.needsUpdate = true;
      };
      logo.src = url;
    }
    return [{ pin, hit }];
  });
}

export function mountDistrictScene(card, viewport, catalog, nav) {
  const host = card.querySelector('.district-scene');
  if (reducedMotion()) return () => {};

  let viewer, frame = 0, disposed = false;
  let updateCamera;

  const queue = () => {
    if (!updateCamera || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      updateCamera();
    });
  };

  const resize = new ResizeObserver(queue);
  const visibility = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    visibility.disconnect();
    try {
      const [{ createQuarter }, bytes] = await loadSceneAssets();
      if (disposed) return;
      const scene = await createQuarter(host, {
        bytes,
        drag: false,
        pixelRatio: 3,
      });
      if (disposed) {
        scene.dispose();
        return;
      }
      viewer = scene;
      for (const pin of scene.pins) {
        pin.scale.multiplyScalar(1.2);
        if (pin.userData.storeId === 'magnit') pin.geometry.translate(1.2, 0, 0);
      }
      const pins = installPins(card, scene.pins, catalog, nav, () => disposed);
      const { camera } = scene;
      const target = camera.position.clone().set(0, 4.4, 0.55);
      const offset = camera.position.clone().sub(target);
      const radius = offset.length();
      const phi = Math.acos(offset.y / radius);
      const theta = Math.atan2(offset.x, offset.z) + 0.15;
      const point = offset.clone(), away = offset.clone();
      let height = 0;
      updateCamera = () => {
        const rect = card.getBoundingClientRect();
        const top = viewport.getBoundingClientRect().top + viewport.clientTop;
        const travel = Math.max(1, viewport.clientHeight - rect.height);
        const progress = reducedMotion() ? 0 : Math.max(0, Math.min(1, (top + viewport.clientHeight - rect.bottom) / travel));

        camera.position.copy(offset.setFromSphericalCoords(radius, phi + 0.24 * progress, theta)).add(target);
        camera.lookAt(target);
        camera.updateMatrixWorld();

        if (height !== host.clientHeight && host.clientHeight) {
          height = host.clientHeight;
          camera.setViewOffset(1, height, 0, -12, 1, height);
        }

        // Прозрачные кнопки следуют за проекцией пинов на экран.
        camera.getWorldDirection(away).negate();
        for (const { pin, hit } of pins) {
          pin.quaternion.copy(camera.quaternion);
          pin.position.copy(away).multiplyScalar(pin.userData.cameraOffset);
          pin.updateWorldMatrix(true, false);
          const vertices = pin.geometry.attributes.position;
          let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
          for (let i = 0; i < vertices.count; i++) {
            point.fromBufferAttribute(vertices, i).applyMatrix4(pin.matrixWorld).project(camera);
            const x = (1 + point.x) * host.clientWidth / 2;
            const y = (1 - point.y) * height / 2;
            left = Math.min(left, x); top = Math.min(top, y);
            right = Math.max(right, x); bottom = Math.max(bottom, y);
          }
          Object.assign(hit.style, { left: `${left}px`, top: `${top}px`,
            width: `${right - left}px`, height: `${bottom - top}px` });
        }
      };
      updateCamera();
      resize.observe(host);
      resize.observe(viewport);
    } catch {
      // При недоступном WebGL остаётся постер из того же архива.
    }
  }, { root: viewport, rootMargin: `0px 0px ${viewport.clientHeight || innerHeight}px 0px` });
  visibility.observe(card);
  viewport.addEventListener('scroll', queue, { passive: true });

  return () => {
    disposed = true;
    visibility.disconnect();
    resize.disconnect();
    viewport.removeEventListener('scroll', queue);
    cancelAnimationFrame(frame);
    viewer?.dispose();
    for (const hit of card.querySelectorAll('.district-pin-hit')) hit.remove();
  };
}
