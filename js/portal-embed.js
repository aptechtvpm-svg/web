(() => {
  const section = document.getElementById('portal-to-the-future');
  const frame = section?.querySelector('iframe');
  if (!frame) return;

  const desktop = matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const anchors = { '#portal-to-the-future': '', '#contact': 'contact', '#services': 'work-areas-title' };
  const origin = location.origin;
  let animated = false;
  let contentHeight = 0;
  let anchorPending = null;
  let raf = 0;
  let lastPosition = -1;
  let assemblyTop = Infinity;

  function queueAnchor() {
    anchorPending = Object.hasOwn(anchors, location.hash) ? location.hash : null;
    if (anchorPending) frame.loading = 'eager';
    schedule();
  }

  function resize() {
    if (!animated) return;
    frame.style.height = innerHeight + 'px';
    section.style.height = Math.max(innerHeight, contentHeight) + 'px';
    lastPosition = -1;
    schedule();
  }

  function sync() {
    raf = 0;
    const bounds = section.getBoundingClientRect();
    if (anchorPending && contentHeight) {
      const id = anchors[anchorPending];
      const target = id && frame.contentDocument?.getElementById(id);
      if (!id || target) {
        anchorPending = null;
        const offset = target ? target.getBoundingClientRect().top + frame.contentWindow.scrollY : 0;
        window.scrollTo({ top: scrollY + bounds.top + offset, behavior: 'instant' });
        return;
      }
    }
    if (!animated) return;
    const active = bounds.top <= 1 && bounds.bottom >= innerHeight - 1;
    document.body.toggleAttribute('data-portal-active', active);
    document.body.toggleAttribute('data-portal-assembly-nav', active && -bounds.top >= assemblyTop - innerHeight * .18);
    if (!contentHeight || bounds.top > innerHeight || bounds.bottom < 0) return;
    const top = Math.max(0, Math.min(contentHeight - innerHeight, -bounds.top));
    if (top === lastPosition) return;
    lastPosition = top;
    frame.contentWindow.postMessage({ type: 'portal:position', top }, origin);
  }

  function schedule() {
    if (!raf) raf = requestAnimationFrame(sync);
  }

  function configure() {
    animated = desktop.matches;
    contentHeight = 0;
    assemblyTop = Infinity;
    lastPosition = -1;
    frame.style.removeProperty('height');
    section.style.removeProperty('height');
    section.toggleAttribute('data-portal-static', !animated);
    document.body.removeAttribute('data-portal-active');
    document.body.removeAttribute('data-portal-assembly-nav');
    window.removeEventListener('scroll', schedule);
    if (animated) window.addEventListener('scroll', schedule, { passive: true });
    queueAnchor();
    const source = new URL(frame.dataset.src, document.baseURI);
    if (!animated) source.searchParams.set('mode', 'static');
    frame.src = source.href;
    resize();
  }

  window.addEventListener('message', event => {
    if (event.source !== frame.contentWindow || event.origin !== origin) return;
    const data = event.data;
    if (data?.type === 'portal:height' && Number.isFinite(data.height) && Boolean(data.static) === !animated) {
      const height = Math.ceil(data.height);
      if (height !== contentHeight) {
        contentHeight = height;
        if (animated) resize();
        else frame.style.height = height + 'px';
      }
      if (animated) {
        const assembly = frame.contentDocument?.getElementById('solar-installation');
        assemblyTop = assembly ? assembly.getBoundingClientRect().top + frame.contentWindow.scrollY : Infinity;
      }
      schedule();
    } else if (animated && data?.type === 'portal:scroll' && Number.isFinite(data.delta)) {
      anchorPending = null;
      window.scrollBy({ top: data.delta, behavior: 'instant' });
    } else if (data?.type === 'portal:seek' && Number.isFinite(data.top) && !anchorPending) {
      window.scrollTo({ top: scrollY + section.getBoundingClientRect().top + data.top, behavior: 'instant' });
    }
  });

  window.addEventListener('hashchange', queueAnchor);
  window.addEventListener('resize', resize);
  window.addEventListener('pageshow', schedule);
  desktop.addEventListener('change', configure);
  configure();
})();
