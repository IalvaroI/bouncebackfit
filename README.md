# Bounce Back Fitness website

The one-page site for Bounce Back Fitness, a corrective and functional training studio in Woodbridge and Metuchen, NJ. Plain HTML, CSS and JavaScript: no framework, no build step, no dependencies.

## Files

- `index.html`: the page.
- `404.html`: the not-found page. It shares the header and footer with `index.html`; keep them in step.
- `css/styles.css`: the only stylesheet. Colours, type sizes and spacing are tokens at the top, in `:root`.
- `js/main.js`: the menu, the click-to-load videos and the contact form.
- `assets/`: the font (Archivo, with its license), images, and icons for the web manifest.
- `favicon.ico`, `apple-touch-icon.png`, `site.webmanifest`, `robots.txt`, `sitemap.xml`: site metadata.
- `tests/form.test.js`: checks for the contact form, the menu and the videos. Not part of the site.
- `wrangler.jsonc`, `.assetsignore`: Cloudflare's settings, and the list of files it does not publish. Not part of the site. See Deploy.

## Preview

    python3 -m http.server 8000

Then open http://localhost:8000. Open it over HTTP, not as a file: the font does not load from `file://`.

## The page

Sections, in order: Hero (`#top`), Plan (`#plan`), Programs (`#programs`), the trial section (headed "Book a Trial Session", with the panel `#start`), Testimonials (`#testimonials`), About (`#about`), Contact (`#contact`), footer.

One label, one destination:

- "Book a Trial Session" (header, hero, footer) scrolls to the trial panel, `#start`. On `404.html` it goes to `/#start`. Below 480px the header button reads "Trial Session"; its name is "Book a Trial Session" at every width.
- "Book online" opens the Square booking page in a new tab. It appears only next to the Woodbridge name, because the booking page is for the Woodbridge studio: in the trial panel and in Contact. The "Message sent" panel links to it too.
- "Message us" (question row of the trial panel) scrolls to the contact form and puts focus on the form. It leaves the boxes as they are, so a box an earlier link ticked stays ticked. "Ask about Team Training" (Programs) scrolls to the form, ticks Team Training and puts focus on that box. After a message is sent, either link first shows the form again.
- Trials are held at the Woodbridge studio only. The trial sub-line says so, and "Book online" appears only for Woodbridge.
- The 30+ Fit trial week ($29) is asked for by message. "Ask about the 30+ Fit trial week" (Programs) and "Ask about 30+ Fit" (trial panel, its hidden words are "trial week") both tick 30+ Fit and put focus on that box. The trial panel has two different buttons on purpose: only its question row says "Message us".
- The phone number is a tel link in three places where a visitor decides: the hero ("Or call (732) 596-7658."), the trial panel's question row ("Call (732) 596-7658") and Contact.

## Editing

- **Copy:** in `index.html`. The studio's own sentences come from its old site, its commercial and its client videos; see "Owner to confirm" below before changing claims.
- **Prices:** in each program entry in `index.html`, in the `dl.prices` list. The owner's price list is not in the repository. `tests/form.test.js` lists the expected prices, so change the test with the page.
- **Hours and phone:** the contact details, the footer, the failed-send notice and the structured data in `index.html` all repeat them. Change every copy.
- **Booking link:** the Square URL appears five times in `index.html`: the trial panel, the Contact Woodbridge block, the "Message sent" panel, and twice in the JSON-LD (`makesOffer`, `potentialAction`). Change all five.
- **Videos:** each `.yt-lite` link holds the YouTube ID in `href` and `data-yt-id`, and its poster is in `assets/img/`. Nothing loads from YouTube until a visitor starts a video. The fourth client story, "Any Age", uses the owner's introduction video (`CXC3ZJUSunA`, poster `video-owner-intro`) and its three quotes come from that video's captions; the About pull quote does too.
- **Brand name:** the header name, the hero headline and the footer title carry `translate="no"` so browser translation leaves the name alone.
- **Required fields:** each required label ends with a "(required)" span marked `aria-hidden="true"`. Sighted visitors read it; screen readers get "required" from the field itself. Keep the span when editing a label.
- **Design tokens:** green is used for actions only. New styles should use the existing tokens and components.

## Header and menu

- Below 64rem the links sit behind the Menu button. The word "Menu" shows from 384px wide (24rem); below that the button is the icon alone, so the header row keeps the logo at its full width at 360px and 375px.
- The open menu is as tall as its rows. If they are taller than the screen (large text, a short screen), it stops at the bottom of the screen and scrolls inside itself. The menu closes on Escape, on a tap outside it, and when keyboard focus leaves it. Choosing a link moves focus to that section.
- Up to 24rem (384px) the header button's side padding is `--s-3`, so the row keeps 8px between items at 320px; from 385px the default padding returns. Below 30rem (480px) the button's label may wrap to two lines at large browser text, and the logo is capped at 13vw.
- Below 17rem of browser text size (272px at the default 16px, 408px at 24px, 544px at 32px) the booking button leaves the header row, so the Menu button stays at the right edge. The same button is the last item in the menu panel (`.site-nav__cta`), and is hidden at the default size. These breakpoints are rem values, so they move with the browser's text size.
- Still open, for a layout decision: the form's interest boxes go one to a row below 19rem of text size, but at 24px text on 320px and 360px phones, and at 28px and 32px text on phones up to 414px, a label such as "Tribe Training Membership" still runs past the box and the screen edge; "Membership" alone is wider than a 320px column at 24px text. Section headings such as "Client Testimonials" are also wider than the screen at 20px text on 320px, at 22px on 375px and below, and at 24px on 390px and below, so the page scrolls sideways there.
- The header stays on screen only when it is one row tall and the viewport is taller than 30rem. On a phone held sideways, at high zoom, and without JavaScript on a phone, it scrolls away with the page.

## Contact form

The form posts to the studio's Google Form. The address is the form's `action`; each field is named with its Google Form entry id:

| Field | Name |
| --- | --- |
| Name | `entry.905721507` |
| Phone number | `entry.1692199221` |
| Email | `entry.1822418800` |
| Message | `entry.551424707` |

If the Google Form is rebuilt, change the `action` and these four names. The "Use the Google Forms page" link under the form opens the same form on Google.

How it behaves with JavaScript:

- **Checks:** all four fields are required. A phone number needs at least ten digits; punctuation, country codes and extensions are fine, and it is sent as typed. Each message sits under its field, focus goes to the first field that needs attention, and a line under Send names the fields to check.
- **Location and Interested in:** optional checkboxes. The Google Form has no fields for them, so the script writes them into the first lines of the message, for example `Location: Woodbridge, Metuchen` and `Interested in: Personal Training`, then a blank line. Interested in has six boxes, one per program in page order: 30+ Fit, Tribe Training Membership, Personal Training, Ramp-up Sessions, Team Training and Not sure yet. Each box's value is its label.
- **Sending:** the request goes out with `fetch` in `no-cors` mode. The button reads "Sending…", and "Still sending…" appears after 5 seconds.
- **Sent:** the form is replaced by a "Message sent" panel that shows what was sent and offers "Send another message". The page cannot read Google's answer, so "sent" means the request left without a network error. The panel's booking sentence ("Book a complimentary trial session at Woodbridge") is hidden only when Interested in is ticked and every ticked box is 30+ Fit, Ramp-up Sessions or Team Training. The location boxes do not affect it.
- **Failed:** after a network error, or 20 seconds without an answer, the form keeps its values and says the message may have arrived. It names the phone number and the email address as ways to check, and offers to send again.
- **Draft:** what a visitor types is kept in `sessionStorage` for that tab, so a reload does not lose it. It is removed once a message is sent.
- **Message hint:** under the Message label, "Tell us what you want help with. If you have an injury or have had surgery, you can mention it here." The textarea is described by the hint, and also by its error while the field is invalid.
- **Spam trap:** a hidden `company` field. If it is filled in, the success panel shows and nothing is sent.

Without JavaScript the form posts straight to Google, which shows its own confirmation page. The browser's own required, email and phone-pattern checks run first. The checkboxes are hidden in that case.

## Large text

Headings, labels, body text and chip labels break a word that does not fit its line, so no page scrolls sideways at 320 to 414px wide with browser text at 16, 24 or 32px (checked in the tests). Below 19rem of text size the trial panel, its buttons and the Send button take less side padding, and the trial panel's section takes a smaller side offset (`--s-2`, so the panel is 288px wide at 320px and 32px text); the interest and location chips stack their box above the label (below 18.9375rem, so at the default size nothing changes). At the default size nothing changes. Price rows keep one line unless the text is wider than the row.

## Tests

`tests/form.test.js` runs about 110 checks in a real browser. It needs Node and Playwright, which the site itself does not:

    npm install --no-save playwright
    npx playwright install chromium
    python3 -m http.server 8799
    node tests/form.test.js

It prints one line per check and exits non-zero on any failure.

**Tests must never submit for real.** The Google Form is the studio's live inbox. Every check intercepts requests to `**/formResponse` and answers them itself, and any request to another host is blocked and fails the run. Do not add a test or script that posts to the Google Form without that interception.

## Owner to confirm

On the page now, taken from the old site or inferred, and not yet confirmed:

- Tribe Training Membership is running. "Coming July 2025!" was removed because the booking page offers trial sessions for it.
- The program names differ between the owner's price list and the booking page. The page uses "Personal Training" and "Tribe Training Membership" (the booking page's names); the price list says "Private Training Sessions" and "Tribe Training Sessions".
- Tribe is "2 to 5 people" on the price list. The old site said "up to five other clients"; that wording is gone.
- The trial is for Personal Training and Tribe Training Membership. Does it also cover 30+ Fit and Ramp-up Sessions? The page does not say.
- 30+ Fit runs at both studios (the owner's answer). When the classes are, and how many the trial week includes, is not stated.
- "GOATA" (Team Training) is not explained anywhere.
- The 30+ Fit description came from a chat message and may need the owner's polish.
- The phone number and hours appear once in the visible contact details, and for each studio in the structured data. Does one phone number and one set of hours serve both studios?
- The three quotes come from YouTube auto-captions. Check each against its video. The speakers are described, not named: "Client for over 10 years", "Bounce Back Fitness client", "Client, after rotator cuff surgery". The first quote is the client's own words with no ellipsis. The shoulder video is headed "Shoulder Rehab", the studio's title for it, as the client describes the tear and the surgery. Owner to confirm that heading and that attribution.
- The numbers: 500+ clients helped, 2 locations. The middle number now reads "12+ Years in Woodbridge", from the owner's video ("here for over 12 years in Woodbridge").
- The fourth story's three quotes and their attributions come from the owner's video's auto-captions. Check each against the video. Quote 2 leaves out two words of a false start ("they saw"). Attributions: "Client turning 68, training here since 2014" and "Client, 76, training here for over 12 years".
- May the page name the owner and the trainers, whom the clients name in the video? It does not name them now.
- In the structured data only, copied from the old site: payment by cash and credit card.
- "Evidence-based approach", "Round Strength" and "top tier" are not explained anywhere on the page.
- The Contact paragraph offers "a free consultation". Is that the 45-minute trial?
- The 30+ Fit trial week for $29 is a promotion with no end date yet. When it ends, remove its row in the 30+ Fit prices, its row in the trial section, and the "Ask about the 30+ Fit trial week" link.
- The trial week is asked for by message because the booking page does not list it.

Not on the page, and asked for most often in usability walkthroughs:

- Whether the 24-hour cancellation rule also covers subscriptions.
- Which programs run at Metuchen.
- Parking at each studio.
- Who reads the messages and how soon they are answered. Does the form really need a phone number?
- Who the trainers are, and their qualifications.
- Can one teenager train here, or only a whole team? A parent could not tell.
- Is 30+ Fit open to people under 30, and which program suits a younger adult?
- Does the studio take clients after joint replacement or other surgery, and is a doctor's or therapist's clearance needed?
- Are older adults welcome by name? Nothing on the page says so.
- Is the phone answered during the listed hours, or only around booked sessions?
- What happens in a trial session, and what to bring.
- Team Training: how long a session is, how a quote is worked out, which studio when it is held at the studio, and what is needed for athletes under 18.
- Can existing clients book regular sessions on the booking page, or only trials?

Before launch:

- Send one real message through the form and check that it arrives in the Google Form responses. No test has ever posted to the real form.
- Check the "Hard to Stay Consistent" still: the play button sits over the client.

## Deploy

The site runs on Cloudflare Workers as static files, with no Worker code and no build command: Worker `bouncebackfit`, at https://bouncebackfit.cre8-a5c.workers.dev. It is deployed from the `main` branch of this repository.

- `wrangler.jsonc` holds the settings. It publishes the repository root and answers an address that matches no file with `404.html` and a 404 status. Its `name` must match the Worker's name in Cloudflare, or the deploy fails.
- `.assetsignore` lists what is not published: Markdown files such as this one, `tests/`, `wrangler.jsonc`, and every file or folder whose name starts with a dot. Anything else at the top level is published, so add a line there for a new file that is not part of the site.
- `_headers` sets the security headers Cloudflare sends with every response. Its Content-Security-Policy lists what the pages may load, so change it when a page loads something from a new address, or when the one-line script in the head of `index.html` and `404.html` changes; the file says how. Cloudflare reads it and does not publish it.

To preview the site as Cloudflare serves it, the 404 page included:

    npx wrangler dev

Another static host works too: publish the repository root with no build command, serve `404.html` for unknown paths, and leave out the files that `.assetsignore` lists.

The pages' canonical and social-preview addresses use `https://bouncebackfit.com`. The domain is registered at Squarespace, so its DNS records are changed there. When this was written, the domain answered with a certificate for another name and `www.bouncebackfit.com` had no DNS record. At launch, add both names as custom domains on the new host so it issues a certificate, then point both at it in Squarespace's DNS settings.
