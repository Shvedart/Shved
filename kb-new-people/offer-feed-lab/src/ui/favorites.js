import { button, icon, iconImg } from '../core/dom.js';
import { animate, EASE } from '../core/motion.js';

export function createFavoriteButtons() {
  const favorites = new Set();
  const byBrand = new Map();

  return (offer) => {
    const outline = icon('heart-outline', { size: 24, cls: 'heart-outline' });
    const filled = iconImg('heart-filled', { size: 24, cls: 'heart-filled' });
    const heart = button({
      class: 'heart ocard-heart',
      'aria-label': `${offer.name}: в избранное`,
      'aria-pressed': 'false',
    }, outline, filled);

    if (!byBrand.has(offer.brandId)) byBrand.set(offer.brandId, []);
    byBrand.get(offer.brandId).push(heart);

    heart.addEventListener('click', () => {
      const liked = !favorites.delete(offer.brandId);
      if (liked) favorites.add(offer.brandId);
      for (const matching of byBrand.get(offer.brandId)) {
        matching.setAttribute('aria-pressed', String(liked));
      }
      animate(liked ? filled : outline, [
        { transform: 'scale(.5) rotate(-18deg)' },
        { transform: 'scale(1.22) rotate(8deg)' },
        { transform: 'scale(1)' },
      ], { duration: 420, easing: EASE.spring });
    });

    return heart;
  };
}
