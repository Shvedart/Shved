import { h } from '../core/dom.js';
import { offerTexture } from './offerTexture.js';

const SVG = 'http://www.w3.org/2000/svg';
let nextId = 0;

// Плавный разгон и торможение с нулевой скоростью на концах.
const easeInOut = (t) => t * t * (3 - 2 * t);

function svg(tag, attributes = {}) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

export function mountLiquidFill(tile, { duration = 10000, level = 0.5, viewport = null, obstruction = null } = {}) {
  const id = `liquid-${++nextId}`;
  const card = tile.closest('.ocard') || tile;
  const original = [...tile.children];
  const text = tile.querySelector('.ocard-head');
  const dry = h('div', { class: 'liquid-content' }, original.filter((child) => child !== text));
  const surface = svg('svg', { class: 'liquid-surface', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const filter = svg('filter', { id, 'color-interpolation-filters': 'sRGB' });
  const depthNoise = svg('feTurbulence', {
    type: 'fractalNoise', baseFrequency: '0.016 0.029', numOctaves: 2, seed: 11, result: 'current',
  });
  filter.append(depthNoise, svg('feDisplacementMap', {
    in: 'SourceGraphic', in2: 'current', scale: 5, xChannelSelector: 'R', yChannelSelector: 'G',
  }));
  const defs = svg('defs');
  defs.append(filter);
  const waves = svg('path', { class: 'liquid-wave' });
  surface.append(defs, waves);
  tile.classList.add('has-liquid');
  const glass = h('div', { class: 'liquid-blob', 'aria-hidden': 'true' });
  const submerged = dry.cloneNode(true);
  submerged.classList.add('liquid-submerged');
  submerged.setAttribute('aria-hidden', 'true');
  submerged.style.filter = `url(#${id})`;
  tile.replaceChildren(dry, submerged, surface, glass, ...(text ? [text] : []));

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let frame = 0;
  let elapsed = 0;
  let previous;
  let blob;
  let mode = 'idle';
  let disposed = false;

  function setLevel(fill, seconds) {
    const line = Math.min(100, 100 - fill * 100 + 5);
    tile.style.setProperty('--submerged-line', `${line.toFixed(2)}%`);
    depthNoise.setAttribute('baseFrequency', `0.016 ${0.029 + 0.006 * Math.sin(seconds * 1.45)}`);
  }

  function useFallback() {
    if (disposed || mode === 'fallback') return;
    mode = 'fallback';
    tile.classList.remove('has-water-blob');
    blob?.destroy();
    blob = null;
    sync();
  }

  async function loadBlob() {
    mode = 'loading';
    // Пока WebGL запускается, оставляем исходную карточку. Переключение двух анимаций давало вспышку.
    try {
      const [{ mountGlass }, texture] = await Promise.all([
        import('../../assets/vendor/mount.js'),
        offerTexture(tile, dry),
      ]);
      if (disposed) return;
      blob = mountGlass(glass, texture, {
        level,
        duration,
        ease: easeInOut,
        canAdvance: () => visible && !viewport?.classList.contains('is-covered'),
        onReady() {
          mode = 'glass';
          tile.classList.add('has-water-blob');
        },
        onUnavailable: () => queueMicrotask(useFallback),
        onLevel: setLevel,
      });
    } catch (error) {
      console.warn('Подложку FluidGlass не удалось загрузить', error);
      useFallback();
    }
  }

  const resize = new ResizeObserver(() => {
    if (!blob || !tile.clientWidth || !tile.clientHeight) return;
    offerTexture(tile, dry).then((texture) => blob?.draw(texture)).catch(useFallback);
  });
  resize.observe(tile);

  function drawFallback(time) {
    const fill = easeInOut(Math.min(1, time / duration)) * level;
    const t = motion.matches ? 0 : time / 1000;
    setLevel(fill, t);
    const points = Array.from({ length: 25 }, (_, i) => {
      const x = i * 100 / 24;
      const wave = motion.matches ? 0 : 3.5 * Math.sin(x * 0.09 - t * 1.2);
      return `${x},${100 - fill * 100 + wave}`;
    });
    waves.setAttribute('d', `M${points.join(' L')}`);
    waves.style.opacity = Math.min(1, fill * 32);
  }

  function tick(now) {
    if (previous !== undefined && !viewport?.classList.contains('is-covered')) elapsed += now - previous;
    previous = now;
    drawFallback(elapsed);
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    previous = undefined;
    if (!visible || document.hidden) return;
    if (mode === 'idle') void loadBlob();
    if (mode !== 'fallback') return;
    if (motion.matches) drawFallback(duration);
    else frame = requestAnimationFrame(tick);
  }

  const scrollTarget = viewport || window;
  function checkVisibility() {
    const rect = card.getBoundingClientRect();
    const bounds = viewport?.getBoundingClientRect();
    const top = Math.max(0, bounds?.top ?? 0, obstruction?.getBoundingClientRect().bottom ?? 0);
    const bottom = Math.min(window.innerHeight, bounds?.bottom ?? window.innerHeight);
    const full = rect.height > 0 && rect.top >= top && rect.bottom <= bottom
      && rect.left >= Math.max(0, bounds?.left ?? 0)
      && rect.right <= Math.min(window.innerWidth, bounds?.right ?? window.innerWidth)
      && getComputedStyle(tile).visibility === 'visible';
    if (full === visible) return;
    visible = full;
    sync();
  }
  const observer = new IntersectionObserver(checkVisibility, { root: viewport, threshold: [0, 1] });
  observer.observe(card);
  const obstructionSize = obstruction && new ResizeObserver(checkVisibility);
  obstructionSize?.observe(obstruction);
  scrollTarget.addEventListener('scroll', checkVisibility, { passive: true });
  window.addEventListener('resize', checkVisibility);
  function onVisibility() {
    checkVisibility();
    sync();
  }
  document.addEventListener('visibilitychange', onVisibility);
  motion.addEventListener('change', sync);

  return () => {
    disposed = true;
    blob?.destroy();
    resize.disconnect();
    observer.disconnect();
    cancelAnimationFrame(frame);
    obstructionSize?.disconnect();
    scrollTarget.removeEventListener('scroll', checkVisibility);
    window.removeEventListener('resize', checkVisibility);
    document.removeEventListener('visibilitychange', onVisibility);
    motion.removeEventListener('change', sync);
    tile.style.removeProperty('--submerged-line');
    tile.replaceChildren(...original);
    tile.classList.remove('has-liquid', 'has-water-blob');
  };
}
