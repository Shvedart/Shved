import { buildCatalog } from './domain/catalog.js';
import { createFavoriteButtons } from './ui/favorites.js';
import { offerCard } from './ui/offerCard.js';
import { mountLiquidFill } from './ui/liquidFill.js';

const FUEL_OFFER = {
  id: 'offer-fuel-city',
  brandId: 'fuel-city',
  name: 'Заправки в Городе',
  description: 'Кэшбэк за оплату топлива',
  cashback: '10%',
  type: 'cashback',
  condition: 'На заправки в Городе',
  logo: 'assets/img/fuel.svg',
  image: 'assets/img/fuel-nozzle.webp',
};
const feed = document.querySelector('.feed');

async function loadJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

try {
  const [raw, overrides] = await Promise.all([
    loadJSON('cashback-web.json'),
    loadJSON('data/overrides.json'),
  ]);
  const catalog = buildCatalog(raw, overrides);
  const favoriteButton = createFavoriteButtons();
  const offers = catalog.categories.flatMap(({ id }) => catalog.offersInCategory(id));

  offers.splice(8, 0, FUEL_OFFER);
  feed.replaceChildren(...offers.map((offer) => offerCard(offer, favoriteButton(offer))));
  const fuelCard = feed.querySelector(`[data-offer="${FUEL_OFFER.id}"]`);
  fuelCard.id = FUEL_OFFER.id;
  mountLiquidFill(fuelCard.querySelector('.ocard-tile'), { level: 0.5, duration: 5000 });
  if (location.hash === `#${fuelCard.id}`) fuelCard.scrollIntoView({ block: 'center' });
} catch (error) {
  console.error(error);
  feed.textContent = 'Не удалось загрузить офферы. Обновите страницу.';
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(console.error);
}
