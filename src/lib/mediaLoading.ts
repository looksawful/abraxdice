type Media = HTMLImageElement | HTMLVideoElement;

/** Enhance existing media in place, including portals and imperative scene posters. */
export function observeMediaLoading(root: HTMLElement) {
  const records = new Map<Media, { source: string; ready: boolean; timer?: number; busy: string | null; abort: AbortController }>();
  const sourceOf = (media: Media) => [media.getAttribute('src'), media.getAttribute('srcset'), media.getAttribute('poster')].join('|');
  const settle = (media: Media, state: 'ready' | 'fallback') => {
    const record = records.get(media);
    if (!record) return;
    window.clearTimeout(record.timer);
    record.timer = undefined;
    record.ready ||= state === 'ready';
    media.dataset.mediaState = state;
    media.setAttribute('aria-busy', 'false');
    visibility?.unobserve(media);
  };
  const startDeadline = (media: Media) => {
    const record = records.get(media);
    if (!record || record.timer !== undefined || !['loading', 'refreshing'].includes(media.dataset.mediaState || '')) return;
    record.timer = window.setTimeout(() => {
      settle(media, 'fallback');
      // Reuse the media owner's existing unavailable/retry path on a genuine timeout.
      media.dispatchEvent(new Event('error'));
    }, 15000);
  };
  const visibility = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) startDeadline(entry.target as Media);
  }, { rootMargin: '200px' });
  const track = (media: Media) => {
    if (media.closest('.dice-loader') || !sourceOf(media).replaceAll('|', '')) return;
    let record = records.get(media);
    const source = sourceOf(media);
    if (record?.source === source) return;
    if (!record) {
      record = { source, ready: false, busy: media.getAttribute('aria-busy'), abort: new AbortController() };
      records.set(media, record);
      const options = { signal: record.abort.signal };
      const loaded = () => {
        if (media instanceof HTMLImageElement && (!media.complete || !media.naturalWidth)) return;
        settle(media, 'ready');
      };
      media.addEventListener(media instanceof HTMLImageElement ? 'load' : 'loadedmetadata', loaded, options);
      media.addEventListener('error', () => settle(media, 'fallback'), options);
      if (media instanceof HTMLVideoElement) {
        media.addEventListener('waiting', () => { media.setAttribute('aria-busy', 'true'); media.dataset.mediaState = 'refreshing'; startDeadline(media); }, options);
        media.addEventListener('playing', loaded, options);
        media.addEventListener('canplay', loaded, options);
        media.addEventListener('pause', () => { if (media.readyState >= 1) loaded(); }, options);
      }
    }
    window.clearTimeout(record.timer); record.timer = undefined; record.source = source;
    if (media instanceof HTMLImageElement && media.complete) {
      settle(media, media.naturalWidth ? 'ready' : 'fallback');
    } else if (media instanceof HTMLVideoElement && media.readyState >= 1) {
      settle(media, 'ready');
    } else {
      media.dataset.mediaState = record.ready ? 'refreshing' : 'loading';
      media.setAttribute('aria-busy', 'true');
      if (visibility) visibility.observe(media);
      else startDeadline(media);
    }
  };
  const scan = (node: Node) => {
    if (!(node instanceof Element)) return;
    if (node instanceof HTMLImageElement || node instanceof HTMLVideoElement) track(node);
    node.querySelectorAll<Media>('img,video').forEach(track);
  };
  const remove = (media: Media) => {
    const record = records.get(media);
    if (!record) return;
    window.clearTimeout(record.timer); record.abort.abort(); visibility?.unobserve(media);
    if (record.busy === null) media.removeAttribute('aria-busy');
    else media.setAttribute('aria-busy', record.busy);
    delete media.dataset.mediaState;
    records.delete(media);
  };
  const observer = new MutationObserver(mutations => {
    for (const mutation of mutations) {
      if (mutation.type === 'attributes') scan(mutation.target);
      else mutation.addedNodes.forEach(scan);
    }
    for (const media of records.keys()) if (!root.contains(media)) remove(media);
  });
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'srcset', 'poster'] });
  scan(root);
  return () => { observer.disconnect(); visibility?.disconnect(); for (const media of records.keys()) remove(media); };
}
