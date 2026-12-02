# DJ Giorgio Andreou — Website

Premium branded website for **Giorgio Andreou**, a Cyprus-based DJ for weddings, private celebrations and corporate events. Designed and built by [Avocadots](https://avocadots.com).

**Status:** Home page v1 designed (2 Dec 2026). Other pages to follow.

- Live design canvas (Claude Design): https://claude.ai/artifact/KRYmAVCMoFp9xd7G9pH6N4

## Sitemap

1. Home ✅ v1
2. About
3. Services (overview)
4. Service pages ×3 — Weddings & Destination Weddings · Private Parties · Corporate & Special Events
5. Testimonials (client wants it unpublished at launch)
6. Gallery
7. Contact

## Repository layout

| Path | What it is |
|---|---|
| `design/canvas/Main.dc.html` | Home page source, in Claude Design's component format (`.dc.html`). It runs inside the Claude Design canvas runtime, not as a standalone page. |
| `design/canvas/canvas.json` | Canvas index (artboard size and placement). |
| `assets/logo/` | Logo SVGs: symbol (full colour / white / black), single-line and stacked wordmark (white / black). |
| `assets/photos/` | Placeholder photos cropped from the brand presentation. |
| `docs/brand-analysis.md` | Brand identity analysis: colours, logo, type, graphic devices, imagery, gaps. |
| `docs/client-copy.md` | All client-supplied website copy, unedited. **Use this for every page's text.** |
| `docs/home-and-calendar-spec.md` | Home page plan, calendar and booking spec, audio notes, open items, v1 build notes. |
| `source/brand/` | Original brand identity PDF. |
| `source/client-content/` | Original client .docx content files. |

### Asset references in `Main.dc.html`

The canvas loads assets from uploaded blobs. Mapping to the files in this repo:

| Blob URL | File |
|---|---|
| `/_blob/6e761f6f7ac51410f725c5e943b434c0` | `assets/logo/mark-full.svg` |
| `/_blob/e0d816e7c76a2992e1d5061c3f80b827` | `assets/logo/mark-white.svg` |
| `/_blob/d1f49bd961d78dc16d9dd8e4e9d26765` | `assets/logo/mark-black.svg` |
| `/_blob/eee362fdd05604e3b57d1f2f43c10229` | `assets/logo/wordmark-line-white.svg` |
| `/_blob/5dad9248809fcb07beacc128c1f7c676` | `assets/logo/wordmark-line-black.svg` |
| `/_blob/6b1345706c9cfc2a5a7d268104137077` | `assets/logo/wordmark-stack-white.svg` |
| `/_blob/3edd44020c82a522644350135d9247e6` | `assets/photos/photo-party.jpg` |
| `/_blob/11761ca1a0ff3a45d1e86022a071475a` | `assets/photos/photo-crowd.jpg` |

## Brand essentials

| Token | Value |
|---|---|
| Electric Blue (primary) | `#002EFE` |
| Black (primary) | `#000000` |
| Coral (accent, primary CTA only) | `#EF6352` |
| White | `#FFFFFF` |
| Display type | Inter Tight 800, uppercase |
| Body type | Inter |

White on blue passes WCAG AAA (7.4:1). Black on blue and blue on black fail for text (2.8:1). Coral buttons use black text (6.6:1).

## Placeholders still to replace

- **Logo:** symbol rebuilt from measured geometry, wordmark traced from the brand PDF. Replace with the designer's master SVGs.
- **Photos:** cropped from the brand presentation mockups; final event photography needed.
- **Music:** a synthesised house loop (Web Audio) stands in for the client's track. Browsers block autoplay with sound, so it starts on a click. Needs a licensed MP3 from the client.
- **Calendar data:** generated sample dates. Back end to decide with the build platform (e.g. Giorgio's Google Calendar as the source).
- **Booking form:** no submission endpoint yet. Enquiries should go to George.an@hotmail.com, with WhatsApp +357 96552794.

## Open questions for the client

- Greek version: yes or no?
- Instagram handle: brand deck says `@giorgio_andreou`, contact doc says `@giorgioandreou`.
- Genre list, budget question in the booking form, gallery photos and video.
