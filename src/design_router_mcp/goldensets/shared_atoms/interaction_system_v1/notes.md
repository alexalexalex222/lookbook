# Rules for anything you can touch

One short file that settles links, buttons, fields and their states, so each part of the page doesn't invent its own.

**Keep:** the order. "Chosen" comes after "hover", or a chosen button turns pale under the mouse. Hover sits inside `@media (hover: hover)`, so nothing sticks after a tap. Unusable buttons use `aria-disabled` and stay readable, with the reason beside them.

**Change:** colors and corner through the base file. If the business has a real material, such as rubber, paper or steel, let the press feel like it.

**Leave out:** hover effects on things that do nothing, a card that lifts and does nothing when pressed, and counting how many hover rules you have. A page with three things to press needs three.
