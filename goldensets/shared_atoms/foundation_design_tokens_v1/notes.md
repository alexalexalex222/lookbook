# The base, plain on purpose

Names for sizes, grays, one color, space, corners and time. Every shared part reads from them. The values are the dullest that work: white, near black, a default blue, the computer's own type. If your page still looks like this, it hasn't been designed yet.

**Decide first, for this business:** the ground, one color with one meaning, one typeface, the corner, and the one thing that may move. Change the values and keep the names.

**Keep:** every text color here passes 4.5 to 1 on its ground, borders you must see pass 3 to 1, and nothing loads from another site. Check again after you change a color.

**Fonts:** ship the file with the page (`@font-face`, woff2, `font-display: swap`) and its license. One family is usually enough.

**Honest gaps:** mark anything you don't have with `data-empty`. It stays off the page until it's real. Put `data-draft` on `<html>` while you build, to see what's missing.
