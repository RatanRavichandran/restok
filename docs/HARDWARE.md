# Hardware

| Item | What to buy | How many |
|---|---|---|
| NFC stickers | **NTAG213** or **NTAG215**, 25 mm round, "NDEF compatible" | One per product, plus a few spares |
| Metal shielding | **On-metal (anti-metal) tags**, or a ferrite sheet | For every tag on a steel surface |
| Backing (optional) | Cork or foam board to hold tags and labels | 1 |

**A steel fridge stops ordinary tags from reading**, because the metal detunes the antenna. In order of least hassle:

1. Buy on-metal tags (they have a ferrite layer built in).
2. Put a ferrite sheet between tag and fridge.
3. Add a 4–5 mm foam or cardboard spacer.

Avoid NTAG203 (too small) and MIFARE Classic (not reliably read as NDEF by Android).

## Mounting

- Leave **4–5 cm** between tags so a phone only reaches one.
- Print the product name (and an icon) over each tag. Signal passes through thin paper, but not through foil.
- **Test every tag in its final position** before fixing the board to the door.
- The NFC antenna is usually near the top of the phone's back. Touch with that spot.

## Locking

NFC Tools → Other → **Lock tag** makes a tag read-only. This cannot be undone, so test first.
