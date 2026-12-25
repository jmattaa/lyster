/**
 * Lyster interaction layer.
 * Everything here is optional polish: the page reads and books without it.
 */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Header over the full-bleed hero ---------------------------------------- */

const siteHeader = $('[data-site-header]');

if (siteHeader?.hasAttribute('data-over-hero')) {
  const syncHeader = () => {
    siteHeader.dataset.scrolled = String(window.scrollY > 24);
  };

  syncHeader();
  window.addEventListener('scroll', syncHeader, { passive: true });
}

/* Mobile navigation ------------------------------------------------------- */

const dialog = $('#mobilnav');
const openButton = $('[data-menu-open]');

if (dialog instanceof HTMLDialogElement && openButton) {
  const closeButton = $('[data-menu-close]', dialog);
  const setExpanded = (value) => openButton.setAttribute('aria-expanded', String(value));

  const openNav = () => {
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    setExpanded(true);
    closeButton?.focus({ preventScroll: true });
  };

  const closeNav = () => {
    if (dialog.open) dialog.close();
  };

  openButton.addEventListener('click', openNav);
  closeButton?.addEventListener('click', closeNav);

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeNav();
  });

  dialog.addEventListener('cancel', () => {
    document.body.style.overflow = '';
    setExpanded(false);
  });

  dialog.addEventListener('close', () => {
    document.body.style.overflow = '';
    setExpanded(false);
    openButton.focus({ preventScroll: true });
  });

  $$('a', dialog).forEach((link) => link.addEventListener('click', closeNav));
}

/* Reveals ---------------------------------------------------------------- */

const revealTargets = $$('[data-reveal], [data-reveal-mask]');

if (reduceMotion || !('IntersectionObserver' in window)) {
  revealTargets.forEach((element) => {
    element.dataset.revealed = 'true';
  });
} else {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.dataset.revealed = 'true';
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0, rootMargin: '0px 0px -6% 0px' }
  );

  revealTargets.forEach((element) => observer.observe(element));
}



/* Open / closed status --------------------------------------------------- */

const statusElements = $$('[data-open-status]');

if (statusElements.length) {
  const minutesInDay = 24 * 60;
  const schedule = {
    0: [[14 * 60, 22 * 60]], // söndag
    1: [[11 * 60, 14 * 60], [16 * 60, 23 * 60]], // måndag
    2: [[11 * 60, 14 * 60], [16 * 60, 23 * 60]], // tisdag
    3: [[11 * 60, 14 * 60], [16 * 60, 23 * 60]], // onsdag
    4: [[11 * 60, 14 * 60], [16 * 60, 23 * 60]], // torsdag
    5: [[11 * 60, 14 * 60], [16 * 60, minutesInDay]], // fredag
    6: [[14 * 60, minutesInDay]], // lördag
  };

  const dayNames = ['sön', 'mån', 'tis', 'ons', 'tors', 'fre', 'lör'];
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Stockholm',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const time = (minutes) => {
    const total = minutes % minutesInDay;
    const hours = String(Math.floor(total / 60)).padStart(2, '0');
    const rest = String(total % 60).padStart(2, '0');
    return `${hours}.${rest}`;
  };

  const updateStatus = () => {
    const parts = Object.fromEntries(
      formatter.formatToParts(new Date()).map((part) => [part.type, part.value])
    );

    const dayIndex = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[
      parts.weekday
    ];
    const now = Number(parts.hour) * 60 + Number(parts.minute);

    const sessions = [];
    for (let offset = -1; offset <= 7; offset += 1) {
      const day = (dayIndex + offset + 7) % 7;
      for (const [open, close] of schedule[day]) {
        sessions.push({
          start: offset * minutesInDay + open,
          end: offset * minutesInDay + close,
          open,
          close,
          day,
          offset,
        });
      }
    }

    const current = sessions.find((session) => now >= session.start && now < session.end);
    const next = sessions.find((session) => session.start > now);
    let label = '';
    let isOpen = false;

    if (current) {
      isOpen = true;
      label =
        current.open === 11 * 60 && current.close === 14 * 60
          ? 'Öppet · lunch till 14.00'
          : `Öppet nu · stänger ${time(current.close)}`;
    } else if (next) {
      const day = next.offset === 0 ? '' : `${dayNames[next.day]} `;
      label = `Stängt nu · öppnar ${day}${time(next.open)}`;
    }

    statusElements.forEach((element) => {
      element.dataset.open = String(isOpen);
      const text = $('[data-open-text]', element);
      if (text) text.textContent = label;
    });
  };

  updateStatus();
  window.setInterval(updateStatus, 60_000);
}

/* Menu category syncing -------------------------------------------------- */

const menuNav = $('[data-menu-nav]');

if (menuNav) {
  const links = $$('[data-menu-link]', menuNav);
  const entries = links
    .map((link) => {
      const id = link.getAttribute('href')?.replace('#', '');
      const section = id ? document.getElementById(id) : null;
      return section ? { link, section, id } : null;
    })
    .filter(Boolean);

  const track = $('[data-menu-track]', menuNav);
  let activeId = null;
  let ticking = false;

  const setActive = (id) => {
    if (!id || id === activeId) return;
    activeId = id;

    entries.forEach(({ link }) => {
      const isActive = link.getAttribute('href') === `#${id}`;
      if (isActive) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    const activeLink = links.find((link) => link.getAttribute('href') === `#${id}`);
    if (track && activeLink) {
      const trackRect = track.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();
      const padding = 24;

      if (linkRect.left < trackRect.left + padding) {
        track.scrollBy({ left: linkRect.left - trackRect.left - padding, behavior: reduceMotion ? 'auto' : 'smooth' });
      } else if (linkRect.right > trackRect.right - padding) {
        track.scrollBy({ left: linkRect.right - trackRect.right + padding, behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    }
  };

  const update = () => {
    const header = $('header');
    const headerHeight = header ? header.getBoundingClientRect().height : 0;
    const navHeight = menuNav.getBoundingClientRect().height;
    const offset = headerHeight + navHeight + 24;
    let current = entries[0];

    entries.forEach((entry) => {
      if (entry.section.getBoundingClientRect().top <= offset) current = entry;
    });

    if (current) setActive(current.id);
  };

  const requestUpdate = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      update();
      ticking = false;
    });
  };

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);
  update();
}
