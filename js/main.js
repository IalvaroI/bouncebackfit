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

  // Every page carries the header, so the menu is always present.
  var wide = window.matchMedia('(min-width: 64rem)');
  // Moving the open panel, or hiding the Menu button, drops keyboard focus: keep it on the CTA. Focus is recorded
  // as it moves, since the browser can drop it as a control hides, before any resize event.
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
  // Focus leaving the panel or the Menu button closes it. Focus moving to the Menu button is left to its click.
  // A window blur also reports focusout, but the button keeps focus then, so the panel stays open.
  document.addEventListener('focusout', function (e) {
    var to = e.relatedTarget;
    if (toggle.getAttribute('aria-expanded') !== 'true' || (to && (nav.contains(to) || to === toggle))) return;
    setTimeout(function () {  // after focus has landed
      var at = document.activeElement;
      if (toggle.getAttribute('aria-expanded') === 'true' && at !== toggle && !nav.contains(at)) setOpen(false);
    }, 0);
  });
  // A tap on the page (outside the header) closes an open panel.
  document.addEventListener('click', function (e) {
    if (e.target.closest('.site-header')) return;
    inMenu = false;  // the tap put focus on the page, not in the menu
    if (toggle.getAttribute('aria-expanded') === 'true') setOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus({ preventScroll: true });
    }
  });

  // Video links. Without JavaScript each one opens YouTube in a new tab, and its name says so (the markup).
  // Here each becomes an in-page control: it loses target and rel, and its name is "Play video: <title>".
  // Click-to-load. The frame's load event clears the "Loading video…" note.
  // A click from the keyboard has detail 0; only that one gets the focus ring (CSS .is-keyboard).
  // Ctrl, Cmd, Alt and Shift clicks return early, so the browser follows the link as usual.
  document.querySelectorAll('.yt-lite').forEach(function (link) {
    link.removeAttribute('target');
    link.removeAttribute('rel');
    link.setAttribute('aria-label', 'Play video: ' + link.getAttribute('data-yt-title'));
    link.querySelector('.yt-lite__no-js').remove();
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
    // Interests that are not trial sessions: a message that ticks only these gets no booking sentence (P3-39).
    var NO_TRIAL = ['30+ Fit', 'Ramp-up Sessions', 'Team Training', 'Professional referrals or BBF certification'];

    trap.name = 'company';  // unnamed in markup: a no-JS submit never sends it
    phone.removeAttribute('title');  // the no-JS tooltip; with JS our own messages say the same
    pickers.hidden = false;
    // A link from another page (/contact/?interest=X) ticks the box whose value is X. Other values are ignored.
    var wanted = new URLSearchParams(location.search).getAll('interest');
    form.querySelectorAll('input[name="interest"]').forEach(function (box) {
      if (wanted.indexOf(box.value) > -1) box.checked = true;
    });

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

    function valid(ctrl) {
      var v = ctrl.value.trim();
      // At least ten digits. Spaces, punctuation, a country code and an extension are all allowed.
      if (ctrl === phone) return v.replace(/\D/g, '').length >= 10;
      return ctrl.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : v !== '';
    }

    function mark(ctrl, bad) {
      var msg = document.getElementById(ctrl.id + '-error');
      if (ctrl === phone) msg.textContent = ctrl.value.trim() ? PHONE_SHORT : PHONE_EMPTY;
      ctrl.classList.toggle('is-invalid', bad);
      ctrl.setAttribute('aria-invalid', bad);
      // The phone hint stays described, except once a wrong number is typed: the error then repeats it.
      // The message hint is always described; its error is added while the field is invalid.
      var ids = bad ? [msg.id] : [];
      if (ctrl === message) ids.unshift('contact-message-hint');
      if (ctrl === phone && !(bad && ctrl.value.trim())) ids.unshift('contact-phone-hint');
      ctrl.setAttribute('aria-describedby', ids.join(' ') || msg.id);
      msg.hidden = !bad;
    }

    // The line under Send names the fields still marked invalid, in page order. Empty when none is.
    function checkLine() {
      var list = fields.filter(function (c) { return c.getAttribute('aria-invalid') === 'true'; });
      wait.textContent = list.length ? 'Check ' + list.length + (list.length === 1 ? ' field: ' : ' fields: ') +
        list.map(function (c) { return c.labels[0].firstChild.textContent.trim(); }).join(', ') + '.' : '';
    }

    // Values of the ticked boxes in one group, in page order.
    function ticked(name) {
      var values = [];
      form.querySelectorAll('input[name="' + name + '"]:checked').forEach(function (box) { values.push(box.value); });
      return values;
    }

    // What is sent, and shown afterwards: one line per group with a ticked box, a blank line, then the text.
    function summary() {
      var locations = ticked('location');
      var interests = ticked('interest');
      var lines = [];
      if (locations.length) lines.push('Location: ' + locations.join(', '));
      if (interests.length) lines.push('Interested in: ' + interests.join(', '));
      return {
        name: fields[0].value.trim(),
        phone: phone.value.trim(),
        email: fields[2].value.trim(),
        message: (lines.length ? lines.join('\n') + '\n\n' : '') + message.value,
        locations: locations,
        interests: interests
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
      // The booking page is for Woodbridge trial sessions: no sentence only when every ticked interest is not a trial.
      sentBook.hidden = s.interests.length > 0 && s.interests.every(function (i) { return NO_TRIAL.indexOf(i) > -1; });
      clearMessage();
      clearDraft();  // the sent text must not come back after a reload
      setBusy(false);  // else the hidden button still reads "Sending…"
      form.hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
      done.scrollIntoView({ block: 'start' });  // the panel is taller than most phones: start at its heading
    }

    // Send another message: name, phone and e-mail stay; the message and boxes are cleared. The draft is rewritten.
    again.addEventListener('click', function () {
      clearMessage();
      saveDraft();
      done.hidden = true;
      form.hidden = false;
      message.focus();
    });

    form.addEventListener('input', function (e) {
      if (e.target.getAttribute('aria-invalid') === 'true') mark(e.target, !valid(e.target));
      if (!busy) checkLine();  // a field fixed here drops out of the line at once
      saveDraft();
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      if (trap.value) return showDone(summary());  // honeypot: success shown, nothing sent

      alertBox.hidden = true;
      var bad = fields.filter(function (ctrl) {
        var invalid = !valid(ctrl);
        mark(ctrl, invalid);
        return invalid;
      });
      if (bad.length) {
        checkLine();  // names every invalid field, for screen readers too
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

    // "Message us" (trial panel) puts focus on the form, with no box ticked. After a send the form returns first.
    document.querySelectorAll('[data-message-us]').forEach(function (link) {
      link.addEventListener('click', function () {
        if (form.hidden) again.click();  // shows the form and clears the last message, as Send another message does
        form.focus({ preventScroll: true });
        form.scrollIntoView({ block: 'start' });  // under the header, by the form's scroll margin
      });
    });

    // A prefill link ticks its interest box and focuses it. The form scrolls to the top; on a short screen the group does.
    document.querySelectorAll('[data-prefill-interest]').forEach(function (link) {
      link.addEventListener('click', function () {
        if (form.hidden) again.click();  // after a send the form is hidden: show it first
        var input = form.querySelector('input[name="interest"][value="' + link.getAttribute('data-prefill-interest') + '"]');
        input.checked = true;
        setTimeout(function () {
          input.focus({ preventScroll: true });  // the one scroll is below
          // Measured from the form's top: a smooth scroll still under way does not change it.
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
