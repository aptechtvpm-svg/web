// Decide the home entry point before the first page paint.
(() => {
  const key = 'aptech:home-return';
  const visitedKey = 'aptech:home-visited';
  const homeHash = !location.hash || location.hash === '#home';
  let returning = false;
  try {
    returning = sessionStorage.getItem(key) === '1' && sessionStorage.getItem(visitedKey) === '1';
    sessionStorage.removeItem(key);
    sessionStorage.setItem(visitedKey, '1');
  } catch {
    try {
      const previous = new URL(document.referrer);
      returning = previous.origin === location.origin && /\/(about|services|contact|booking)\.html$/.test(previous.pathname);
    } catch {}
  }
  returning = returning && homeHash;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  document.documentElement.toggleAttribute('data-home-return', returning);
  const phone = matchMedia('(max-width: 600px)');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function usesHeroVideo() {
    return !phone.matches && !motion.matches && CSS.supports('position', 'sticky');
  }

  // Reuse the same media request if the loader and a viewport change overlap.
  let videoPromise;
  function loadHeroVideo(video) {
    videoPromise ??= prepareVideo(video);
    return videoPromise;
  }

  async function prepareVideo(video) {
    const controller = new AbortController();
    const { signal } = controller;
    const deadline = setTimeout(() => controller.abort(), 15000);
    let objectURL;
    try {
      // A complete local MP4 gives scroll seeks direct access to every frame.
      const response = await fetch(video.dataset.desktopSrc, { signal });
      if (!response.ok) throw new Error(`Hero video returned ${response.status}`);
      objectURL = URL.createObjectURL(await response.blob());
      if (signal.aborted) throw signal.reason;

      await new Promise((resolve, reject) => {
        const listeners = new AbortController();
        const options = { signal: listeners.signal };
        const finish = error => {
          listeners.abort();
          if (error) reject(error);
          else resolve();
        };
        const ready = () => {
          if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) finish();
        };
        video.addEventListener('loadeddata', ready, options);
        video.addEventListener('canplay', ready, options);
        video.addEventListener('error', () => finish(video.error || new Error('Hero video unavailable')), options);
        signal.addEventListener('abort', () => finish(signal.reason), options);
        video.preload = 'auto';
        video.src = objectURL;
        ready();
      });
      return true;
    } catch {
      if (objectURL) URL.revokeObjectURL(objectURL);
      video.removeAttribute('src');
      video.setAttribute('data-unavailable', '');
      video.load();
      return false;
    } finally {
      clearTimeout(deadline);
    }
  }

  window.aptechHomeEntry = { returning, homeHash, phone, motion, usesHeroVideo, loadHeroVideo };
})();

// Independent escape hatch if the loader script fails or a browser API throws.
setTimeout(() => {
  const loader = document.querySelector('.solar-loader');
  if (!loader) return;
  const hero = document.querySelector('.solar-hero');
  if (hero && !hero.hasAttribute('data-frame-ready')) {
    hero.removeAttribute('data-intro');
  }
  if (typeof loader.close === 'function') loader.close();
  loader.remove();
}, 19000);
