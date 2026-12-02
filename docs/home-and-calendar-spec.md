# Giorgio Andreou — Sitemap, Home Page Plan & Calendar Spec
Status: planning, 2 Dec 2026. Visual references still to come from Avocadots.

## Sitemap (scope)
1. Home
2. About
3. Services (overview)
4. Service pages ×3: Weddings & Destination Weddings · Private Parties · Corporate & Special Events
5. Testimonials (client wants it UNPUBLISHED at launch until genuine reviews exist)
6. Gallery (no content supplied yet)
7. Contact

Content source: `content/client-copy.md` (client .docx files). Brand source: `brand/giorgio-andreou-brand-analysis.md`.

## Client requirements (from notes)
- English; client asks whether there will also be Greek (open question).
- Tone: professional, premium, elegant, approachable. Luxury aesthetic + modern DJ/nightlife energy.
- Must clearly say: DJ available on its own OR with sound & lighting.
- Goal: quality booking enquiries. Main CTA: "Check Availability" / "Get in Touch".
- Fully mobile-optimised.
- Music plays on entering the site (see Audio below).

## Home page — proposed section order
1. Hero — black canvas, animated equaliser supergraphic (logo pills), "There for your life's biggest moments", CTAs Check Availability / Get in Touch, "Based in Cyprus · Available internationally", sound toggle.
2. Intro — short About excerpt, credential "Official resident DJ, Haze Team Cy", cities marquee (Larnaca, Limassol, Nicosia, Paphos, Athens, Thessaloniki, Bulgaria, Romania, England, Germany, Italy, Hungary).
3. Services — 3 cards → service pages + "DJ only, or DJ with sound & lighting" statement.
4. Calendar & booking — signature section (spec below).
5. Gallery teaser.
6. (Testimonials — hidden at launch.)
7. Closing CTA — "Let's Make Your Event Unforgettable" + WhatsApp / email.

## Calendar — functional spec (matched to pettisnmusic.com/#calendar, reviewed 2 Dec 2026)
Reference behaviour:
- Section intro: eyebrow, headline, one-line instructions.
- Month grid Mon–Sun with ← → month navigation; "Today" marked.
- Three day states + legend: Booked event (shows city on the tile) · Private booking (hatched) · Open (tap to request). Past days dimmed.
- Side panel: "Next up" card (date block, event name, venue · city · country, start time). Clicking a booked date swaps this card to that event ("Booked · Thu 17 Dec 2026", "Show next date" link).
- "Upcoming" list under it: date block, title, venue · city, LIVE / PRIVATE badge. Private events show only "Private event" + date.
- Prompt "Have a date in mind that isn't on this month?" + "Request a booking" button.
- Clicking an open date opens a 5-step booking modal, pre-filled with that date:
  1. Occasion (tile choices)
  2. Date & place — date*, start time, set length (1–5+ h), country (select), city*, venue
  3. Crowd & sound — guest count slider, music vibe (multi-select chips), equipment at venue, setting (indoor/outdoor/both), moments to soundtrack (weddings: entrance, first dance, cake, bouquet, after-party)
  4. Budget & contact — budget bands (Under €500 … €5,000+, Let's talk), name*, email*, phone/WhatsApp, company/organiser, notes, privacy line
  5. Review & send
  Right rail inside the modal: "Booking notes" (date is open; occasion-specific tip e.g. must-play / do-not-play songs) + live "Your request" summary.
- Reference stack: static site + Supabase (calendar_events RPC) with an admin page for editing dates.

Adaptations for Giorgio:
- Occasions: Wedding · Destination wedding · Private party · Corporate / brand event · Something else.
- Step 3 equipment question becomes the service choice: DJ only · DJ + sound · DJ + sound & lighting · Not sure yet (serves the "independently or with sound & lighting" requirement).
- Music vibe chips need Giorgio's own genre list (to confirm).
- Budget step: confirm whether he wants it.
- Enquiries go to George.an@hotmail.com, with a WhatsApp option (+357 96552794).
- Back end: to decide with the build platform (options: his Google Calendar as the source, or a small admin like the reference).

Design direction (the reference looks templated/AI: glossy gold-gradient tiles, glow):
- Black canvas; booked = solid Electric Blue #002EFE; private = blue hatching or outline; open = hairline cell, hover lift. No gradients or glow.
- Modal progress shown as the logo's EQ pills filling step by step; pill buttons; coral only for the primary submit.

## Audio on entry
- Browsers block autoplay with sound until the visitor interacts, so true "plays on arrival" isn't possible. Pattern: a short enter screen ("Enter with sound" / "Enter quietly") or music starting on first click/scroll, plus a persistent sound toggle that is remembered.
- Can't pull audio from a YouTube video for the site, and YouTube's embed terms don't allow a hidden player used as background audio. Need an MP3 the client has rights to (ideally his own mix/edit), ~60–90 s loop, compressed.

## Open items for the client
- Greek version yes/no.
- Instagram handle: brand deck says @giorgio_andreou, contact doc says @giorgioandreou.
- Song/audio file + rights.
- Genre list, budget question, gallery photos/videos.
- Testimonials doc asks us to "make a review to see how this works" on his business profile — we should not post a test/fake review (Google's policies prohibit it); send him his review link instead and he asks a real past client.

## Home page v1 — built 2 Dec 2026
Canvas: https://claude.ai/artifact/KRYmAVCMoFp9xd7G9pH6N4 (Design type, artboard Main.dc.html)
- Sections: sticky nav · hero (animated, mouse-reactive equaliser made from the logo pills) · cities marquee · About · Services (3 cards + "Build your setup" strip) · Calendar & booking (working month view, Next up panel, upcoming list, 5-step booking form) · Gallery teaser · Contact band · Footer with full-width wordmark.
- Type: Inter Tight 800 caps for display, Inter for body. Coral used only for the final "Send request" button (black text on coral for contrast).
- Logo: mark rebuilt as SVG from measured geometry; wordmark traced from the brand deck (replace with designer's master SVGs when available).
- Audio: placeholder synthesised house loop (Web Audio) that drives the hero equaliser; swap for the client's licensed MP3. Optional full-screen "Enter with sound" gate is a tweak (off by default).
- Calendar uses generated sample dates; photos are placeholders cropped from the brand deck.
