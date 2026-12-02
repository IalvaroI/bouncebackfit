(function () {
  'use strict';

  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  var cta = document.querySelector('.site-header__cta');

  // Open: panel follows the menu button. Closed: it sits before the header button.
  function setOpen(open) {
    toggle.setAttribute('aria-expanded', open);
    toggle.classList.toggle('is-open', open);
    nav.classList.toggle('is-open', open);
    if (open) toggle.after(nav);
    else cta.before(nav);
  }

  // Both pages carry the header, so the menu is always present.
  var wide = window.matchMedia('(min-width: 64rem)');
  var closeWide = function (e) { if (e.matches) setOpen(false); };
  if (wide.addEventListener) wide.addEventListener('change', closeWide);
  else wide.addListener(closeWide);  // Safari < 14
  toggle.addEventListener('click', function () {
    var open = toggle.getAttribute('aria-expanded') !== 'true';
    setOpen(open);
    if (open) nav.querySelector('a').focus();
  });
  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });

  // Click-to-load video tiles.
  document.querySelectorAll('.yt-lite').forEach(function (link) {
    link.addEventListener('click', function (e) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      var frame = document.createElement('iframe');
      frame.className = 'yt-lite__frame';
      frame.src = 'https://www.youtube-nocookie.com/embed/' + link.getAttribute('data-yt-id') + '?autoplay=1&rel=0&playsinline=1';
      frame.title = link.getAttribute('data-yt-title');
      frame.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture';
      frame.allowFullscreen = true;
      link.replaceWith(frame);
      frame.focus();
    });
  });

  var form = document.querySelector('form.form');
  if (form) {
    var fields = ['contact-name', 'contact-phone', 'contact-email', 'contact-message'].map(function (id) {
      return document.getElementById(id);
    });
    var message = fields[3];
    var button = form.querySelector('.form__submit');
    var label = button.textContent;
    var alertBox = form.querySelector('.form__alert');
    var pickers = form.querySelector('.form__pickers');
    var trap = form.querySelector('.form__trap');
    var busy = false;

    trap.name = 'company';  // unnamed in markup: a no-JS submit never sends it
    pickers.hidden = false;

    function valid(ctrl) {
      var v = ctrl.value.trim();
      return ctrl.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : v !== '';
    }

    function mark(ctrl, bad) {
      var msg = document.getElementById(ctrl.id + '-error');
      ctrl.classList.toggle('is-invalid', bad);
      ctrl.setAttribute('aria-invalid', bad);
      ctrl.setAttribute('aria-describedby', msg.id);
      msg.hidden = !bad;
    }

    // aria-disabled, not disabled: a disabled button loses keyboard focus.
    function setBusy(on) {
      busy = on;
      button.setAttribute('aria-disabled', on);
      button.textContent = on ? 'Sending…' : label;
    }

    function showDone() {
      form.remove();
      var done = document.querySelector('.contact__status');
      done.hidden = false;
      done.focus();
    }

    form.addEventListener('input', function (e) {
      if (e.target.getAttribute('aria-invalid') === 'true') mark(e.target, !valid(e.target));
    });

    // A checked chip clears on a second click or Space.
    pickers.addEventListener('click', function (e) {
      var chip = e.target.tagName !== 'INPUT' && e.target.closest('label.chip');
      var input = chip && chip.querySelector('input');
      if (input && input.checked) {
        e.preventDefault();
        input.checked = false;
      }
    });
    pickers.addEventListener('keydown', function (e) {
      if (e.key === ' ' && e.target.checked) {
        e.preventDefault();
        e.target.checked = false;
      }
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      if (trap.value) return showDone();  // honeypot: success shown, nothing sent

      alertBox.hidden = true;
      var first = null;
      fields.forEach(function (ctrl) {
        var bad = !valid(ctrl);
        mark(ctrl, bad);
        if (bad && !first) first = ctrl;
      });
      if (first) return first.focus();

      var prefix = ['location', 'interest'].map(function (name) {
        var input = form.querySelector('input[name="' + name + '"]:checked');
        return input ? (name === 'location' ? 'Location: ' : 'Interested in: ') + input.value : '';
      }).filter(Boolean).join('\n');
      if (prefix) prefix += '\n\n';
      var body = new URLSearchParams();
      fields.forEach(function (ctrl) {
        body.append(ctrl.name, ctrl === message ? prefix + message.value : ctrl.value.trim());
      });

      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 20000);  // silence for 20 s is a failure
      setBusy(true);
      fetch(form.action, { method: 'POST', mode: 'no-cors', body: body, signal: controller.signal }).then(
        function () { clearTimeout(timer); showDone(); },
        function () { clearTimeout(timer); setBusy(false); alertBox.hidden = false; }
      );
    });

    document.querySelectorAll('[data-prefill-location], [data-prefill-interest]').forEach(function (link) {
      link.addEventListener('click', function () {
        var name = link.hasAttribute('data-prefill-location') ? 'location' : 'interest';
        var input = form.querySelector('input[name="' + name + '"][value="' + link.getAttribute('data-prefill-' + name) + '"]');
        if (input) input.checked = true;
      });
    });
  }

  var year = new Date().getFullYear();
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = year;
  });
})();
