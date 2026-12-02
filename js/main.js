(function () {
  'use strict';

  var doc = document;
  var toggle = doc.querySelector('.nav-toggle');
  var nav = doc.getElementById('site-nav');
  var cta = doc.querySelector('.site-header__cta');

  // The open panel sits under the header row, so while it is open it follows the menu button in
  // the focus order (brand, Book Now, Menu, links). Otherwise it stays in its place before Book Now.
  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    if (open) toggle.after(nav);
    else if (cta) cta.before(nav);
  }

  // Mobile menu: toggle (opening moves focus to its first link), close on link choice,
  // close on Escape (returns focus to the button).
  if (toggle && nav) {
    window.matchMedia('(min-width: 64rem)').addEventListener('change', function (event) {
      if (event.matches) setOpen(false);
    });

    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') !== 'true';
      setOpen(open);
      if (open) {
        var first = nav.querySelector('a');
        if (first) first.focus();
      }
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setOpen(false);
    });

    doc.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  // Click-to-load YouTube tiles: no third-party request until the visitor asks.
  doc.querySelectorAll('.yt-lite').forEach(function (link) {
    link.addEventListener('click', function (event) {
      var id = link.getAttribute('data-yt-id');
      if (!id || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();

      var frame = doc.createElement('iframe');
      frame.className = 'yt-lite__frame';
      frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0&playsinline=1';
      frame.title = link.getAttribute('data-yt-title') || 'Video';
      frame.setAttribute('allow', 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture');
      frame.setAttribute('allowfullscreen', '');
      link.replaceWith(frame);
      frame.focus();
    });
  });

  // Current year in the copyright line.
  var year = new Date().getFullYear();
  doc.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = year;
  });
})();
