"""What the packet tells a builder, in plain words. The renderer only puts these in order.

Two things matter more than all the rest, so they come first in every packet: find the one thing only this
business or tool has, and don't fall back on the page everybody makes. The sections after that are floors.
Trade by trade starting points live in the routing rules, under ``composition_recipes``.
"""

from __future__ import annotations

GAME = "game"
TOOLS = {"app", "dashboard", "instrument"}

# Used when a request belongs to no trade in the rules.
NO_TRADE = {
    "starting_points": [
        "The moment someone needs this: what's in front of them, and what did they hear, smell or see?",
        "The part of the job nobody shows.",
        "The thing people always get wrong about it, put right by their own hand.",
        "What it looks like a year later.",
    ],
    "visitor_questions": [
        "Is this for me?",
        "What will it cost, and what changes the price?",
        "What happens after I call, and what could go wrong?",
    ],
    "leave_out": ["Anything that would still be true with another company's name on it."],
}

# Which trade's starting points to use for a tool that belongs to no trade.
KIND_RECIPE = {
    "app": "saas_dashboard",
    "dashboard": "saas_dashboard",
    "game": "browser_game",
    "instrument": "interactive_instrument",
    "docs": "developer_docs",
}

FIND_THE_PAGE = [
    "Before any layout, write one sentence: what does a person see or do on this page that would make no sense on any other business's site? Build the page around that. The example further down did this for its own business. Do it again for this one, and don't borrow its answer.",
    "Cover the name and the headline. If a stranger couldn't tell what the business does from what's left, start again.",
    "The convincing near miss is a handsome page with a small label, a big headline, two buttons, a row of facts, three service cards, numbered steps and a closing band. It passes every rule below and nobody remembers it. If your plan looks like that, you haven't started.",
]

FIND_THE_TOOL = [
    "Before any layout, write one sentence: what does this tool let a person do or notice that the usual one makes hard? Build the first screen around that. The example further down did this for its own job. Do it again for this one, and don't borrow its answer.",
    "Cover the name. If a stranger couldn't tell what the tool is for from what's left, start again.",
    "The convincing near miss is a tidy shell with a sidebar, a row of number cards, a table and a purple button. It looks like software and helps nobody. If your plan looks like that, you haven't started.",
]

FIND_THE_GAME = [
    "Before any art, write one sentence: what does the player do with their hands, and why is it a choice? Make that feel good with plain shapes first. Everything else serves it. The example further down has its own answer. Don't borrow it.",
    "Take the title away. If a stranger couldn't say what you do in this game after ten seconds, start again.",
    "The convincing near miss is a pretty menu in front of a game that plays like every other one of its kind.",
]

PLAN_PAGE = [
    "There is no fixed list of sections. The first screen holds the one thing, already working, with real words in it and a way to reach the business in sight.",
    "After that, each part answers the next question a visitor would ask. Write those questions down in order. That is the page. When the questions run out, it's over.",
    "Each part takes the shape its content needs: a list is a list, a price is a sum, one sentence can fill the screen, a drawing can run edge to edge. If two parts in a row have the same shape, one of them is wrong.",
    "Plan the phone as its own page before you write CSS. Decide what goes under the thumb and what gets dropped.",
    "End with one way to act and what happens next, in the words of the person who picks up.",
]

PLAN_TOOL = [
    "It opens ready to use, with example content someone would believe. No landing page in front of it.",
    "The main job gets the middle of the screen. Everything else stays out of the way until it's asked for.",
    "Pick the three actions people repeat all day. Give each a key, and show the key where the action is.",
    "On a phone, pick the one job someone would really do there and design that first.",
    "Draw the bad day too: no items, two hundred items, a very long name, the wrong file, no network.",
]

PLAN_GAME = [
    "The first press plays. Teach one verb in ten seconds by letting them do it.",
    "The player can see a loss coming, can say why it happened, and is playing again one key later.",
    "Touch gets its own control, made for thumbs. Don't shrink the keyboard into small buttons.",
    "Pause when the tab is hidden. Keep the score on the device and say so.",
    "Draw only when something moves, and hold a steady frame on an ordinary laptop.",
]

PICTURES = [
    "Use photographs only if the user gave them to you. If they didn't, don't fake one: no stock links, no gray boxes, no screenshots from this packet.",
    "Without photographs you still have plenty: the trade's own object drawn properly in SVG, a thing people can drag or open, a drawing at true scale, very large type, a surface made in CSS. One good one beats six small ones.",
    "Draw what's true. A roof has layers in an order. If you aren't sure, look it up, or draw something you are sure of.",
    "Nothing decorative standing in for content: no blobs, meshes, grid lines, glowing dots or rows of icons.",
    "Words over a picture sit in its quiet part, and stay readable over the brightest spot behind them.",
    "A drawing that means something gets a label. The rest get `aria-hidden=\"true\"`.",
]

HONEST = [
    "Never make up a quote, a review, a rating, a number, a year, a license, an award, a client, a person, a town, a price or a promise about time.",
    "If the brief doesn't have it, the page does without. Mark a slot the owner should fill with `data-empty`, and it stays off the page until it's real.",
    "What you can always use is how the work is really done: what gets checked first, what goes wrong, what the customer can test at home. Keep to what's generally true in the trade. No medical, legal or safety promises.",
    "Say what the business doesn't do, or when it's the wrong choice. It does more for trust than any badge.",
    "A form with nowhere to send says that nothing was sent.",
]

WORDS = [
    "Write the way the owner talks on the phone. Read each line aloud. If nobody would say it, change it.",
    "Say the particular thing. \"My sock gets wet\" beats \"Sole replacement services\". \"The last boat back is at 10:40\" beats \"Unforgettable journeys\".",
    "No small label over a headline, no slogan under it, and no sentence that explains the page or praises the design.",
    "Buttons say what happens: \"Call the shop\", \"Save my spot\". Not \"Learn more\", \"Get started\" or \"Submit\".",
    "Cut premium, trusted, seamless, elevate, solutions, crafted, curated, journey, \"we pride ourselves\" and \"Ready to get started?\". No emoji, no exclamation marks.",
    "An error says what to do next. An empty screen says what would fill it.",
]

TYPE = [
    "Choose a typeface that sounds like this business. One family is usually enough, two at most, with a free license and the file shipped with the page.",
    "Use size boldly. Two sizes far apart beat five close together.",
    "Body text is 16px or more with 45 to 75 characters on a line and about 1.5 line height. Big headings sit tight, near 1, with the letters a touch closer.",
    "Sizes use `clamp()` with real limits. `text-wrap: balance` on headings, `pretty` on paragraphs, tabular figures where numbers line up. A phone number never breaks across two lines.",
    "Sentence case. Capitals only where the real thing has them, like a sign or a number plate.",
]

COLOR = [
    "Name the colors, sizes, spaces, corner and times once, in `:root`. Everything reads from those names.",
    "Choose the ground first. It can be any color that belongs to the trade, and it can fill the whole page. White and cream are choices, not defaults.",
    "Give the strong color one meaning, such as \"this is where it leaks\", and don't spend it on decoration.",
    "Text is at least 4.5 to 1 against what's really behind it. Large text and edges people must see are at least 3 to 1. Measure it, in hover and chosen states too.",
    "One corner, held everywhere. A shadow only means that one thing is above another.",
]

MOVEMENT = [
    "Things move to show what happened: where a row went, what opened, what the real thing does. Most pages need one such moment, made well.",
    "Small answers take 100 to 200 ms, larger ones 200 to 400. Animate `transform` and `opacity`.",
    "Nothing runs while nothing changes. No loops beside text, no fading up on scroll, no numbers that count up. A canvas draws only when something has changed.",
    "With `prefers-reduced-motion` the change still happens, at once.",
]

ACCESS = [
    "Real elements first: `button`, `a`, `label`, `details`, `dialog`, `table`, headings in order, and a skip link.",
    "Everything works from the keyboard, focus is always easy to see, and it never gets lost when something closes or is removed.",
    "Dragging always has a second way: buttons, a slider or the arrow keys.",
    "Targets are 44 by 44 pixels or more. Color is never the only sign.",
    "An error sits by its field, is tied to it with `aria-describedby`, and the first one gets the cursor. Changes on the screen are announced with `role=\"status\"`.",
]

STATES = [
    "Build every state a person can reach: empty, waiting, wrong, failed, done, undone. If only the good state exists, it isn't finished.",
    "Every control does something. If there's nothing behind a button, take the button out.",
    "A failed send keeps every word. Offer undo in place of \"Are you sure?\".",
    "In a tool, work is kept on the device and is still there after a reload.",
    "A chosen button stays readable while the mouse is on it. Write the chosen style after the hover style.",
    "Say \"Working\" only if it takes longer than about a third of a second.",
]

SPEED = [
    "The first screen reads without JavaScript on a website.",
    "Pictures carry `width` and `height`, and wait with `loading=\"lazy\"` unless they're on the first screen. Fonts are woff2 with `font-display: swap`. Nothing jumps after it appears.",
    "Nothing loads from other sites. No library for what twenty lines can do.",
]

PHONE = [
    "Design the phone on its own. One hand, outdoors, bad signal: what changes? Often the main thing moves under the thumb, the drawing turns tall, or three parts become one. The desktop page in one column is not a phone page.",
    "At 390 and 360 pixels wide nothing scrolls sideways, nothing under 44 pixels has to be tapped, and the first screen shows the one thing and a way to act.",
    "A wide table becomes questions with answers, or a picker. It never becomes tiny.",
    "Bars that stay on screen leave the last line of the page uncovered and respect `env(safe-area-inset-bottom)`. The same button never shows twice at once.",
    "Something people drag must not trap the page's scroll. Put `touch-action` on the handle, not on the whole drawing.",
]

CHECKS = [
    "Open it in a real browser at 1440, 1024, 390 and 360. Look at each as a picture before you read the code again.",
    "Use it. Press everything. Send the form empty, wrong and right. Drag to both ends. Then do it all again with only the keyboard.",
    "Look for words over the busy part of a picture, a button that changes its words and jumps, one word alone on a last line, and a chosen button that turns pale under the mouse.",
    "No console errors, no missing files, nothing fetched from another site.",
    "Cover the name and the headline once more. Would someone know the business, and would they show this page to a friend? If not, the idea isn't strong enough. Go back to the start, not to the details.",
]

ANTI_COPY = [
    "Take from the examples how far they go: how one idea carries the page, how the phone differs, how the code is kept small.",
    "Leave behind their names, words, colors, typefaces, drawings, main idea and order of parts. Two pages from this library must never look like one page in two colors.",
    "If your draft could be described as \"that example, but for us\", drop the layout and start from this business.",
]

FULL_EXAMPLE = (
    "This is the whole source of one finished {what}, `{pack_id}`. It's here as the bar to beat and to show how one idea carries "
    "a whole build. It is not a template. Read it for four things: what its one idea is, how much of the {what} that idea gets, "
    "what changes on a phone, and how little code it takes. Then make a different one for the brief."
)

PARTS_INTRO = [
    "Finished parts with the hard behavior already right: keyboard, focus, states, phone. Each one is written for a made-up shop, so its words and drawings are examples. Take the behavior, then rewrite what it says and how it looks for this business.",
    "They are here because the request mentioned something they do. Most pages need two or three at most. A page made only of these parts is the near miss described at the top.",
    "Slots marked `data-empty` stay off the page until someone fills them with something real.",
]

BASE_INTRO = [
    "Paste this once at the top of your stylesheet. The parts below read these names.",
    "The values are plain on purpose. Choose the ground, the one color, the typeface and the corner for this business, and keep the names.",
]
