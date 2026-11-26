# Bingou — design: Capa de LP, 1968

A Brazilian record sleeve from the Tropicália years. The last called number is the record; hits get a pin. Few, flat colours.

## Colour (`src/index.css` `@theme`)

| Token | Hex | Use |
|---|---|---|
| `mata` | #12573a | page ground, free space, progress fill |
| `gema` | #f5c22b | primary action, hit, win |
| `creme` | #fbf3dc | paper: cards, sheets, nav, secondary buttons |
| `tinta` | #17130f | outlines, text on paper, shadows |
| `urucum` | #b92f1b | pins, destructive actions, warnings only |

No other hues, no gradients (the vinyl grooves are flat rings), no blur.

## Type

- `font-display`: Shrikhand — titles, rule names, the two main actions. Never for card numbers.
- `font-sans`: Archivo — everything else; numbers at 800, tabular.
- Both bundled via `@fontsource` (offline).

## Shape and components

- `.sleeve`: creme paper with a 3px ink outline, near-square corners.
- Buttons: pills, 3px ink outline, 5px flat ink shadow that collapses on press.
- `Disc`: vinyl with a yellow label holding a number.
- `Pin`: top-right corner of a hit; it never covers the number. Marked cells are also tinted yellow; the last hit is solid yellow.
- A winning card gets a thick yellow ring plus the "Bateu!" badge.

## Motion

The disc spins once and the pin stamps in on each new number. Both off under `prefers-reduced-motion`.
