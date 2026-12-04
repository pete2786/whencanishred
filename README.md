# whencanishred

When Minnesota ski hills can start making snow, and when they normally open.

Snowmaking needs a wet-bulb temperature under 28°F. Everything on the page is derived
from that: `data/hours.json` and the climatology in the chart come from 31 years of
hourly ERA5 reanalysis via [Open-Meteo](https://open-meteo.com/) (CC BY 4.0).

Opening dates are still placeholders.

## Regenerating the data

```sh
node scripts/allhours.mjs > data/hours.json   # Oct-Nov snowmaking hours per hill
node scripts/climatology.mjs                  # first-window date, normal/earliest/latest
node scripts/curve.mjs                        # mean wet-bulb curve -> data/curve.json
node scripts/forecast.mjs                     # 16-day wet-bulb forecast -> data/forecast.json
node scripts/places.mjs                       # climatology for regions with no hills -> data/places.json
node scripts/coldhours.mjs                    # daily hours under 28 each autumn, per hill -> data/coldhours.json (needs the cache)
node scripts/project.mjs                      # projected opening dates -> data/projection.json
node scripts/project.mjs --report              # the working, written nowhere
node scripts/identity.mjs                     # social/color candidates -> data/raw/identity.json
node scripts/identity.mjs --report            # the record next to the evidence
node scripts/identity.mjs --page              # review.html: the whole record as a table
```

Raw pulls cache to `data/cache/` (~108MB, gitignored). First run is slow and
rate-limited; reruns are free.

## Staying current

`.github/workflows/refresh.yml` pulls the forecast and rebuilds twice a day, at
06:15 and 18:15 UTC. It commits the result to `main`, which is what GitHub Pages
serves.

Those times are set by where the readers are, not by where the runner is. The
countdown counts whole calendar days in US Central (`scripts/lib/days.mjs`), so
it ticks over at Central midnight and then holds still all day. 06:15 UTC lands
just after that midnight on either side of the DST change, which cron cannot
follow, so the new number is published before anyone is awake to see the old
one.

It used to measure from the instant of the build and round, which put the
rounding boundary in the middle of the reader's afternoon: the 11:00 run said 69
days and the 23:00 run said 68, on the same day.

The rebuild matters on its own, not only for the forecast. The countdown, the
days-until column and the forecast's own staleness note are all computed at
build time, so a page left alone keeps saying whatever it said when it was
built. Every page carries the build time and the forecast pull time in its
footer, in Central rather than the build machine's UTC.

If Open-Meteo is unreachable the forecast step is allowed to fail and the build
runs anyway: a stale forecast that says how stale it is beats a frozen
countdown. The run leaves a warning when that happens.

The forecast is the one thing on the page that goes out of date. Rerun
`scripts/forecast.mjs` before building; the page prints the date it was made and
says so in the copy once it is two days old. Build it without `data/forecast.json`
and the section says the forecast is missing rather than showing stale numbers.

### Four models

`scripts/forecast.mjs` asks Open-Meteo for the same points through GFS, ECMWF,
GEM and ICON in one call, and stores each model's coldest hour, hours under
28°, longest unbroken run under 28° and daily lows. Every other field in the
file is still `best_match`, which is GFS here. The models run out at different
horizons (GEM near day ten, ICON near day seven), and past that the file holds
null, not a warm number.

Each resort page gets the day-by-day grid. The homepage gives every hill a
strip of sixteen nights, each shaded by how many of the four models put that
night's low under 28°. An area's "next night under 28°" needs two models to
agree. Built because of the 28 September run: GFS put 18 of 19 hills under 28°
on 10 October, which would have tied the earliest window in 31 years, ECMWF
never had it, and the next GFS run dropped it.

The homepage groups hills by `area` in `data/resorts.json` (Twin Cities, Duluth
& the North, Central & West, Southern). The build stops if a hill has none. Its
cards default to Trollhaugen, Wild Mountain and Andes Tower Hills; a reader can
remove them and add their own, up to four, kept in their browser's localStorage. The cards and
strips are drawn by `scripts/lib/board.mjs`, which the build both runs and
inlines into the page, so the markup has one source.

`review.html` is the page to read while editing: every field as a table, colors as
swatches, handles as links, gaps in red, and each value sat next to the evidence
behind it. It is gitignored and never published — regenerate it after each edit.

`data/projection.json` is generated, not hand-owned. `scripts/project.mjs`
projects each hill's next first lift two ways and labels which is which. A hill
with at least two recorded seasons gets the **median** of its own first lifts —
median, so Coffee Mill's 14 January 2024 does not drag it a fortnight late. A
hill with no record gets a **climate** estimate: normal Oct-Nov snowmaking hours
regressed against the openings of the hills that do have one.

The fit includes the announced and targeted dates of hills that have no record
of their own, and this matters. Fitted on the recorded hills alone the line is
steep enough that extrapolating it puts Buena Vista, at 458 normal hours, in
mid-October — while Giants Ridge at effectively the same 454 hours targets
24 November and Lutsen at 386 announces the 22nd. Northern hills are bounded by
staffing and holiday demand rather than by cold, and the curve flattens where
the line does not. Feeding those stated dates into the fit buys sane
extrapolation at the cost of in-sample R2, which is the right trade when the
whole job is predicting hills that are not in the sample.

Two hand-kept inputs override that. `data/stated.json` holds dates a hill has
put out for the current season, such as Lutsen's 26 November; these win over
the hill's own record, are labelled `target` and shown on the homepage as
posted, join the climate fit when the hill has no record, and skip the weather check, whose
gap would otherwise hold a hill to how long it has taken after the cold in the
past. And a hill with no record can carry `projectLike` in `resorts.json`
(Chester Bowl projects like Elm Creek until a date of its own is stated): it takes that hill's record and gaps
instead of the climate fit, and is labelled `peer`.

Then this fall's weather gets a say, as hours banked: hours under 28° in the
21 days before a given day. A hill can open no sooner than the day it has banked
nine tenths of the fewest it has ever opened on; a hill with no record needs
nine tenths of the median of everyone else's fewest. When that day lands after
the usual date, the projection moves and is labelled `weather`.

The hours come from what has happened this season, then the forecast, then
past the forecast each hill's normal for that day. Within the forecast,
`forecast.mjs` pulls the European ensemble (51 runs of the same model) and
`project.mjs` plays each run forward to its own ready day; the middle day is the
projection and the 10th to 90th percentile the range. A single run can be its
family's outlier: on 3 December the main European run gave Wild Mountain 22 hours
under 28° for 13-17 December and the middle of the ensemble gave 100. Without the
ensemble a hill falls back to the average of the main American and European runs. Tested on the 60 openings on record, each predicted
from the other seasons only, the median date alone misses by 7.0 days on
average and the median held back by banked hours by about 6, whichever window
length and share is used. For a hill with no record of its own, 11.9 days
becomes about 11. Those dates are partly business decisions, which no weather
explains. This replaced a first-night rule that scored 6.9.

The window and the share were settled by this season, which history could not
separate. A 14-day window forgot snow still on the hill and held Hyland Hills to
16 December while it posted that it was getting close; Lutsen opened on 90% of
its fewest.

Each hill also gets a range. Its early end is the later of the ensemble's 10th
percentile ready day and the hill's earliest opening on record; its late end is
the later of the 90th percentile day and its latest opening on record.
A hill with no record has no latest opening, so its late end runs 11 days, the
backtest's average miss, past the projection. Each homepage card shows its
hill's range.

`forecast.mjs` writes what has happened so far to `data/this-season.json`: hours
under 28° per day since 1 September and the first full night, both kept once
recorded. The workflow runs `project.mjs` after it, so projections move twice a
day. `data/coldhours.json` comes from the ERA5 cache, which CI does not have, so
it is committed and rerun by hand.

A hill's own announced or targeted date always wins over the model. Both
estimators are weak while the record is half empty; rerun after any backfill.

`data/status.json` is hand-owned too: hills that opened this season and shut
again. The first lift stays in the record as it happened; the entry only stops
the board calling the hill open. Delete it when the hill reopens.

`data/resorts.json` is hand-owned. `scripts/identity.mjs` only gathers candidate
handles and colors from the resorts' own pages — archived captures first, then a
live fetch — and a human transcribes the winners. Colors are recorded but nothing
renders them yet.

Three hills carry `"source": "manual"` on their colors: Wild Mountain, Hyland
Hills and Elm Creek take their identity from terrain park paint, not from their
websites. Hyland and Elm Creek share `threeriversparks.org`, so site CSS returns
the same palette for both and cannot tell the two hills apart. Those values are
set by hand and must survive any rerun — the report and `review.html` both mark
them `locked`. Do not "correct" them to match the probe's evidence.

## Site

`index.html` is the whole site. No build step.

## The look

The site commits to one colour scheme rather than following the system, so the
generated colours ship for that scheme only, with no `prefers-color-scheme`
branch. `SCHEME` in `scripts/build.mjs` is the switch.

The page keeps no brand colour of its own. Snow-white does the accent work and
the cold cyan carries the data, which leaves every saturated colour on the page
belonging to a hill: its marker in the table, its name on its own page, and its
name wherever the prose says it. An accent here would have been one hill's
identity worn by the whole site — the first draft used chartreuse, which is
Wild Mountain's park colour.

The cyan in the wordmark is the same cyan as the 28°F threshold line.

### Hills wear their own colours

A hill named in a sentence is printed in that hill's own colour. The marking
runs over the rendered HTML in `build.mjs`, not in the templates, so copy
written later is covered without remembering to tag it. Only a `<b>` whose
entire text is exactly a hill's name matches; the other `<b>` on these pages
hold numbers and a chart legend. Colours go through the same `readable()`
correction as everything else.

### The chart

`data/curve.json` drives it, and `build.mjs` renders the SVG at two geometries
from one function, so the phone chart and the desktop chart cannot disagree.
The wide one appears only at viewports where it renders at 1:1 or better —
988px, being 900 for the drawing, 40 for the box padding and 48 for the page
gutters. Below that the narrow drawing takes over, capped at 400px so the two
meet at roughly the same type size instead of stepping.

That is the chart's own breakpoint, not the table's 920px. The table stacks
where seven columns stop fitting; the chart swaps where it would start being
shrunk. Different content, different threshold.

The pin captions pack themselves: a caption drops to the next row only when it
would touch the one beside it, and the drawing grows by exactly the rows used.
Their positions come from `data/projection.json`, so the layout follows the
data rather than a set of eyeballed coordinates.

## Regions with no hills yet

A region nobody has gathered dates for still has weather. `scripts/places.mjs`
does for a handful of reference towns what `curve.mjs`, `climatology.mjs` and
`allhours.mjs` do for hills — the mean wet-bulb curve, the date sustained
snowmaking normally first becomes possible, and the October-November hours under
28°F — and writes them to `data/places.json`. `forecast.mjs` forecasts those
points too.

The region page leads with one card per reference town, built like the
homepage's hill cards: days to the next night at least two models put under
28°, the town's normal first window, and the same sixteen-night strip. Then the
chart, then the list of resorts nobody has gathered yet. No season table, no
projection, no opening date, because there is nothing to project from. A region
with no reference towns keeps its plain text page.

Wisconsin is the worked example. Madison and Milwaukee are close enough in
wet-bulb terms to share one reading, and the hills trend toward Madison anyway,
so one point stands for both; the card still names where it was taken. St Croix
borrows Trollhaugen's existing cache, being the same coordinates, and costs
nothing to add. Note the spread it exposes: Madison normally gets 225
snowmaking hours across October and November against St Croix's 334.

Adding a region is three lines in `PLACES` and a run.

## Opening dates

Each season carries two dates, and the difference between them is the point.

- **`firstLift`** — any public lift-served skiing. One rope tow, one run, a
  Friday night park session. Wild Mountain spinning a chair over a single strip
  of man-made snow counts.
- **`fullOps`** — normal hours and normal services: the regular schedule,
  rentals, lessons, the food open. **Not 100% open.** A connector trail still
  closed or a halfpipe not yet built does not count against it — those are
  bonus, and where the line sits varies by hill.

Buck Hill's 2025-26 season is the worked example. It ran an opening weekend on
29-30 November, closed for four days to make snow, and came back on 5 December
with additional lifts, more parks, tubing and lessons. More terrain followed on
the 12th and the halfpipe on the 17th, when the hill called itself "100% open".
`firstLift` is 29 November, `fullOps` is 5 December, and 17 December is neither.

Trollhaugen says it plainly in its own words: "NORMAL HOURS BEGIN 11/28",
eighteen days after first lift.

`data/season-notes.json` holds statewide context for a season — why a winter ran
late, or opened fine and then stalled. It renders under the season table on every
resort page, because an opening date on its own does not explain itself.


The dates are not on the internet. The archive sweep filled 5 of 80 season-slots
and no aggregator carries historical opening dates for hills this small, so the
record is filled by asking the hills directly. See `docs/asking-the-hills.md` for
who to ask, what to send, and how to log a reply.
