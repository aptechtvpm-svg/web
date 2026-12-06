(() => {
  const root = document.documentElement;
  if (!root.hasAttribute('data-portal-static')) {
    const scripts = document.getElementById('portal-desktop-scripts').content.querySelectorAll('script');
    // Webflow and GSAP have ordered dependencies. Only create their script
    // elements on the desktop path, so mobile Safari never fetches them.
    (async () => {
      for (const source of scripts) {
        const script = document.createElement('script');
        for (const { name, value } of source.attributes) script.setAttribute(name, value);
        if (source.src) {
          await new Promise(resolve => {
            script.addEventListener('load', resolve, { once: true });
            script.addEventListener('error', resolve, { once: true });
            document.body.append(script);
          });
        } else {
          script.textContent = source.textContent;
          document.body.append(script);
        }
      }
    })();
    return;
  }

  const contact = document.getElementById('contact');
  for (const message of contact.querySelectorAll('[data-chat-message]')) message.hidden = false;
  contact.querySelector('.solar-whatsapp-cta').classList.add('is-visible');
  contact.querySelector('.solar-chat-caption p').textContent = 'Sample conversation';
  contact.querySelector('[data-chat-book]').addEventListener('click', () => {
    window.open('../../booking.html', '_top');
  });

  const hostFrame = window.frameElement;
  if (!hostFrame) return;

  function updateScreen() {
    // The frame is as tall as its content. Read the host's stable small
    // viewport height instead of resolving vh against that full frame.
    const height = parent.getComputedStyle(hostFrame).minHeight;
    if (height.endsWith('px')) root.style.setProperty('--portal-screen', height);
  }

  let height = 0;
  function reportHeight() {
    const next = Math.ceil(document.body.getBoundingClientRect().height);
    if (next === height) return;
    height = next;
    parent.postMessage({ type: 'portal:height', static: true, height }, location.origin);
  }

  document.addEventListener('click', event => {
    const hash = event.target.closest('a[href^="#"]')?.hash;
    const target = hash && document.getElementById(hash.slice(1));
    if (!target) return;
    event.preventDefault();
    parent.postMessage({ type: 'portal:seek', top: target.getBoundingClientRect().top }, location.origin);
  });

  updateScreen();
  new ResizeObserver(reportHeight).observe(document.body);
  parent.addEventListener('resize', updateScreen);
  window.addEventListener('pagehide', () => parent.removeEventListener('resize', updateScreen), { once: true });
  reportHeight();
})();
