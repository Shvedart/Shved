// Запускаем клип, только когда вся карточка видна между шапкой и низом экрана.
export function mountOfferVideo(video, viewport, obstruction) {
  const card = video.closest('.ocard');
  const controller = new AbortController();
  let download;
  let url;
  let pending = false;
  let finished = false;

  function fullyVisible() {
    const rect = card.getBoundingClientRect();
    const page = viewport.getBoundingClientRect();
    const top = Math.max(0, page.top, obstruction?.getBoundingClientRect().bottom ?? 0);
    return viewport.classList.contains('is-front') && !document.hidden && rect.height > 0
      && rect.top >= top && rect.bottom <= Math.min(innerHeight, page.bottom)
      && rect.left >= Math.max(0, page.left) && rect.right <= Math.min(innerWidth, page.right);
  }

  async function check() {
    if (!fullyVisible()) {
      if (!video.paused) video.pause();
      return;
    }
    if (pending || finished || !video.paused || controller.signal.aborted) return;
    pending = true;
    try {
      // Blob работает в Safari на локальном сервере без поддержки Range.
      download ||= fetch(video.dataset.offerVideo, { signal: controller.signal }).then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.blob();
      });
      const media = await download;
      if (controller.signal.aborted || !fullyVisible()) return;
      if (!url) {
        url = URL.createObjectURL(media);
        video.src = url;
      }
      await video.play();
      if (!fullyVisible() && !video.ended) video.pause();
    } catch (error) {
      if (!controller.signal.aborted && error.name !== 'AbortError') onEnded();
    } finally {
      pending = false;
    }
  }

  function stopWatching() {
    observer.disconnect();
    barResize?.disconnect();
    viewport.removeEventListener('scroll', check);
    window.removeEventListener('resize', check);
    document.removeEventListener('visibilitychange', check);
  }

  function onEnded() {
    finished = true;
    stopWatching();
  }

  const observer = new IntersectionObserver(check, { root: viewport, threshold: [0, 1] });
  observer.observe(card);
  const barResize = obstruction && new ResizeObserver(check);
  barResize?.observe(obstruction);
  viewport.addEventListener('scroll', check, { passive: true });
  window.addEventListener('resize', check);
  document.addEventListener('visibilitychange', check);
  video.addEventListener('ended', onEnded, { once: true });

  return {
    check,
    pause: () => video.pause(),
    destroy() {
      controller.abort();
      stopWatching();
      video.removeEventListener('ended', onEnded);
      video.pause();
      video.removeAttribute('src');
      if (url) URL.revokeObjectURL(url);
    },
  };
}
