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
  // Focus leaving the panel closes it, so it never covers the control that has focus.
  // Focus going to the menu button is left to the button's own click, which toggles the panel.
  nav.addEventListener('focusout', function (e) {
    var to = e.relatedTarget;
    if (toggle.getAttribute('aria-expanded') !== 'true' || (to && (nav.contains(to) || to === toggle))) return;
    setTimeout(function () {  // after focus has landed
      if (toggle.getAttribute('aria-expanded') === 'true' && !nav.contains(document.activeElement)) setOpen(false);
    }, 0);
  });
  // A tap on the page (outside the header) closes an open panel.
  document.addEventListener('click', function (e) {
    if (toggle.getAttribute('aria-expanded') === 'true' && !e.target.closest('.site-header')) setOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });

  // Click-to-load video tiles. The frame's load event clears the "Loading video…" note.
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
      var note = document.createElement('p');
      note.className = 'yt-lite__note label';
      note.textContent = 'Loading video…';
      frame.addEventListener('load', function () { note.remove(); });
      var wrap = document.createElement('div');
      wrap.className = 'yt-lite__wrap';
      wrap.append(frame, note);
      link.replaceWith(wrap);
      frame.focus();
    });
  });

  var form = document.querySelector('form.form');
  if (form) {
    form.noValidate = true;  // our checks below run; the browser's own bubbles never show
    var fields = ['contact-name', 'contact-phone', 'contact-email', 'contact-message'].map(function (id) {
      return document.getElementById(id);
    });
    var phone = fields[1];
    var message = fields[3];
    var button = form.querySelector('.form__submit');
    var label = button.textContent;
    var alertBox = form.querySelector('.form__alert');
    var pickers = form.querySelector('.form__pickers');
    var trap = form.querySelector('.form__trap');
    var wait = form.querySelector('.form__wait');
    var busy = false;
    var PHONE_EMPTY = 'Enter a phone number.';
    var PHONE_FORMAT = 'Enter a 10-digit phone number, like (732) 555-0100.';

    trap.name = 'company';  // unnamed in markup: a no-JS submit never sends it
    pickers.hidden = false;

    // Ten digits. Punctuation is ignored, and a leading 1 (country code) is allowed.
    function phoneOk(v) {
      var digits = v.replace(/\D/g, '');
      if (digits.length === 11 && digits.charAt(0) === '1') digits = digits.slice(1);
      return digits.length === 10;
    }

    function valid(ctrl) {
      var v = ctrl.value.trim();
      if (ctrl === phone) return phoneOk(v);
      return ctrl.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : v !== '';
    }

    function mark(ctrl, bad) {
      var msg = document.getElementById(ctrl.id + '-error');
      if (ctrl === phone) msg.textContent = ctrl.value.trim() ? PHONE_FORMAT : PHONE_EMPTY;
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

      // One line per group with a checked box, values in page order: "Location: Woodbridge, Metuchen".
      var prefix = [['location', 'Location: '], ['interest', 'Interested in: ']].map(function (group) {
        var picked = [];
        form.querySelectorAll('input[name="' + group[0] + '"]:checked').forEach(function (input) { picked.push(input.value); });
        return picked.length ? group[1] + picked.join(', ') : '';
      }).filter(Boolean).join('\n');
      if (prefix) prefix += '\n\n';
      var body = new URLSearchParams();
      fields.forEach(function (ctrl) {
        body.append(ctrl.name, ctrl === message ? prefix + message.value : ctrl.value.trim());
      });

      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 20000);  // silence for 20 s is a failure
      var slow = setTimeout(function () { wait.textContent = 'Still sending…'; }, 5000);
      var settle = function () { clearTimeout(timer); clearTimeout(slow); wait.textContent = ''; };
      setBusy(true);
      fetch(form.action, { method: 'POST', mode: 'no-cors', body: body, signal: controller.signal }).then(
        function () { settle(); showDone(); },
        function () { settle(); setBusy(false); alertBox.hidden = false; }
      );
    });

    // A prefill link ticks its box and puts the cursor in Name, so the next key goes to the form.
    document.querySelectorAll('[data-prefill-location], [data-prefill-interest]').forEach(function (link) {
      link.addEventListener('click', function () {
        var name = link.hasAttribute('data-prefill-location') ? 'location' : 'interest';
        var input = form.querySelector('input[name="' + name + '"][value="' + link.getAttribute('data-prefill-' + name) + '"]');
        if (input) input.checked = true;
        setTimeout(function () { fields[0].focus(); }, 0);  // after the link's own jump to #contact, which would blur it
      });
    });
  }

  var year = new Date().getFullYear();
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = year;
  });
})();
