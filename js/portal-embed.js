(() => {
  const section = document.querySelector('#portal-to-the-future');
  if (!section) return;
  if (document.documentElement.dataset.portalLayout === 'phone') {
    // Resolve direct links after the modal loader has released the page.
    const alignAnchor = () => {
      const target = document.getElementById(location.hash.slice(1));
      if (target && section.contains(target)) target.scrollIntoView({ block: 'start' });
    };
    const loader = document.querySelector('.solar-loader[open]');
    if (loader) loader.addEventListener('close', alignAnchor, { once: true });
    else alignAnchor();
    return;
  }
  const frame = section.querySelector('iframe');
  const viewport = section.querySelector('.portal-section__viewport');
  const sunCue = section.querySelector('.portal-section__sun-cue');
  const touchScreen = matchMedia('(hover: none), (pointer: coarse)');
  const mobile = matchMedia('(max-width: 767px), (max-width: 1024px) and (pointer: coarse)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.solar-header');
  const desktopNavExceptions = ['.section-hero', '.section--ai-designer'];
  const origin = location.origin;
  let animationFrame = 0;
  let contentHeight = 0;
  let viewportHeight = 0;
  let viewportWidth = 0;
  let scale = 1;
  let anchorPending = '';
  let lastPosition;
  let afterSun;

  function queueAnchor() {
    const hash = location.hash;
    anchorPending = ['#portal-to-the-future', '#contact', '#services'].includes(hash) ? hash : '';
    if (anchorPending) frame.loading = 'eager';
    schedule();
  }

  function resizeFrame() {
    const width = section.clientWidth;
    const height = viewport.clientHeight;
    if (!width || !height) return;
    // Keep the reference's desktop composition when the host page is narrower.
    const canvasWidth = Math.max(1024, width);
    scale = width / canvasWidth;
    viewportWidth = width;
    viewportHeight = height;
    frame.style.width = canvasWidth + 'px';
    frame.style.height = viewportHeight / scale + 'px';
    // Layout zoom keeps the same child viewport without a transformed iframe layer.
    const useLayoutZoom = mobile.matches && CSS.supports('zoom', '.5');
    frame.style.zoom = useLayoutZoom ? scale : '';
    frame.style.transform = useLayoutZoom ? 'none' : 'scale(' + scale + ')';
    section.style.height = Math.max(viewportHeight, contentHeight * scale) + 'px';
    schedule();
  }

  function onResize() {
    if (section.clientWidth !== viewportWidth || viewport.clientHeight !== viewportHeight) resizeFrame();
    else schedule();
  }

  function sync() {
    animationFrame = 0;
    if (anchorPending && section.hasAttribute('data-portal-ready')) {
      const start = scrollY + section.getBoundingClientRect().top;
      if (anchorPending === '#portal-to-the-future') {
        window.scrollTo({ top: start, behavior: 'instant' });
        anchorPending = '';
      } else {
        const contact = frame.contentDocument?.getElementById(anchorPending === '#services' ? 'work-areas' : 'contact')
          || (anchorPending === '#services' ? frame.contentDocument?.getElementById('work-areas-title')?.closest('section') : null);
        if (contact) {
          const offset = contact.getBoundingClientRect().top + frame.contentWindow.scrollY;
          window.scrollTo({ top: start + offset * scale, behavior: 'instant' });
          anchorPending = '';
        }
      }
    }
    const bounds = section.getBoundingClientRect();
    const active = bounds.top <= 1 && bounds.bottom >= viewportHeight - 1;
    const inView = bounds.top < viewportHeight && bounds.bottom > 0;
    const logicalHeight = viewportHeight / scale;
    const top = Math.max(0, Math.min(contentHeight - logicalHeight, -bounds.top / scale));
    const child = inView ? frame.contentDocument : null;
    const nextSection = touchScreen.matches && child?.getElementById('ai-media');
    afterSun = nextSection ? nextSection.getBoundingClientRect().top + frame.contentWindow.scrollY : null;
    // Let the homepage scroll natively over the sun on touchscreens. The iframe
    // still follows the scroll position and receives input again in the stories.
    const nativeSunScroll = touchScreen.matches && inView && top < (afterSun ?? logicalHeight);
    section.toggleAttribute('data-native-sun-scroll', nativeSunScroll);
    if (sunCue) sunCue.hidden = !nativeSunScroll || !active || afterSun === null || top >= logicalHeight * .7;

    const desktop = window.aptechHomeEntry?.layout !== 'tablet' && !touchScreen.matches;
    // Compare in the child's unscaled coordinates, including the approach
    // before the iframe sticks and when scrolling back to the prior section.
    const readingLine = (viewportHeight * .65 - bounds.top) / scale;
    const hideDesktopNav = desktop && child && desktopNavExceptions.some(selector => {
      const scene = child.querySelector(selector);
      if (!scene) return false;
      const { top, bottom } = scene.getBoundingClientRect();
      const childScroll = frame.contentWindow.scrollY;
      return readingLine >= top + childScroll && readingLine < bottom + childScroll;
    });
    header?.toggleAttribute('data-portal-nav-hidden', Boolean(hideDesktopNav));

    document.body.toggleAttribute('data-portal-active', !desktop && active);
    const assembly = !desktop && active ? child?.getElementById('solar-installation') : null;
    const assemblyTop = assembly && frame.contentWindow
      ? assembly.getBoundingClientRect().top + frame.contentWindow.scrollY
      : Infinity;
    document.body.toggleAttribute('data-portal-assembly-nav',
      active && -bounds.top / scale >= assemblyTop - logicalHeight * .18);
    if (!frame.contentWindow || bounds.top > viewportHeight || bounds.bottom < 0) return;
    if (top === lastPosition) return;
    lastPosition = top;
    frame.contentWindow.postMessage({ type: 'portal:position', top }, origin);
  }

  function schedule() {
    if (!animationFrame) animationFrame = requestAnimationFrame(sync);
  }

  window.addEventListener('message', event => {
    if (event.source !== frame.contentWindow || event.origin !== origin) return;
    const data = event.data;
    if (data?.type === 'portal:height' && Number.isFinite(data.height)) {
      if (data.height === contentHeight && section.hasAttribute('data-portal-ready')) return;
      contentHeight = data.height;
      section.style.height = Math.max(viewportHeight, contentHeight * scale) + 'px';
      section.setAttribute('data-portal-ready', '');
      schedule();
    }
    if (data?.type === 'portal:scroll' && Number.isFinite(data.delta)) {
      anchorPending = '';
      window.scrollBy({ top: data.delta * (data.logical ? scale : 1), behavior: 'instant' });
    }
    if (data?.type === 'portal:seek' && Number.isFinite(data.top)) {
      if (anchorPending) return;
      const sectionTop = scrollY + section.getBoundingClientRect().top;
      window.scrollTo({ top: sectionTop + data.top * scale, behavior: 'instant' });
    }
  });

  frame.addEventListener('load', () => {
    lastPosition = undefined;
    schedule();
  });
  sunCue?.addEventListener('click', () => {
    if (afterSun === null) return;
    const sectionTop = scrollY + section.getBoundingClientRect().top;
    window.scrollTo({ top: sectionTop + afterSun * scale, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  });
  touchScreen.addEventListener?.('change', schedule);
  mobile.addEventListener?.('change', resizeFrame);
  window.addEventListener('hashchange', queueAnchor);
  document.addEventListener('click', event => {
    if (event.target.closest('a[href="#contact"]') && location.hash === '#contact') queueAnchor();
  });
  for (const eventName of ['wheel', 'touchstart', 'keydown', 'pointerdown']) {
    window.addEventListener(eventName, () => { anchorPending = ''; }, { passive: true });
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('aptech:hero-layout', schedule);
  new ResizeObserver(onResize).observe(viewport);
  window.addEventListener('resize', onResize);
  window.addEventListener('pageshow', schedule);
  resizeFrame();
  queueAnchor();
  if (frame.dataset.src) frame.src = frame.dataset.src;
})();
