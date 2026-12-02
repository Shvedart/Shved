import { h, img } from '../core/dom.js';
import { fmt } from '../domain/catalog.js';

export function offerCard(offer, favorite) {
  const tile = h('div', { class: 'ocard-tile' },
    offer.image && img(offer.image, { cls: 'ocard-image', alt: '' }),
    h('div', { class: 'ocard-head' },
      h('div', { class: 'ocard-value' }, fmt.cardValue(offer)),
      h('div', { class: 'ocard-kind' }, fmt.kindLabel(offer)),
      h('div', { class: 'ocard-terms' },
        h('span', null, offer.condition),
        h('span', { class: offer.isHot ? 'is-hot' : '' }, fmt.cardTerm(offer)))),
    h('span', { class: 'ocard-logo' }, img(offer.logo, { alt: '', width: 56, height: 56, fallback: offer.name })));

  return h('article', { class: 'ocard ocard-s', dataset: { offer: offer.id } },
    h('div', { class: 'ocard-main' }, tile,
      h('div', { class: 'ocard-caption' },
        h('h2', { class: 'ocard-name' }, offer.name),
        h('p', { class: 'ocard-desc' }, offer.description))),
    favorite);
}
