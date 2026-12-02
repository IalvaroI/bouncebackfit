(function () {
  'use strict';

  var doc = document;
  var toggle = doc.querySelector('.nav-toggle');
  var nav = doc.getElementById('site-nav');

  function isOpen() {
    return !!toggle && toggle.getAttribute('aria-expanded') === 'true';
  }

  function setOpen(open) {
    if (!toggle || !nav) return;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    nav.classList.toggle('is-open', open);
  }

  // Mobile menu: toggle, close on link choice, close on Escape (returns focus).
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      setOpen(!isOpen());
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setOpen(false);
    });

    doc.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && isOpen()) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  // Click-to-load YouTube tiles: no third-party request until the visitor asks.
  var lites = doc.querySelectorAll('.yt-lite');
  Array.prototype.forEach.call(lites, function (link) {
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
  var year = String(new Date().getFullYear());
  Array.prototype.forEach.call(doc.querySelectorAll('[data-year]'), function (el) {
    el.textContent = year;
  });
})();
