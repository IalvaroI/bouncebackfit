# Bounce Back Fitness website

The website for Bounce Back Fitness, a corrective and functional training studio in Woodbridge and Metuchen, NJ. Six pages and a not-found page. Plain HTML, CSS and JavaScript: no framework, no build step, no dependencies.

## Files

- `index.html`: the home page, at `/`.
- `programs/index.html`: the programs page, at `/programs/`.
- `testimonials/index.html`: at `/testimonials/`.
- `about/index.html`: at `/about/`.
- `contact/index.html`: at `/contact/`. It holds the contact form.
- `professionals/index.html`: at `/professionals/`.
- `404.html`: the page for any address that matches no file.
- `css/styles.css`: the only stylesheet. Colours, type sizes and spacing are tokens at the top, in `:root`.
- `js/main.js`: the menu, the click-to-load videos, the contact form, and the interest boxes that an address can tick.
- `assets/`: the font (Archivo, with its license), images, and icons for the web manifest.
- `favicon.ico`, `apple-touch-icon.png`, `site.webmanifest`, `robots.txt`, `sitemap.xml`: site metadata. `sitemap.xml` lists the six addresses.
- `tests/form.test.js` and `tests/pages.test.js`: browser checks. Not part of the site. See Tests.
- `wrangler.jsonc`, `.assetsignore`: Cloudflare's settings, and the list of files it does not publish. Not part of the site. See Deploy.

## Preview

    python3 -m http.server 8000

Run it from the repository root, then open http://localhost:8000/. The pages address each other and their files with paths that start with `/` (`/css/styles.css`, `/programs/`), so the site must be served from its root. Opened from disk (`file://`), a page does not find its stylesheet or its font, and its links do not work.

Python's server does not show `404.html`. To see the not-found page as Cloudflare serves it, use `npx wrangler dev` (see Deploy).

## The pages

| Address | File | Heading (h1) | What is on it |
| --- | --- | --- | --- |
| `/` | `index.html` | the hero title | Hero, Plan (ending with "Who we train"), 30+ Fit, Our Programs, Client Testimonials, the trial section |
| `/programs/` | `programs/index.html` | "Programs and prices" (visually hidden) | 30+ Fit with its prices, Our Programs with the other four programs and their prices, the trial section |
| `/testimonials/` | `testimonials/index.html` | "Client Testimonials" | The four client stories, the trial section |
| `/about/` | `about/index.html` | "About Bounce Back Fitness" | About (mission and owner), How we train, the trial section |
| `/contact/` | `contact/index.html` | "Contact Bounce Back Fitness" | Contact details, the contact form, the trial section |
| `/professionals/` | `professionals/index.html` | "For professionals" | Two rows: physical therapists and chiropractors; gym owners and fitness professionals. No trial section |
| Any other address | `404.html` | "Page not found" | A link back to the home page. No trial section |

Each page has exactly one h1. All seven files share the same stylesheet and script, and the same header and footer (see Header and footer).

Section ids: `#top` is the hero, and it exists only on `/`. On `/`, `#plan`, `#home-fit`, `#home-programs` and `#home-story` are the sections. On `/programs/`, `#programs` is a group that holds `#thirty-plus-fit` and then Our Programs, which has no id. `#testimonials`, `#about`, `#how-we-train`, `#contact`, `#contact-form` and `#professionals` are the sections and form of their pages. `#start` is the trial panel, on the five pages that have the trial section.

### The home page's three blocks

Three blocks on `/` repeat words from other pages. Each must match its source. The check in `tests/pages.test.js` compares them.

- **30+ Fit** (`#home-fit`): the label, the title, the lead and the three facts come from the 30+ Fit section of `programs/index.html`. Its button goes to `/programs/#thirty-plus-fit`.
- **Our Programs** (`#home-programs`): the lead comes from the Our Programs section of `programs/index.html`, and so do the four program names with their format lines (Tribe Training Membership, Personal Training, Ramp-up Sessions, Team Training). Its link goes to `/programs/`.
- **Client Testimonials** (`#home-story`): the lead and the first story, "Dedication" (its video, quote and caption), come from `testimonials/index.html`. The other three stories are on `/testimonials/` only. Its link goes to `/testimonials/`.

## Header and footer

The header and the footer are in seven files: the six pages and `404.html`. Their markup must be the same in all seven, apart from three differences:

1. The menu link of the page you are on has `aria-current="page"`: Programs on `/programs/`, Testimonials on `/testimonials/`, About on `/about/`, Contact on `/contact/`. No link has it on `/`, `/professionals/` or the not-found page.
2. The three "Book a Trial Session" links (the menu panel's button, the header button and the footer button) go to `#start` on the five pages that have the trial section, and to `/#start` on `/professionals/` and on `404.html`.
3. "Back to top" (`#top`) ends the footer's Quick Links on the six pages. It is not on `404.html`. On `/` it goes to the hero. On the other pages no element has the id `top`, so the browser takes the link to the top of the page.

The brand name in the header goes to `/`. The menu goes to Programs `/programs/`, Testimonials `/testimonials/`, About `/about/` and Contact `/contact/`. The footer's Quick Links go to Programs, Testimonials, About, Contact, For professionals (`/professionals/`), and then Back to top.

The menu link of the current page is underlined (2px, with an offset of .4em), in the header row and in the menu panel. Hover and focus keep their own styles, so the focus ring tells focus from "you are here".

## Editing

- **Copy:** each section's text is in the file of the page that holds it (see The pages). The studio's own sentences come from its old site, its commercial, its client videos and its 2024 slideshow; see "Owner to confirm" below before changing claims.
- **Phone number:** `(732) 596-7658`, linked as `+17325967658`. It is in 17 tel links: `index.html` three times (hero, trial panel, footer); `programs/index.html` three times (30+ Fit, trial panel, footer); `testimonials/index.html` and `about/index.html` twice each (trial panel, footer); `contact/index.html` four times (contact details, the failed-send notice in the form, trial panel, footer); `professionals/index.html` twice (the call line, footer); `404.html` once (footer). It is also in the three description tags of `contact/index.html` (`description`, `og:description`, `twitter:description`), and in the three `telephone` fields of the structured data in `index.html` (`+1-732-596-7658`). Change every copy.
- **Hours:** in the Hours list of `contact/index.html`, in the three description tags of `contact/index.html`, and in the structured data in `index.html`, which gives them for each studio (two opening-hours entries per studio). Change every copy.
- **Studio addresses:** `94 Green St, Woodbridge, NJ 07095` and `215 Durham Ave, Metuchen, NJ 08840` are in the "Our Locations" list of every footer (all seven files). They are also in the Locations part of `contact/index.html`, where each Directions link holds the address in its URL, and as `streetAddress` in the structured data of `index.html`.
- **Email:** `Bounce.Back.Fit.NJ@gmail.com` is in the footer of all seven files. It is also in the cancellation sentence of `programs/index.html`, and in the three `email` fields of the structured data in `index.html`.
- **Prices:** the program prices are on the programs page only, in the `dl.prices` lists: the 30+ Fit section, and each program in Our Programs. The 30+ Fit trial week ($29) is also a row in the trial panel of `index.html`, `programs/index.html`, `testimonials/index.html`, `about/index.html` and `contact/index.html`. Change both. The owner's price list is not in the repository. `tests/form.test.js` lists the expected prices, so change the test with the page.
- **A program's name:** the name appears in several places. Its heading and its format line are on `programs/index.html`, and on `index.html` in the four rows of Our Programs; the 30+ Fit name is in both. The structured data in `index.html` names each program. The trial sentence ("for Personal Training and Tribe Training Membership") is in the trial panel of the five pages that have it. In `contact/index.html`, each "Interested in" box has a `value` that equals its label, and the prefill links use the same name in their addresses (see Links to the form). Change all of them together.
- **30+ Fit description:** the text is in the 30+ Fit section of `programs/index.html`, in the home page's 30+ Fit block (its lead and facts), and as one line in the structured data of `index.html` (the 30+ Fit offer's description). Change all three.
- **Owner's name:** Phillip Clermont appears in the structured data of `index.html` (`employee`), in the heading and the description tags of `about/index.html`, in the attribution of the fourth client story in `testimonials/index.html`, and in the call line of `professionals/index.html`. Trainers and clients are not named.
- **Booking link:** the Square URL appears nine times: `index.html` three times (the trial panel and two places in the structured data); `programs/index.html`, `testimonials/index.html` and `about/index.html` once each (their trial panels); `contact/index.html` three times (the Woodbridge block, the "Message sent" panel and its trial panel). Change all nine.
- **Videos:** each `.yt-lite` link holds the YouTube ID in `href` and `data-yt-id`, and its poster is in `assets/img/`. Nothing loads from YouTube until a visitor starts a video. The "Dedication" story is on `index.html` (the home page's block) and on `testimonials/index.html`; change both. The fourth client story, "Any Age", is in `testimonials/index.html`. It uses the owner's introduction video (`CXC3ZJUSunA`, poster `video-owner-intro`), and its three quotes come from that video's captions. The About pull quote in `about/index.html` does too.
- **Brand name:** the header name and the footer title carry `translate="no"` on every page, and the hero headline does too on `index.html`, so browser translation leaves the name alone.
- **Menu words:** the menu's links (Programs, Testimonials, About, Contact), the Menu button's label (`.nav-toggle__label`), the "Book a Trial Session" button, and the footer's Quick Links are in the header and footer of all seven files. Change them in all seven.
- **Required fields:** each required label on `contact/index.html` ends with a "(required)" span marked `aria-hidden="true"`. Sighted visitors read it; screen readers get "required" from the field itself. Keep the span when editing a label.
- **Design tokens:** green is used for actions only. New styles should use the existing tokens and components.

### Adding a page

1. Make a folder named after the address, with an `index.html` in it. `/name/` is `name/index.html`, and Cloudflare serves it there. Copy the head of an existing page. Keep the shared parts (charset, viewport, icons, manifest, font preload, stylesheet, `/js/main.js`, the og and twitter image tags). Write the page's own `<title>`, `meta description`, `canonical`, `og:url`, `og:title`, `og:description`, `twitter:title` and `twitter:description`.
2. Copy the header and the footer from an existing page. If the page is in the menu, add its link to the menu of all seven files, and to the footer's Quick Links. Mark the link `aria-current="page"` on its own page only. The three differences in Header and footer still hold.
3. Add the address to `sitemap.xml`, with a `<lastmod>`.
4. Add an entry for the page to the `PAGES` list at the top of `tests/pages.test.js`, and run both test files.
5. Link to it with a closing slash (`/name/`). `wrangler.jsonc` needs no change. Add a line to `.assetsignore` only for a file that is not part of the site.

## Links

- **Programs:** the "Programs" links (menu and footer) and "View Programs" (hero) go to `/programs/`. Its first section is 30+ Fit, the newest program, with Our Programs under it. "See 30+ Fit and prices" on the home page goes to `/programs/#thirty-plus-fit`.
- **Book a Trial Session:** `#start` on the five pages with the trial section, and `/#start` on `/professionals/` and on the not-found page (see Header and footer).
- **Book online:** opens the Square booking page in a new tab. It appears only next to the Woodbridge name, because the booking page is for the Woodbridge studio: in the trial panel and in Contact. The "Message sent" panel links to it too.
- Trials are held at the Woodbridge studio only. The trial sub-line says so, and "Book online" appears only for Woodbridge.
- The 30+ Fit trial week ($29) is asked for by message. The trial panel has two different buttons on purpose: only its question row says "Message us".
- The phone number is in the places listed under Editing.

### Links to the form

The contact form is on `/contact/`, in `#contact-form`. From another page, a link to it is `/contact/#contact-form`. A link that ticks an "Interested in" box adds that box's label to the address, encoded, in `interest`:

- `/contact/?interest=30%2B%20Fit#contact-form`: "Ask about 30+ Fit", on the home page, on `/programs/` (in its 30+ Fit section and its trial panel), on `/testimonials/` and on `/about/` (their trial panels).
- `/contact/?interest=Team%20Training#contact-form`: "Ask about Team Training", on `/programs/`.
- `/contact/?interest=Professional%20referrals%20or%20BBF%20certification#contact-form`: "Ask about referrals or certification", on `/professionals/`.
- `/contact/#contact-form` (no `interest`): "Message us", in the trial panel of the pages other than Contact.

Links to the form do not carry data attributes. On `/contact/`, "Ask about 30+ Fit" and "Message us" in the trial panel use `#contact-form` with the `data-prefill-interest` and `data-message-us` attributes instead, and the script reads them there.

On load, the contact page ticks each "Interested in" box whose value equals an `interest` value in its address. Other values are ignored. The script moves no focus. The browser's jump to `#contact-form` is the only scroll. "Message us" on the contact page puts focus on the form, with no box ticked, so a box an earlier link ticked stays ticked. "Ask about 30+ Fit" on the contact page ticks its box and puts focus on it. After a message is sent, either link first shows the form again.

## Header and menu

- Below 64rem the links sit behind the Menu button. The word "Menu" shows from 384px wide (24rem); below that the button is the icon alone, so the header row keeps the logo at its full width at 360px and 375px.
- The header name "Bounce Back Fitness" shows from 48rem (768px at the default text size). Below 48rem the header is the logo, the booking button and the Menu button. The brand link keeps its spoken name (`aria-label` "Bounce Back Fitness") at every width.
- The logo is never squeezed. An image with `max-width: 100%` has no minimum width of its own in a flex row, so the rule `.site-header__brand picture { flex: none; }` keeps it at its full size.
- In print the header shows the logo and the name on paper of any width. Nothing else prints in the header row.
- The open menu is as tall as its rows. If they are taller than the screen (large text, a short screen), it stops at the bottom of the screen and scrolls inside itself. The menu closes on Escape, on a tap outside it, and when keyboard focus leaves it. Choosing a link in the menu closes it. A link to another page opens that page. "Book a Trial Session" moves focus to the trial panel.
- Up to 24rem (384px) the header button's side padding is `--s-3`, so the row keeps 8px between items at 320px; from 385px the default padding returns. Below 30rem (480px) the button's label may wrap to two lines at large browser text, and the logo is capped at 13vw.
- Below 17rem of browser text size (272px at the default 16px, 408px at 24px, 544px at 32px) the booking button leaves the header row, so the Menu button stays at the right edge. The same button is the last item in the menu panel (`.site-nav__cta`), and is hidden at the default size. These breakpoints are rem values, so they move with the browser's text size.
- Still open, for a layout decision: the form's interest boxes go one to a row below 19rem of text size, but at 24px text on 320px and 360px phones, and at 28px and 32px text on phones up to 414px, a label such as "Tribe Training Membership" still runs past the box and the screen edge; "Membership" alone is wider than a 320px column at 24px text.
- The header stays on screen only when it is one row tall and the viewport is taller than 30rem. On a phone held sideways, at high zoom, and without JavaScript on a phone, it scrolls away with the page.

## Contact form

The form is on `/contact/`. It posts to the studio's Google Form. The address is the form's `action`; each field is named with its Google Form entry id:

| Field | Name |
| --- | --- |
| Name | `entry.905721507` |
| Phone number | `entry.1692199221` |
| Email | `entry.1822418800` |
| Message | `entry.551424707` |

If the Google Form is rebuilt, change the `action` and these four names. `contact/index.html` holds the only two addresses of docs.google.com on the site: the form's `action`, and the "Use the Google Forms page" link under the form, which opens the same form on Google. Change both.

How it behaves with JavaScript:

- **Checks:** all four fields are required. A phone number needs at least ten digits; punctuation, country codes and extensions are fine, and it is sent as typed. Each message sits under its field, focus goes to the first field that needs attention, and a line under Send names the fields to check.
- **Location and Interested in:** optional checkboxes. The Google Form has no fields for them, so the script writes them into the first lines of the message, for example `Location: Woodbridge, Metuchen` and `Interested in: Personal Training`, then a blank line. Interested in has seven boxes: one per program in page order (30+ Fit, Tribe Training Membership, Personal Training, Ramp-up Sessions and Team Training), then Not sure yet, then Professional referrals or BBF certification, which takes the whole row. Each box's value is its label.
- **Sending:** the request goes out with `fetch` in `no-cors` mode. The button reads "Sending…", and "Still sending…" appears after 5 seconds.
- **Sent:** the form is replaced by a "Message sent" panel that shows what was sent and offers "Send another message". The page cannot read Google's answer, so "sent" means the request left without a network error. The panel's booking sentence ("Book a complimentary trial session at Woodbridge") is hidden only when Interested in is ticked and every ticked box is 30+ Fit, Ramp-up Sessions, Team Training, or "Professional referrals or BBF certification". Not sure yet does not hide it. The location boxes do not affect it.
- **Failed:** after a network error, or 20 seconds without an answer, the form keeps its values and says the message may have arrived. It names the phone number and the email address as ways to check, and offers to send again.
- **Draft:** what a visitor types is kept in `sessionStorage` for that tab, so a reload does not lose it. It is removed once a message is sent.
- **Message hint:** under the Message label, "Tell us what you want help with. If you have an injury or have had surgery, you can mention it here." The textarea is described by the hint, and also by its error while the field is invalid.
- **Spam trap:** a hidden `company` field. If it is filled in, the success panel shows and nothing is sent.

Without JavaScript the form posts straight to Google, which shows its own confirmation page. The browser's own required, email and phone-pattern checks run first. The checkboxes are hidden in that case.

## Large text

Headings, labels, body text and chip labels break a word that does not fit its line, so no page scrolls sideways at 320 to 414px wide with browser text at 16, 24 or 32px (checked in the tests). Below 19rem of text size the trial panel, its buttons and the Send button take less side padding, and the trial panel's section takes a smaller side offset (`--s-2`, so the panel is 288px wide at 320px and 32px text); the interest and location chips stack their box above the label (below 18.9375rem, so at the default size nothing changes). At the default size nothing changes. Price rows keep one line unless the text is wider than the row.

## Tests

Two files. Both run in a real browser. They need Node and Playwright, which the site itself does not:

- `tests/form.test.js`: the contact form, the menu, the header and footer, the trial panel, the videos, and the text and layout of each page. Most checks open the page where their subject lives; those for the header, menu, footer and trial panel run on the home page and on an inner page.
- `tests/pages.test.js`: the six pages and the not-found page. It checks that each answers, has one h1 and no skipped heading level, and has its title, description and canonical; that the header and footer match apart from the three differences; that every internal link leads to a page that answers and to an id that exists; that the home page's blocks hold the same words as their pages; that links to the form arrive with the right box ticked; that no page scrolls sideways at 320, 390, 768, 1024 or 1440 wide; that the trial panel's rows fit; that the header keeps the logo at full size, shows the name from 48rem and has no overlapping items at every width from 320 to 1440, at 16px and 24px text, with and without JavaScript; that `sitemap.xml` lists the six addresses; and that no page makes a request to another host.

To run both:

    npm install --no-save playwright
    npx playwright install chromium
    python3 -m http.server 8799

Start the server from the repository root, in its own terminal. Then, in another terminal:

    node tests/form.test.js
    node tests/pages.test.js

Both print one line per check and exit non-zero on any failure. They expect the site on http://localhost:8799/.

**Tests must never submit for real.** The Google Form is the studio's live inbox. Every check intercepts requests to `**/formResponse` and answers them itself, and any request to another host is blocked and fails the run. Do not add a test or script that posts to the Google Form without that interception.

## Owner to confirm

On the site now, taken from the old site or inferred, and not yet confirmed:

- Tribe Training Membership is running. The booking page offers trial sessions for it.
- The program names differ between the owner's price list and the booking page. The site uses "Personal Training" and "Tribe Training Membership" (the booking page's names); the price list says "Private Training Sessions" and "Tribe Training Sessions".
- Tribe is "2 to 5 people" on the price list, and the site says the same.
- The trial is for Personal Training and Tribe Training Membership. Does it also cover 30+ Fit and Ramp-up Sessions? The site does not say.
- 30+ Fit runs at both studios (the owner's answer). When the classes are, and how many the trial week includes, is not stated.
- "GOATA" (Team Training) is not explained anywhere.
- The 30+ Fit description came from a chat message and may need the owner's polish.
- The phone number appears in the contact details and in the other places listed under Editing. The hours appear in the contact details and in the structured data, which gives them for each studio. Does one phone number and one set of hours serve both studios?
- The three quotes come from YouTube auto-captions. Check each against its video. The speakers are described, not named: "Client for over 10 years", "Bounce Back Fitness client", "Client, after rotator cuff surgery". The first quote is the client's own words with no ellipsis. The shoulder video is headed "Shoulder Rehab", the studio's title for it, as the client describes the tear and the surgery. Owner to confirm that heading and that attribution.
- The numbers: 500+ clients helped, 2 locations. The middle number reads "12+ Years in Woodbridge", from the owner's video ("here for over 12 years in Woodbridge").
- The fourth story's three quotes and their attributions come from the owner's video's auto-captions. Check each against the video. Quote 2 leaves out two words of a false start ("they saw"). Attributions: "Phillip Clermont, owner" (the first quote, by the client's decision), "Client turning 68, training here since 2014" and "Client, 76, training here for over 12 years".
- The owner is named, by the client's decision, in About, the fourth client story, For professionals and the structured data. Trainers and clients are still not named, though the clients name the trainers in the video.
- In the structured data only, copied from the old site: payment by cash and credit card.
- "Evidence-based approach", "Round Strength" and "top tier" are not explained anywhere on the site.
- The Contact paragraph offers "a free consultation". Is that the 45-minute trial?
- The 30+ Fit trial week for $29 is a promotion with no end date yet. When it ends, remove its row in the 30+ Fit prices in `programs/index.html`, and its row in the trial panel of each page that has one (`index.html`, `programs/index.html`, `testimonials/index.html`, `about/index.html`, `contact/index.html`).
- The trial week is asked for by message because the booking page does not list it.
- How we train: the three parts come from the 2024 slideshow ("The Secret Sauce"). Are they still how training is run?
- 30+ Fit: the three facts under its description (one personal trainer to six clients, a custom workout for each client, a 45-minute workout in an hour block) come from the pre-launch flyer. Are they current?
- The flyer's "First 20 members get 20% off" is not on the site. Should it be?
- About: the owner's five lines come from the 2024 slideshow. The slide says "Bachelors in Physical Therapy from Univ. of Hartford" and "Goldman Sachs 10KSB Scholar"; the site says "Bachelor's in physical therapy from the University of Hartford" and "Goldman Sachs 10,000 Small Businesses scholar". "Training clients since 2013" is the slide's line about the studio, not about the owner. The site does not call him a physical therapist. Check each line with him.
- Who we train: the three client types are reworded from the 2024 slideshow to address the visitor. Is the wording right?
- For professionals: are referrals and BBF certification both open now? The site states no terms.
- Is there a patent? The site says nothing about patents, and it does not use the word "patented".
- The slideshow's last slide gives another Metuchen address, 457 Main Street, and the e-mail Info@bouncebackfit.com. The site uses 215 Durham Ave and Bounce.Back.Fit.NJ@gmail.com. Which are right?

Not on the site, and asked for most often in usability walkthroughs:

- Whether the 24-hour cancellation rule also covers subscriptions.
- Which programs run at Metuchen.
- Parking at each studio.
- Who reads the messages and how soon they are answered. Does the form really need a phone number?
- Who the trainers are, and their qualifications.
- Can one teenager train here, or only a whole team? A parent could not tell.
- Is 30+ Fit open to people under 30, and which program suits a younger adult?
- Does the studio take clients after joint replacement or other surgery, and is a doctor's or therapist's clearance needed?
- Are older adults welcome by name? Nothing on the site says so.
- Is the phone answered during the listed hours, or only around booked sessions?
- What happens in a trial session, and what to bring.
- Team Training: how long a session is, how a quote is worked out, which studio when it is held at the studio, and what is needed for athletes under 18.
- Can existing clients book regular sessions on the booking page, or only trials?

Before launch:

- Send one real message through the form and check that it arrives in the Google Form responses. No test has ever posted to the real form.
- Check the "Hard to Stay Consistent" video still: the play button sits over the client.

## Deploy

The site runs on Cloudflare Workers as static files, with no Worker code and no build command: Worker `bouncebackfit`, at https://bouncebackfit.cre8-balance.workers.dev. It is deployed from the `main` branch of this repository.

A push to `main` does not publish by itself at present. Cloudflare has the repository connected and automatic builds switched on, yet no push has started a build. After pushing, start a build of `main` by hand:

- In the Cloudflare dashboard, open the Worker, then Deployments, then View build history, and choose Retry build on the newest build. It builds the newest commit on `main`.
- Or call Cloudflare's Builds API: `POST /accounts/{account_id}/builds/workers/{worker_tag}/builds` with the body `{"branch": "main"}`.

The build runs `npx wrangler deploy` and takes under a minute once it leaves Cloudflare's queue. The queue itself can take several minutes. To confirm what is live, compare a file on the site with the same file in `main`, for example `css/styles.css`.

- `wrangler.jsonc` holds the settings. It publishes the repository root, and Cloudflare serves each folder's `index.html` at the folder's address: `programs/index.html` at `/programs/`, and so on. It answers an address that matches no file with `404.html` and a 404 status. Its `name` must match the Worker's name in Cloudflare, or the deploy fails.
- `.assetsignore` lists what is not published: Markdown files such as this one, `tests/`, `wrangler.jsonc`, and every file or folder whose name starts with a dot. Anything else at the top level is published, so add a line there for a new file that is not part of the site.

To preview the site as Cloudflare serves it, the not-found page included:

    npx wrangler dev

Another static host works too: publish the repository root with no build command, serve each folder's `index.html` at the folder's address, serve `404.html` for unknown paths, and leave out the files that `.assetsignore` lists.

The pages' canonical and social-preview addresses use `https://bouncebackfit.com`. The domain is registered at Squarespace, so its DNS records are changed there. When this was written, the domain answered with a certificate for another name and `www.bouncebackfit.com` had no DNS record. At launch, add both names as custom domains on the new host so it issues a certificate, then point both at it in Squarespace's DNS settings.
