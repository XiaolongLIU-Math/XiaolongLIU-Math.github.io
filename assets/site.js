/* All papers, links and formulae are in the HTML. Only the controls need JS. */
(() => {
  'use strict';
  const main = document.getElementById('main');
  const mast = document.querySelector('.mast');
  const nav = [...document.querySelectorAll('.primary a[data-section]')];
  const announcer = document.getElementById('status');
  const panels = [...document.querySelectorAll('[data-panel]')].map(button => ({
    button, detail: document.getElementById(button.getAttribute('aria-controls'))
  }));
  const abstracts = panels.filter(p => p.button.dataset.panel === 'abstract');
  const all = document.querySelector('[data-abstracts]');

  // Only keep the last reading position for a trip to the independent reader.
  const book = document.querySelector('.annals');
  const readingKey = 'math:reader-return';
  const appleWebKit = navigator.vendor === 'Apple Computer, Inc.';
  let visitingBook = document.referrer.startsWith(book.href);
  let recorded = false;
  let saved;
  try {
    saved = JSON.parse(sessionStorage.getItem(readingKey));
    sessionStorage.removeItem(readingKey);
  } catch { /* Storage is optional. */ }
  const navigationType = performance.getEntriesByType('navigation')[0]?.type;
  if (saved?.url === location.href && ['back_forward', 'reload'].includes(navigationType)) {
    visitingBook = true;
    for (const {detail} of panels) detail.open = saved.open.includes(detail.id);
    // Otherwise Safari repositions the fragment after restoring the scroll.
    const hash = appleWebKit && location.hash;
    if (hash) history.replaceState(history.state, '', location.href.split('#')[0]);
    window.addEventListener('pageshow', () => {
      window.scrollTo(0, saved.y);
      if (hash) setTimeout(() => history.replaceState(history.state, '', hash), 0);
    }, {once: true});
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a');
    if (link) visitingBook = link === book;
  });
  window.addEventListener('pagehide', () => {
    if (!visitingBook) return;
    const open = panels.filter(p => p.detail.open).map(p => p.detail.id);
    try {
      sessionStorage.setItem(readingKey, JSON.stringify({url: location.href, y: window.scrollY, open}));
      recorded = true;
    } catch { recorded = false; }
  });
  window.addEventListener('pageshow', event => {
    // Safari ignores dynamic icon changes and skips icon discovery on a
    // cached return. Only this route needs a fresh document, once.
    if (!event.persisted || !visitingBook || !recorded) return;
    if (appleWebKit && navigator.onLine) {
      visitingBook = false;
      location.reload();
    } else {
      try { sessionStorage.removeItem(readingKey); } catch { /* Storage is optional. */ }
    }
  });

  function sync() {
    for (const {button, detail} of panels) {
      button.setAttribute('aria-expanded', String(detail.open));
    }
    if (!all) return;
    const open = abstracts.every(p => p.detail.open);
    all.querySelector('span').textContent = open ? 'Collapse all abstracts' : 'Expand all abstracts';
    all.setAttribute('aria-expanded', String(open));
    updateNavigation();
  }

  for (const panel of panels) {
    panel.button.addEventListener('click', () => {
      panel.detail.open = !panel.detail.open;
      sync();
    });
    panel.detail.addEventListener('toggle', sync);
  }
  if (all) {
    all.hidden = abstracts.length < 2;
    all.setAttribute('aria-controls', abstracts.map(p => p.detail.id).join(' '));
    all.addEventListener('click', () => {
      const open = !abstracts.every(p => p.detail.open);
      for (const {detail} of abstracts) detail.open = open;
      sync();
    });
  }

  const pageSections = nav.map(link => ({
    link, section: document.getElementById(link.dataset.section)
  })).filter(p => p.section?.tagName === 'SECTION');

  function updateNavigation() {
    if (pageSections.length < 2) return;
    const top = mast.getBoundingClientRect().bottom + Math.min(74, innerHeight * .09);
    let active = pageSections[0];
    for (const item of pageSections) {
      if (item.section.getBoundingClientRect().top <= top) active = item;
    }
    if (scrollY > 0 && Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 1) {
      active = pageSections[pageSections.length - 1];
    }
    if (!active.link.hasAttribute('aria-current')) {
      for (const {link} of pageSections) link.removeAttribute('aria-current');
      active.link.setAttribute('aria-current', 'location');
    }
  }

  function followFragment() {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.tagName === 'DETAILS' && main.contains(target)) {
      target.open = true;
      target.closest('article').scrollIntoView();
    }
    updateNavigation();
  }
  let scheduled = false;
  function requestUpdate() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        updateNavigation();
      });
    }
  }
  if (pageSections.length > 1) {
    window.addEventListener('scroll', requestUpdate, {passive: true});
    window.addEventListener('resize', requestUpdate);
    window.addEventListener('hashchange', followFragment);
    window.addEventListener('pageshow', followFragment);
    if ('ResizeObserver' in window) new ResizeObserver(requestUpdate).observe(main);
  }

  for (const button of document.querySelectorAll('[data-copy]')) {
    const subject = document.getElementById(button.dataset.copy);
    const label = 'Email address';
    let reset;
    button.addEventListener('click', async () => {
      clearTimeout(reset);
      try {
        await navigator.clipboard.writeText(subject.textContent.trim());
        button.classList.add('copied');
        announcer.textContent = label + ' copied.';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(subject);
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        announcer.textContent = label + ' selected. Use Copy to copy it.';
        button.dataset.hint = 'Selected — use Copy';
      }
      reset = setTimeout(() => {
        announcer.textContent = '';
        button.classList.remove('copied');
        delete button.dataset.hint;
      }, 2200);
    });
  }

  document.documentElement.classList.add('enhanced');
  sync();
  followFragment();
})();
