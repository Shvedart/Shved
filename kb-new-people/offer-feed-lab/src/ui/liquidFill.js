import { h } from '../core/dom.js';
import { mountWaterOptics } from './waterOptics.js';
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
  const wet = dry.cloneNode(true);
  const rim = wet.cloneNode(true);

  const canvas = h('canvas', { class: 'liquid-optics' });
  const water = h('div', { class: 'liquid-water', 'aria-hidden': 'true' }, wet, rim, canvas);
  const surface = svg('svg', { class: 'liquid-surface', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const defs = svg('defs');
  const filter = svg('filter', { id, 'color-interpolation-filters': 'sRGB' });
  const noise = svg('feTurbulence', {
    type: 'fractalNoise', baseFrequency: '0.016 0.029', numOctaves: 2, seed: 11, result: 'current',
  });
  const channels = [
    { name: 'red', rgb: [1, 0, 0], scale: 24, offset: -2.2 },
    { name: 'green', rgb: [0, 1, 0], scale: 17, offset: 0 },
    { name: 'blue', rgb: [0, 0, 1], scale: 10, offset: 2.2 },
  ];
  filter.append(noise);
  // Каждый канал проходит через одну волну с разной силой преломления.
  for (const { name, rgb, scale, offset } of channels) {
    const values = rgb.map((component, row) =>
      [0, 1, 2, 3, 4].map((column) => row === column ? component : 0).join(' '));
    filter.append(
      svg('feDisplacementMap', {
        in: 'SourceGraphic', in2: 'current', scale, xChannelSelector: 'R', yChannelSelector: 'G',
      }),
      svg('feOffset', { dx: offset, dy: offset * 0.36 }),
      svg('feColorMatrix', { type: 'matrix', values: `${values.join(' ')} 0 0 0 1 0`, result: name }),
    );
  }
  filter.append(
    svg('feBlend', { in: 'red', in2: 'green', mode: 'screen', result: 'redGreen' }),
    svg('feBlend', { in: 'redGreen', in2: 'blue', mode: 'screen' }),
  );
  const depthFilter = svg('filter', { id: `${id}-depth`, 'color-interpolation-filters': 'sRGB' });
  const depthNoise = noise.cloneNode();
  depthFilter.append(depthNoise, svg('feDisplacementMap', {
    in: 'SourceGraphic', in2: 'current', scale: 5, xChannelSelector: 'R', yChannelSelector: 'G',
  }));
  defs.append(filter, depthFilter);
  const waves = svg('path', { class: 'liquid-wave' });
  surface.append(defs, waves);
  tile.classList.add('has-liquid');
  const glass = h('div', { class: 'liquid-blob', 'aria-hidden': 'true' });
  const submerged = dry.cloneNode(true);
  submerged.classList.add('liquid-submerged');
  submerged.setAttribute('aria-hidden', 'true');
  submerged.style.filter = `url(#${id}-depth)`;
  tile.replaceChildren(dry, water, surface, submerged, glass, ...(text ? [text] : []));
  wet.style.filter = `url(#${id}-depth)`;
  rim.style.filter = `url(#${id})`;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let frame = 0;
  let elapsed = 0;
  let previous;
  let optics;
  let blob;
  let loading = false;
  let disposed = false;

  async function loadBlob() {
    loading = true;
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
        startAt: () => elapsed,
        canAdvance: () => visible && !viewport?.classList.contains('is-covered'),
        onReady() {
          tile.classList.add('has-water-blob');
          cancelAnimationFrame(frame);
        },
        onLevel(fill, seconds) {
          const line = Math.min(100, 100 - fill * 100 + 5);
          tile.style.setProperty('--submerged-line', `${line.toFixed(2)}%`);
          depthNoise.setAttribute('baseFrequency', `0.016 ${0.029 + 0.006 * Math.sin(seconds * 1.45)}`);
        },
      });
    } catch (error) {
      console.warn('Подложку FluidGlass не удалось загрузить', error);
    }
  }
  const updateFallback = (enabled) => tile.classList.toggle('has-water-optics', enabled);
  let width = tile.clientWidth;
  let height = tile.clientHeight;
  const resize = new ResizeObserver(() => {
    width = tile.clientWidth;
    height = tile.clientHeight;
    if (blob) offerTexture(tile, dry).then((texture) => {
      if (!disposed) blob.draw(texture);
    }).catch(console.warn);
    draw(motion.matches && visible ? duration : elapsed);
  });
  resize.observe(tile);

  function draw(time) {
    const progress = easeInOut(Math.min(1, time / duration));
    const t = motion.matches ? 0 : time / 1000;
    const points = Array.from({ length: 33 }, (_, i) => {
      const x = i * 100 / 32;
      const wave = motion.matches ? 0 : 2.5 * Math.sin(x * 0.063 - t * 1.25)
        + 1.1 * Math.sin(x * 0.127 + t * 1.85)
        - 1.65 * (Math.exp(-x / 8) + Math.exp(-(100 - x) / 8));
      return [x, 100 - progress * level * 100 + wave];
    });
    const meniscus = points.map(([x, y]) => `${x},${y}`).join(' L');
    const clip = points.map(([x, y]) => `${x}% ${y}%`).join(', ');
    // Цветная кайма держится у поверхности, где изгиб воды сильнее.
    const lower = points.map(([x, y]) => {
      const thickness = 11 + 5 * Math.sin(x * 0.032 + 0.6 - t * 0.68) ** 2;
      return `${x}% ${y + thickness / Math.max(height, 1) * 100}%`;
    });
    rim.style.clipPath = `polygon(${clip}, ${lower.slice().reverse().join(', ')})`;
    wet.style.clipPath = `polygon(${lower.join(', ')}, 100% 100%, 0 100%)`;
    water.style.clipPath = `polygon(${clip}, 100% 100%, 0 100%)`;
    dry.style.clipPath = `polygon(0 0, 100% 0, ${points.slice().reverse().map(([x, y]) => `${x}% ${y}%`).join(', ')})`;
    waves.setAttribute('d', `M${meniscus}`);
    optics?.draw(width, height, progress * level, t, !motion.matches);
    const frequency = `0.016 ${0.029 + 0.006 * Math.sin(t * 1.45)}`;
    noise.setAttribute('baseFrequency', frequency);
    depthNoise.setAttribute('baseFrequency', frequency);
  }

  function tick(now) {
    if (previous !== undefined && !viewport?.classList.contains('is-covered')) elapsed += now - previous;
    previous = now;
    draw(elapsed);
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    previous = undefined;
    if (!visible || document.hidden || tile.classList.contains('has-water-blob')) return;
    if (!loading) void loadBlob();
    if (optics === undefined) optics = mountWaterOptics(canvas, updateFallback);
    if (motion.matches) draw(duration);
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
  draw(0);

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
    optics?.destroy();
    tile.style.removeProperty('--submerged-line');
    tile.replaceChildren(...original);
    tile.classList.remove('has-liquid', 'has-water-optics', 'has-water-blob');
  };
}
