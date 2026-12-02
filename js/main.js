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
  // Moving the open panel, or hiding the Menu button, drops keyboard focus. Keep it in the header: on the CTA.
  // Where focus last was is recorded as it moves: the browser can drop focus from a control as it hides it,
  // before any resize event, so the focus state is not read at the breakpoint.
  var inMenu = false;
  document.addEventListener('focusin', function (e) {
    inMenu = nav.contains(e.target) || e.target === toggle;
  });
  var closeWide = function (e) {
    if (!e.matches) return;
    var keep = inMenu;  // read before the panel moves
    setOpen(false);
    if (keep) cta.focus({ preventScroll: true });
  };
  if (wide.addEventListener) wide.addEventListener('change', closeWide);
  else wide.addListener(closeWide);  // Safari < 14
  // preventScroll: moving focus into the panel must not jump the page.
  toggle.addEventListener('click', function () {
    var open = toggle.getAttribute('aria-expanded') !== 'true';
    setOpen(open);
    if (open) nav.querySelector('a').focus({ preventScroll: true });
  });
  nav.addEventListener('click', function (e) {
    var link = e.target.closest('a');
    if (!link) return;
    setOpen(false);
    // Moving the panel drops focus. Focus the section the link names; the browser's own jump still scrolls.
    var target = link.hash && document.getElementById(link.hash.slice(1));
    if (target) {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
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
      toggle.focus({ preventScroll: true });
    }
  });

  // Video links. Without JavaScript each one opens YouTube in a new tab, and its name says so (the markup).
  // Here each becomes an in-page control: it loses target and rel, and its name is "Play video: <title>".
  var videos = document.querySelectorAll('.yt-lite');
  videos.forEach(function (link) {
    link.removeAttribute('target');
    link.removeAttribute('rel');
    link.setAttribute('aria-label', 'Play video: ' + link.getAttribute('data-yt-title'));
    link.querySelector('.yt-lite__no-js').remove();
  });

  // Click-to-load. The frame's load event clears the "Loading video…" note.
  // A click from the keyboard has detail 0; only that one gets the focus ring (CSS .is-keyboard).
  // Ctrl, Cmd, Alt and Shift clicks return early, so the browser follows the link as usual.
  videos.forEach(function (link) {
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
      wrap.classList.toggle('is-keyboard', e.detail === 0);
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
    var done = document.querySelector('.contact__status');
    var again = done.querySelector('.contact__again');
    var sentBook = done.querySelector('.contact__status-book');
    var busy = false;
    var PHONE_EMPTY = 'Enter a phone number.';
    var PHONE_SHORT = 'Enter a phone number with its area code, like (732) 555-0100.';

    trap.name = 'company';  // unnamed in markup: a no-JS submit never sends it
    phone.removeAttribute('title');  // the no-JS tooltip; with JS our own messages say the same
    pickers.hidden = false;

    // Values are kept in sessionStorage for this tab. If storage is blocked, the form starts empty.
    var DRAFT = 'bbf-contact-draft';
    function saveDraft() {
      try { sessionStorage.setItem(DRAFT, JSON.stringify(fields.map(function (c) { return c.value; }))); } catch (err) { /* not kept */ }
    }
    function clearDraft() {
      try { sessionStorage.removeItem(DRAFT); } catch (err) { /* nothing stored */ }
    }
    try {
      var saved = JSON.parse(sessionStorage.getItem(DRAFT) || 'null');
      if (Array.isArray(saved)) fields.forEach(function (c, i) { c.value = typeof saved[i] === 'string' ? saved[i] : ''; });
    } catch (err) { /* unreadable: start empty */ }

    // At least ten digits. Spaces, punctuation, a country code and an extension are all allowed.
    function phoneOk(v) {
      return v.replace(/\D/g, '').length >= 10;
    }

    function valid(ctrl) {
      var v = ctrl.value.trim();
      if (ctrl === phone) return phoneOk(v);
      return ctrl.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : v !== '';
    }

    function mark(ctrl, bad) {
      var msg = document.getElementById(ctrl.id + '-error');
      if (ctrl === phone) msg.textContent = ctrl.value.trim() ? PHONE_SHORT : PHONE_EMPTY;
      ctrl.classList.toggle('is-invalid', bad);
      ctrl.setAttribute('aria-invalid', bad);
      // The phone hint stays described while the field is empty or valid. Once a wrong number is typed, its error
      // already repeats the hint, so the error alone is described.
      var ids = bad ? [msg.id] : [];
      if (ctrl === phone && !(bad && ctrl.value.trim())) ids.unshift('contact-phone-hint');
      ctrl.setAttribute('aria-describedby', ids.join(' ') || msg.id);
      msg.hidden = !bad;
    }

    // Values of the ticked boxes in one group, in page order.
    function ticked(name) {
      var values = [];
      form.querySelectorAll('input[name="' + name + '"]:checked').forEach(function (box) { values.push(box.value); });
      return values;
    }

    // What is sent, and what the panel shows afterwards. The message is the one Google receives: one line
    // per group with a ticked box ("Location: Woodbridge, Metuchen"), a blank line, then the typed text.
    function summary() {
      var lines = [['location', 'Location: '], ['interest', 'Interested in: ']].map(function (group) {
        var values = ticked(group[0]);
        return values.length ? group[1] + values.join(', ') : '';
      }).filter(Boolean);
      return {
        name: fields[0].value.trim(),
        phone: phone.value.trim(),
        email: fields[2].value.trim(),
        message: (lines.length ? lines.join('\n') + '\n\n' : '') + message.value,
        locations: ticked('location'),
        interests: ticked('interest')
      };
    }

    // aria-disabled, not disabled: a disabled button loses keyboard focus.
    function setBusy(on) {
      busy = on;
      button.setAttribute('aria-disabled', on);
      button.textContent = on ? 'Sending…' : label;
    }

    // The message and every box are cleared. Name, phone and e-mail stay.
    function clearMessage() {
      form.querySelectorAll('input[type="checkbox"]').forEach(function (box) { box.checked = false; });
      message.value = '';
    }

    // The form is hidden, not removed. The message and boxes are cleared too, so Back cannot resend the text.
    function showDone(s) {
      done.querySelectorAll('[data-sent]').forEach(function (dd) {
        dd.textContent = s[dd.getAttribute('data-sent')];
      });
      // The booking page is for Woodbridge trial sessions, so no sentence when Metuchen or only Team Training is ticked.
      sentBook.hidden = s.locations.join() === 'Metuchen' || s.interests.join() === 'Team Training';
      clearMessage();
      clearDraft();  // the sent text must not come back after a reload
      form.hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
      done.scrollIntoView({ block: 'start' });  // the panel is taller than most phones: start at its heading
    }

    // Send another message: name, phone and e-mail stay; the message and every box are cleared. The stored draft is
    // rewritten to match, so a reload keeps the three contact fields that are still on screen.
    again.addEventListener('click', function () {
      clearMessage();
      saveDraft();
      setBusy(false);
      done.hidden = true;
      form.hidden = false;
      message.focus();
    });

    form.addEventListener('input', function (e) {
      if (e.target.getAttribute('aria-invalid') === 'true') mark(e.target, !valid(e.target));
      saveDraft();
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      if (trap.value) return showDone(summary());  // honeypot: success shown, nothing sent

      alertBox.hidden = true;
      wait.textContent = '';
      var bad = fields.filter(function (ctrl) {
        var no = !valid(ctrl);
        mark(ctrl, no);
        return no;
      });
      if (bad.length) {
        // The status line under Send names every invalid field, for screen readers too.
        wait.textContent = 'Check ' + bad.length + (bad.length === 1 ? ' field: ' : ' fields: ') +
          bad.map(function (ctrl) { return ctrl.labels[0].textContent.replace('(required)', '').trim(); }).join(', ') + '.';
        return bad[0].focus();
      }

      var s = summary();
      var body = new URLSearchParams();
      fields.forEach(function (ctrl) {
        body.append(ctrl.name, ctrl === message ? s.message : ctrl.value.trim());
      });

      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 20000);  // silence for 20 s is a failure
      var slow = setTimeout(function () { wait.textContent = 'Still sending…'; }, 5000);
      var settle = function () { clearTimeout(timer); clearTimeout(slow); wait.textContent = ''; };
      wait.textContent = 'Sending your message…';  // announced at once; the 5 s note below replaces it
      setBusy(true);
      fetch(form.action, { method: 'POST', mode: 'no-cors', body: body, signal: controller.signal }).then(
        function () { settle(); showDone(s); },
        function () {
          settle(); setBusy(false); alertBox.hidden = false;
          button.scrollIntoView({ block: 'nearest' });  // short screens: the Send button, and the alert above it, on screen
        }
      );
    });

    // A prefill link ticks its box and focuses it, so the tick is announced. The form then scrolls to the top of the
    // screen; on a short screen that would leave the box off the bottom, so its group scrolls instead.
    document.querySelectorAll('[data-prefill-location], [data-prefill-interest]').forEach(function (link) {
      link.addEventListener('click', function () {
        if (form.hidden) again.click();  // after a send the form is hidden: show it, so the box below is seen
        var name = link.hasAttribute('data-prefill-location') ? 'location' : 'interest';
        var input = form.querySelector('input[name="' + name + '"][value="' + link.getAttribute('data-prefill-' + name) + '"]');
        if (!input) return;
        input.checked = true;
        setTimeout(function () {
          input.focus({ preventScroll: true });  // the one scroll is below
          // Measured from the form's top, so a smooth scroll still under way does not change the result.
          var landing = parseFloat(getComputedStyle(form).scrollMarginTop) + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
          var boxBottom = input.closest('.chip').getBoundingClientRect().bottom - form.getBoundingClientRect().top + landing;
          if (boxBottom > innerHeight) input.closest('fieldset').scrollIntoView({ block: 'start' });
          else form.scrollIntoView({ block: 'start' });
        }, 0);
      });
    });
  }

  var year = new Date().getFullYear();
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = year;
  });
})();
