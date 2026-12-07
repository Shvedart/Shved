import { h, button, img } from '../core/dom.js';
import { toast } from './toast.js';

const ASSETS = 'assets/img/wide-ads/';

const ADS = {
  checkup: {
    title: 'Скидка 1 000 ₽',
    subtitle: ['На женский чекап', 'по промокоду TBANK1000'],
    medical: true,
    legal: 'Реклама. ООО «Инновационная медицина». ОГРН: 1197746310618. г. Москва. Срок акции до 31.12.26. Скидка действует на покупки от 5 000 ₽. Подробнее на tm.sberhealth.ru/promo1000_tbank. Erid: 2RanymXRUtC',
    layers: ['checkup'],
  },
  pets: {
    title: 'Скидка до 16%',
    subtitle: ['По промокоду', 'в приложении Четыре Лапы'],
    legal: 'Реклама. ООО «ЧЕТЫРЕ ЛАПЫ-ИМ». г. Жуковский, ОГРН: 1215000031905. Акция для новых клиентов. Подробнее в разделе «Кэшбэк и бонусы». Erid: 2RanymXTJjm',
    layers: ['pets'],
  },
  medsi: {
    title: 'Кэшбэк 6%',
    subtitle: ['За первую оплату', 'услуг в МЕДСИ'],
    medical: true,
    legal: 'Реклама. АО «Группа компаний «Медси». ОГРН 5067746338732, г. Москва. Подробнее в разделе «Кэшбэк и бонусы». Erid: 2RanykQXpua',
    layers: ['medsi-base', 'medsi'],
  },
  ski: {
    title: ['Скидка 10%', 'по промокоду ШАЛЕ'],
    subtitle: 'Бронируйте отель в приложении',
    layers: ['ski', 'chalet'],
  },
  hotel: {
    title: ['Кэшбэк за отель', 'в Москве'],
    subtitle: 'Бронируйте в Путешествиях',
    layers: ['hotel'],
  },
};

function lines(value) {
  return Array.isArray(value) ? value.flatMap((line, i) => i ? [h('br'), line] : [line]) : value;
}

export function wideAd(id) {
  const ad = ADS[id];
  const close = button({ class: 'wide-ad-close', 'aria-label': 'Скрыть рекламу' },
    img(ASSETS + id + '-close.svg', { alt: '', lazy: false }));
  const root = h('aside', { class: 'wide-ad wide-ad-' + id, 'aria-label': 'Реклама' },
    h('div', { class: 'wide-ad-art', 'aria-hidden': 'true' }, ad.layers.map((name) =>
      img(ASSETS + name + '.webp', { cls: 'wide-ad-image wide-ad-image-' + name, alt: '', lazy: false }))),
    button({ class: 'wide-ad-body', onClick: () => toast('Предложение откроется в приложении') },
      h('span', { class: 'wide-ad-title' }, lines(ad.title)),
      h('span', { class: 'wide-ad-subtitle' }, lines(ad.subtitle))),
    id === 'pets' && img(ASSETS + 'pets-logo.svg', { cls: 'wide-ad-pets-logo', alt: '', lazy: false }),
    ad.medical && h('p', { class: 'wide-ad-warning' }, 'Имеются противопоказания', h('br'), 'Проконсультируйтесь со специалистом'),
    ad.legal && h('p', { class: 'wide-ad-legal' }, ad.legal),
    id === 'ski' && h('span', { class: 'wide-ad-label' }, 'Реклама'),
    close);
  close.addEventListener('click', () => {
    root.dataset.dismissed = '';
    root.hidden = true;
  });
  return root;
}
