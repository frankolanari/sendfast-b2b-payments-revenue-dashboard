# Dashboard design: what the owner already decided

Apply all of this from the first page. These are the owner's decisions after many review rounds; several reverse earlier ones, noted as "(reversed)" so the same detour is not taken twice. Dates point to `JOURNAL.md` in the reference repo. Ask the owner only about what the brief makes new.

## Pages

- Order pages by the story the owner leads with; the dashboard opens on the first (SendFast: Pipeline & funnel, then Forecast, Revenue & retention, Team, Account & deal risk, Account 360) [2026-11-30].
- Each metric has one home. One page is the drill target that every list links to.
- Section headings group the cards; a page is for working, not for presenting.

## Card anatomy

- **Name, labelled figures, one-line note.** The name is stable; the figures are computed and slotted into fixed forms ("Won 373 · Transacting 325"); the note says what is measured and on which basis and sample. (Reversed: written findings. Sentences only fit the cases their author foresaw, and a dashboard meant for unknown data should lead with figures. Narrative is for a report.) [2026-11-27]
- If a card ignores an active filter, say so on the card ("Not affected by segment"); never ignore silently [2026-11-25].
- Show the **working** for any weighted or derived figure: base x rate = result, the sample behind the rate, and the records that add up to it, one click away [2026-12-01].
- Title any row of derived cards, and separate the one that measures something else [2026-11-30].
- Say what the data cannot show instead of charting it (a forecast category that does not exist) [2026-11-29].

## Filters

- One **period** control on the page, and a **Filters** popover for the dimensions (segment, source, owner...). Chosen filters show as chips that remove them, plus Reset. State lives in the URL [2026-11-27, 2026-11-30].
- Dimension filters take **several values**, with **All** at the top: picking a value leaves All, picking All clears the rest, picking every value or none is All. Test by additivity [2026-12-02].
- Per-card filters live inside the expanded (focus) window only, and what is chosen there is disposable when the window closes. (Reversed: a filter on every card, which made the page overwhelming.) [2026-11-30]
- "Group by" returns all groupings in one card and switches on the client; the choice is in the URL; never cycle colours past the palette [2026-11-25].
- A ratio's basis (period, or last N days) is chosen by the reader and printed on the card with the number of records [2026-11-27].
- Selects draw their own arrow inside the box with equal padding; the browser's arrow sits against the edge [2026-12-02].
- The static demo holds one value per filter and says so.

## Clicks (one meaning each)

- Only the expand button zooms a card. No click on a chart filters the page. (Reversed twice: click-to-filter, then click-to-open; surprise cost more than the shortcut saved.) [2026-12-01]
- A **status count, a funnel step, a heatmap square, a part of a weighted figure, a rate, a person** each opens its records, headed by that figure's own sum, in the same list component everywhere: searchable, sortable, downloadable, with the same columns style [2026-12-01, 2026-12-02].
- A cell opens its records **as they stood at that cell's moment** (a cohort square shows each account's status then, and its status now beside it) [2026-12-02].
- A person opens into what they own, in a window over the same page, not a new page [2026-12-02].
- Download appears only in an expanded card or a list window, never on the grid.
- A list that stops early must say so. Row caps are enforced (refused, not cut short); check the longest period when a summary becomes a list [2026-12-01].

## Tables

- **Every table sorts by any column** with one shared heading control; rows keep their designed order until a column is chosen; totals stay at the foot [2026-12-02].
- **"All" or a total is not a row.** Give it its own place above its groups: a formula strip (open x average x rate / cycle = result), then a table of groups only [2026-12-02].
- Sticky header and first column, scrolling inside the card, large readable type. Category columns, not group headings. A person gets an avatar (initials, a colour fixed per person) [2026-12-02].
- Small samples are dimmed and labelled "too few to rank"; they are never ranked [2026-11-25].

## Charts

- Choose a chart by the question it answers (progress, comparison, ratio), not to match a row of cards. A progress bar only where something is progressing; mark the target on the bar; put a figure where its mark is drawn [2026-11-29].
- Put leakage on the funnel itself. End a funnel at **first value delivered** (the customer transacting), not at the signature; give every step its median time, on the same cohort the funnel follows [2026-11-25, 2026-12-01].
- Never smooth a sparse time series. Flag incomplete periods; do not render them as values.
- Colour comes from design tokens only. Give each category (stage, outcome) one colour on every page, and keep a small meaning table per project (SendFast: blue is money won, green is open and projected). Never cycle past the palette.

## States

- **Loading is a skeleton** in the shape of what is coming: bars for charts, rows for tables, a number and a line for tiles, rows inside every list window. Announce it once as "Loading"; the shapes are decoration; colours are tokens; no motion for reduced-motion users [2026-12-03]. Messages inside cards must wrap: a long "too few to compare" line widened a card past a phone [2026-12-02].
- Empty and error states say what happened in one line. Small-data empty states are real states: look at them.

## Theme and identity

- **Dark only** (a switch and a remembered choice are cost, not value). Mark the page dark in the HTML so it never flashes light [2026-12-02].
- The owner's wordmark replaces the header text and links to the first page; the tab icon is the mark alone on a square, because a wide wordmark is unreadable at 16 to 32 pixels [2026-12-02].
- The public page says the data is synthetic, quietly, in the footer and the README; a header tag was judged useless, and the footer covers the gap [2026-12-03].
- Accessibility at least 90 on every page (SendFast: 100), checked in CI.

## Phones and small data

No page scrolls sideways at phone width (tested for every page). Wide, many-step charts (the funnel) scroll inside their own container. View every page on the small CI dataset before review; it is the harsher test of layout [2026-11-30, 2026-12-02].

## Working with the owner on design

- Build **one page end to end** on the filter and card patterns, show it, then convert the rest [2026-11-27].
- A reference screenshot settles in one step what descriptions had not [2026-11-27].
- Open every screenshot before asking anyone to approve it; wait for animations before capturing [2026-11-25].
- End a long design discussion with a short yes-or-no list; read a spoken list back before acting [2026-11-27, 2026-11-30].
- Before extending a style to several cards, ask what each card answers [2026-11-29].
- Remove a feature end to end (data, permissions, server, checks), not just its button [2026-12-02].

## Maps (new; not built in SendFast)

The chart kit in `web/src/components/ui/charts` ships `ChoroplethChart` (zoom, camera, markers, tooltip, graticule), `BubbleMapBubbles`, `RouteMapChart` and `GlobeChart`. SendFast used none of them, so treat a map as a **spike first**: render fixed sample data at three zoom levels with the project's tokens before designing around it. Then decide in the brief, and apply the existing rules to it:

- **Data:** geography is a reference table in the contract (places or regions with coordinates). Every figure on the map is a card that returns rows per place, so the answer key and the accuracy test cover it like any other card.
- **Click:** one meaning. Choosing a place or lane opens its records in the standard list window; page filtering stays an explicit control.
- **Reading:** a map is a poor way to read exact values; pair it with the same data as a sortable table ("show data"), and put sample size and basis in the note.
- **Phone and demo:** map gestures on a phone, and geometry size in the static snapshot (simplify geometry; check the host's per-file limit).
- **Loading and empty:** a map skeleton in its shape, and a place with no data says so.
- **Colour:** one sequential colour scale from tokens; no more than the palette's categories.
