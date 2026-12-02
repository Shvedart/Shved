// FluidGlass преломляет текстуру. Собираем её из тех же картинок, что видны в карточке.
export async function offerTexture(tile, content) {
  const images = [...content.querySelectorAll('img')];
  await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
  const { x, y, width, height } = tile.getBoundingClientRect();
  const surface = document.createElement('canvas');
  surface.width = Math.round(width * 2);
  surface.height = Math.round(height * 2);
  const ctx = surface.getContext('2d', { alpha: false, colorSpace: 'srgb' });
  ctx.scale(2, 2);

  const palette = getComputedStyle(tile);
  const shade = (name) => palette.getPropertyValue(`--water-bg-${name}`).trim();
  const base = ctx.createLinearGradient(0, 0, width * 0.65, height);
  base.addColorStop(0, shade('light'));
  base.addColorStop(0.48, shade('base'));
  base.addColorStop(1, shade('deep'));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width * 0.09, 0, 0, width * 0.09, 0, height * 2.04);
  glow.addColorStop(0, shade('glow'));
  glow.addColorStop(0.18, shade('glow'));
  glow.addColorStop(1, `${shade('glow')}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  for (const image of images) {
    if (!image.naturalWidth) continue;
    const rect = image.getBoundingClientRect();
    const style = getComputedStyle(image);
    if (style.visibility === 'hidden') continue;
    const isLogo = image.parentElement.classList.contains('ocard-logo');
    const left = rect.x - x;
    const top = rect.y - y;
    const padding = Number.parseFloat(style.paddingLeft);
    const innerWidth = rect.width - padding * 2;
    const innerHeight = rect.height - padding * 2;
    ctx.save();
    ctx.beginPath();
    if (isLogo) ctx.ellipse(left + rect.width / 2, top + rect.height / 2, rect.width / 2, rect.height / 2, 0, 0, Math.PI * 2);
    else ctx.rect(left, top, rect.width, rect.height);
    ctx.clip();
    if (isLogo) {
      ctx.fillStyle = '#2383e0';
      ctx.fillRect(left, top, rect.width, rect.height);
    }
    const scale = Math.max(innerWidth / image.naturalWidth, innerHeight / image.naturalHeight);
    ctx.drawImage(image, left + padding, top + padding, image.naturalWidth * scale, image.naturalHeight * scale);
    ctx.restore();
  }

  return surface.toDataURL();
}
