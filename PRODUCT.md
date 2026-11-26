# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Brazilian bingo players, mostly older people (young people play too), many unfamiliar with technology. They play in person: church and community halls, family tables, bingo houses and bar nights. Design for the worst case: dim or glaring light, noise, fast calls, several cards at once. The job: keep up with the called numbers and know the moment a card wins.

## Product Purpose

A mobile-first, offline PWA: photograph paper bingo cards, type each called number, and the app marks every card and announces the win under the round's rule. Success is never missing a number or a bingo.

## Positioning

The player keeps their paper cards and the real game; the app only does the checking. "Você joga. A gente confere!"

## Operating Context

Phone in hand or on the table beside paper cards. A caller announces numbers and, per round, the win rule, which can change at any moment. Number of rounds is unknown up front.

## Capabilities and Constraints

- Functionality is specified in `docs/proposal.md`; technical design in `docs/architecture.md`.
- Entire UI in Brazilian Portuguese.
- Works offline; no runtime CDN requests (fonts and assets are bundled and precached).
- Card photos are never stored.

## Brand Commitments

- Name: Bingou. Tagline: "Você joga. A gente confere!"
- Old-school feel; Brazilian, with Tropicália as inspiration.
- The previous purple/yellow palette, rounded font and ball logo are not binding.
- `docs/design-references/` is mood only; lean on Brazilian old-school print (bingo cards, record sleeves, posters) rather than copying them.

## Product Principles

- The cards are the screen; everything else stays out of the way.
- Readable at arm's length by older eyes, in any light.
- Few steps, large targets, no tech knowledge assumed.
- The player always has the last word over OCR.

## Accessibility & Inclusion

Large type and touch targets, high contrast, state never conveyed by colour alone, reduced motion respected, sound can be turned off.
