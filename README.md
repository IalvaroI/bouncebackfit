# Bounce Back Fitness website

This is the one-page marketing site for Bounce Back Fitness, a corrective and functional training studio in Woodbridge and Metuchen, NJ. It is plain HTML, CSS and vanilla JavaScript, with no framework, build step or npm dependencies.

## File layout

- `index.html`: the page. Sections are in `<main>`.
- `404.html`: the not-found page. Hosts serve it for unknown paths only when they are configured to; the Python preview server below does not.
- `css/styles.css`: the only stylesheet. Design tokens are at the top, in `:root`.
- `js/main.js`: mobile menu, click-to-load video tiles, the contact form, current year.
- `assets/fonts/`: Archivo variable font (`archivo-var.woff2`) and its license.
- `assets/img/`: logo, hero photo (`hero-1920`), video posters, and `og-image.jpg` for link previews.
- `assets/icons/`: app icons used by the web manifest.
- `favicon.ico`, `apple-touch-icon.png`, `site.webmanifest`, `robots.txt`, `sitemap.xml`: site metadata.
- `.build/`: design spec, reference captures and tools. Not part of the site. Do not publish it.

## Local preview

From the repository root, run:

    python3 -m http.server 8000

Then open http://localhost:8000 in a browser.

## Sections

In page order: Hero (`#top`), Plan (`#plan`), Programs (`#programs`), Testimonials (`#testimonials`), About (`#about`), Contact (`#contact`), then the footer. The header links point to Programs, Testimonials, About and Contact, in that order. The footer's Quick Links are the same four, then "Back to top" (`#top`). `404.html` has no "Back to top".

"Book a Free Trial" is an in-page link to How to start (`#start`) in the header, the hero and the footer. On `404.html` the same links point to `/#start`. The booking page (Square) is linked from exactly three places: the Woodbridge button in How to start, the Woodbridge block in Contact, and the sentence in the "Message sent" panel.

On a phone the menu panel opens over the page without moving it. Choosing a link in the menu moves focus to the section it names, so keyboard and screen-reader users stay in place. If the window grows past 64rem while the menu is open, or the Menu button has focus at that moment, focus moves to the header's "Book a Free Trial" button, because the Menu button is hidden from then on. "Free Trial" in the header, the hero and the footer link to How to start (`#start`), which takes focus when used from the keyboard. The header is sticky only when it is one row tall and the screen has room for it: from 64rem, or below 64rem with JavaScript (the nav is behind the Menu button), and only when the viewport is taller than 30rem. Otherwise it scrolls away, as it does without JavaScript below 64rem and on a short screen such as a phone held sideways. The rules are in the Header section of `css/styles.css`; `--header-offset` holds the room the sticky header takes and drives both `html` `scroll-padding-top` and the header links' scroll margin, so jumps land under the header when it is sticky and at the top of the screen when it is not. Sections add no offset. How to start and the "Message sent" panel start 1rem lower, so the focus ring around How to start clears the header.

The Programs section ends with "How to start", a dark panel headed "Book a Free Trial". Its sub-line says the trial is complimentary, 45 minutes, for Personal Training and Tribe Training Membership, and that online booking is for Woodbridge. It has two rows: Woodbridge ("Book online") opens the booking page in a new tab, and Metuchen ("Message us") opens the contact section and checks the Metuchen box in its form. Each button is full width below 48rem. Team Training is not in the panel: its program entry in the list ends with a text link, "Ask about Team Training", which opens the contact section and checks the Team Training box. Both links use the `data-prefill-*` attributes, handled in `js/main.js`.

## Where to edit

- Copy and sections: `index.html`. Each section is a `<section>` with an `id` that matches its nav link.
- Programs: the `#programs` section in `index.html`.
- Videos: each `.yt-lite` link in `index.html` holds the YouTube ID in `href` and `data-yt-id`. The poster images are in `assets/img/`. Without JavaScript a video link opens YouTube in a new tab, and its name says so: that name is the `span.yt-lite__no-js` inside the link. When the script starts it removes that span and the link's `target` and `rel`, and names the link "Play video: <title>". Clicking the tile swaps it for the player, with a "Loading video…" note until the frame loads. The focus ring around a playing video appears only when the video was started from the keyboard.
- Contact form: the `form` in the `#contact` section of `index.html` holds the Google Form address in its `action` attribute. Each field is named with its Google Form entry id: `entry.905721507` (Name), `entry.1692199221` (Phone number), `entry.1822418800` (Email), `entry.551424707` (Message). If the Google Form is rebuilt, change the `action` and those four names. The "Use the Google Forms page" link under the form is the same form address with only `?hl=en`. The note above it reads "Your message goes to Bounce Back Fitness through Google Forms."
- Form styles: the `.form`, `.field`, `.chip`, `.contact__status` and `.contact__sent` rules in `css/styles.css`. The messages and labels are in `index.html`. The four required labels end with a "(required)" span marked `aria-hidden="true"`: sighted visitors see the marker before they press Send, and assistive technology hears only the name, plus the `required` state from the attribute on the control. Keep that span when editing a label. The Location and Interested in pickers are checkboxes (`name="location"` and `name="interest"`), so a visitor can check more than one. Each chip draws its own box and check mark in CSS (`.chip span::before` and `::after`).
- Booking URL: the Square link appears five times in `index.html`: How to start (Woodbridge), the Contact Woodbridge block, the sentence in the "Message sent" panel, and the two JSON-LD fields in the Woodbridge `makesOffer` and `potentialAction`. `404.html` does not link to it; its "Book a Free Trial" links go to `/#start`. Change all five.
- Brand name: the header name, the hero h1, the footer title (`index.html`, and the same two on `404.html`) carry `translate="no"`, so browser translation leaves the name alone. Keep it when editing them.
- Focus: containers that receive focus from the script (`main`, the sections, How to start, the "Message sent" panel) are not controls, so they draw no focus ring (`[tabindex="-1"]:focus` in `css/styles.css`). The keyboard ring around a playing video is separate and stays.
- Colours, type and spacing: the tokens at the top of `css/styles.css`.

### How the form submits

- With JavaScript, `js/main.js` checks the four fields, then POSTs them as form-encoded data with `fetch` in `no-cors` mode, and replaces the form with a "Message sent" status. The browser cannot read Google's reply, so a message counts as sent when the request leaves without a network error. If it fails, or does not answer within 20 seconds, the values stay in the form and a `role="alert"` says the message may have arrived and gives the mailto fallback. While the message is sending, the button reads "Sending…" at the same width, looks busy (`.form__submit[aria-disabled="true"]`), and repeat presses are ignored; it uses `aria-disabled` rather than `disabled` so keyboard focus stays on it. A line under the button reads "Sending your message…" at once, which a screen reader announces, and "Still sending…" replaces it after 5 seconds. Both are cleared when the request settles. After a send the form is hidden, not removed, and the status panel shows "What you sent" (name, phone, e-mail and the message exactly as sent, with its line breaks), the booking sentence, and a "Send another message" button. That button shows the form again with name, phone and e-mail kept and the message and every checkbox cleared. The message and checkboxes are cleared as soon as the panel shows, so Back to the page brings back no text that could be sent again; a "Message us" or "Ask about" link after a send shows the form again with its box ticked. The booking sentence is left out when only Metuchen, or only Team Training, was ticked, because the booking page is for Woodbridge trial sessions.
- The phone number must have at least ten digits. Everything that is not a digit is ignored, so `+1 (732) 555-0100`, `732-555-0100 ext. 12` and `+44 20 7946 0958` are all accepted, and the value is sent as typed. An empty field says "Enter a phone number."; a field with fewer than ten digits says "Enter a phone number with its area code, like (732) 555-0100." Under the label a hint reads "Include the area code, like (732) 555-0100." (`#contact-phone-hint`). The field's `aria-describedby` names the hint, and names the error too while the field is invalid.
- JavaScript turns the browser's own validation off (`form.noValidate`), so only the custom messages show.
- The Location and Interested in checkboxes have no entries of their own in the Google Form. For each group with a checked box, `js/main.js` puts one line at the top of the Message: `Location: Woodbridge, Metuchen` and `Interested in: Personal Training, Team Training`, values in page order, then a blank line. A group with nothing checked gets no line.
- A checkbox is cleared the usual way: click it again, or press Space on it.
- The `company` field is a honeypot: it is hidden from people and skipped by Tab. Its `name` is set by `js/main.js`, not in the markup, so a native submit never sends it. If it has a value, the success state is shown and nothing is sent.
- Without JavaScript the form posts natively to the Google Form, which shows its own confirmation page. The pickers are hidden in that case. The browser's required and e-mail checks run first, so an empty or invalid form is not posted. The form has no `novalidate` attribute for this reason.

## Testing the form

Serve the site on port 8799 (`python3 -m http.server 8799` from the repository root), then run `node .build/tests/form.test.js`. It prints one line per check and exits non-zero on any failure.

**Tests must never submit for real.** The Google Form is the business's live lead form. Every test intercepts requests to `**/formResponse` with Playwright `page.route` and answers them itself. Any request to another host is aborted and fails the run. Do not add a test or a script that posts to the Google Form without a route in place.

## Owner to confirm

- Tribe Training Membership status: the "Coming July 2025!" line was removed because the booking page now offers trial sessions for Tribe Training Membership. The reason is recorded in an "Owner to confirm" comment in `index.html`.
- Testimonial quotes: they are taken from the YouTube auto-captions. Check each against its video before launch. The note is an "Owner to confirm" comment above the testimonials list in `index.html`.
- Testimonial attributions: the speakers are described, not named ("Client for over 10 years", "Bounce Back Fitness client", "Client, after rotator cuff surgery"). Add names if the clients agree.
- Opening hours in the JSON-LD (Mon–Sat 06:00–21:00): copied from the live site's structured data, which shows no hours on the page itself. Check them for each location.
- Phone number: none is published, so none is on the site. Add it to the JSON-LD and the Contact section if wanted.
- The three stats (500+ clients helped, 10+ years, 2 locations) are copied from the live site. Confirm them.
- Contact form: the page cannot read Google's reply, so "Message sent" only means the request left the browser. Send one test message and check that it arrives in the Google Form responses before launch.

## Deploy

Use any static host. Set the publish directory to the repository root. Leave the build command empty, because there is no build step. Keep `.build/` out of the published files if the host allows it.
