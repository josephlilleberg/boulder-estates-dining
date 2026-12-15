# Boulder Estates Dining

A desktop app for running a senior-living dining room: who sits where, what each resident
drinks at each meal, and the printed sheets the kitchen and servers work from.

It replaces hand-maintained seating charts and drink lists with one place to make changes.
Every sheet updates on its own.

- **Windows** (x64) and **Mac** (Apple Silicon)
- Works offline. All data stays on the computer.
- Every change saves automatically and can be undone.
- Updates itself from GitHub releases.

---

## Contents

- [Download and install](#download-and-install)
- [First run](#first-run)
- [Using the app](#using-the-app)
- [Printed sheets](#printed-sheets)
- [Your data, backups and privacy](#your-data-backups-and-privacy)
- [Updates](#updates)
- [For developers](#for-developers)
  - [Tech stack](#tech-stack)
  - [Getting started](#getting-started)
  - [Scripts](#scripts)
  - [Project layout](#project-layout)
  - [How it works](#how-it-works)
  - [Testing](#testing)
  - [Building installers](#building-installers)
  - [Releasing a new version](#releasing-a-new-version)

---

## Download and install

Get the latest installer from the
[Releases page](https://github.com/josephlilleberg/boulder-estates-dining/releases/latest).

| Computer | File | Install |
| --- | --- | --- |
| Windows | `…_x64-setup.exe` | Double-click it and follow the steps. Installs for your user only, so no administrator password is needed. |
| Mac (M1 or later) | `…_aarch64.dmg` | Open it and drag **Boulder Estates Dining** onto **Applications**. |

The installers aren't code-signed, so the first launch shows a warning:

- **Windows:** "Windows protected your PC" → click **More info**, then **Run anyway**.
- **Mac:** the app is blocked the first time. Go to **System Settings → Privacy & Security**,
  scroll down, click **Open Anyway**, and confirm.

You only do this once per installed version.

## First run

The app ships with **no residents**. Resident data is never included in the app or this
repository. There are three ways to get residents in:

1. **Settings → Import residents → Choose file…** loads residents, their meals, drinks,
   extras and seats from your residents file (`.json`). This works once, in an empty app.
2. **Settings → Backups → Restore a backup** copies everything from another computer: take
   a backup file from that computer's backups folder and restore it here.
3. **Residents → + Add** enters residents by hand.

The rooms and tables for Boulder Estates' three sections come built in.

## Using the app

The top bar runs in shift order: **Seating · Residents · Meal Plan**, then, after a divider, **More** for Events and
Settings, used now and then (the button takes the name of the one you're on; the Room Designer
opens from Settings). When an event is coming up within a week, **Events · Dec 24** is a tab of
its own after the divider (and Settings stands on its own) until the day has passed. Seating has the **meal** picker (Breakfast, Dinner, Supper) next
to their title. The bar fits on one line on a laptop; on narrower windows the
screen names shrink to icons (hover for the name).

**Shortcuts:** Ctrl+Z (⌘Z on Mac) undoes the last change, Ctrl+P opens Seating's Print window, and Ctrl+F
jumps to resident search. Big changes (deleting or archiving a resident, closing a section,
deleting a table) show a pop-up with an **Undo** button.

### Seating

Pick the meal, then one of two modes: **Edit** (the map, where you seat and move people) or
**Preview** (what's on the pages staff work from; nothing is edited there). The sections (or
sheets) are beside them, and both modes share the section, so a mistake seen on Section 2's beverages
is fixed on Section 2's map. One **Print…** covers every meal.

**Edit**: a map of the dining room, one button per open section (none at a meal with just one),
with the seated and empty-seat counts in the Not seated card. The map, the Room Designer and the
sheet previews scale to fit the window, so nothing needs scrolling.

- Click a **+** on an empty seat to seat someone. The picker lists who's not seated yet.
- Drag a name onto another seat to move them. Drop it on someone else to swap.
- **Move for now** (in Seat details) seats someone somewhere else temporarily. They show on a light
  blue seat there, and their own seat stays theirs: it shows their name greyed ("held"), and no one else can be
  seated in it. **Back to own seat** ends it, **Keep this seat** makes the new seat theirs (letting the
  old one go), and **Move again** moves them somewhere else for now. Sheets show them where they sit
  for now; their own seat prints empty.
- Click a name to see **Seat details**: their drinks for this meal, chair and notes.
- **Not seated** lists who's coming but has no seat. Drag a name onto a seat, or click it
  and then a seat.

**Preview**: **Setup** (the whole room), then the beverages: one page at Breakfast, one per
section at Dinner. Supper has a single page for both.

- A day (beverages only): today (the default) or one of the next six days. Anyone not here
  that day prints as an empty seat; the day prints top right. The Setup sheet is for every day.
- Each sheet's drawing is shown in the same frame as the map, with its title, dates, key and notes
  beside it, and an **Edit** button that opens the same section's seats. **Print…** shows the pages themselves, exactly as they print.

**Print…** opens the Print window: every meal's setup and beverage sheets, then its **Seating changes**
(the dining room's change log: every seat, move, swap, clear and temporary move from the last 7 days,
newest first, on landscape Letter), grouped under Breakfast, Dinner and
  Supper, each with a tick box (the meal on screen starts with its sheets ticked; tick Seating changes to add it; a meal's heading ticks or
  unticks all of it, and All / None covers every meal) and a large preview of the one you click (‹ › to step through; an unticked page shows faded).
  **Print** hands the ticked pages to the system print dialog, which also saves as PDF. The setup
  sheet prints on 11×17 and the others on Letter, so the app opens one print dialog per paper
  size. The Meal Plan's Print and an event's Cancellations & additions, Resident sheet and Setup & beverage sheets open the same window.

The everyday seating map isn't printed. The setup sheet leaves off anyone gone until further notice
(their seat prints empty) and marks part-timers with the days they come. Every sheet keeps its drawing at least 0.3" from the left and right edges (and the 11 × 17 setup
sheets ¼" or more from the bottom): most office printers can't print closer, and Windows prints at
actual size, so anything nearer the edge is clipped. If page numbers, a date or a web address print
in the corners, untick **Headers and footers** under **More settings** in the Windows print dialog
(it remembers the choice).

### Residents

**Print…** (beside + Add) prints preferences forms on Letter to fill in by hand: a **Blank form**, or one with a
resident's name and apt # at the top (the resident open on screen starts ticked). Each has name and apt #, meals attended,
chair, diabetic diet, drinks by meal (two drinks and a coffee or tea, with the cups and every drink
served listed), extras by meal (tick, how many, which kind) and lines for allergies and notes; nothing else is filled in.

The list (sortable by last or first name, searchable) and each resident's card. The card's own
meal tabs (each showing On or Off) pick the meal, so the top bar's meal picker isn't shown here.

- **Name:** first, last and an optional **nickname**. The nickname is what shows on the
  seating map and server sheets ("Bobby F."). Names typed in lowercase are capitalized,
  and the same first and last name can't be added twice (archived residents included). **+ Add** starts
  with no meals ticked.
- **Meal plan:** a switch per meal (Breakfast, Dinner, Supper). On the plan is what makes them
  come and lets them be seated; off it, their seat at that meal is freed.
- **Status:** **Active** (the default), **Here certain days** (pick the days they come) or **Gone
  until further notice** (long or unknown absences, like winter). Gone residents keep their seats
  and can still be seated: Seating shows them in a dashed box and the lists tag them "Gone" (or
  "Here M–F"). The Setup sheet, reused every day, leaves gone residents off (their seat prints empty)
  and marks part-timers with a blue **Here M–F** chip; the Server sheets, for one day, print the seat empty on days they're not
  here; they're left off new event guest lists for those days; the meal plan sheet says GONE.
  Archive is still for good.
- **About** (allergies & notes, **Apt #**, **Family**), **Dining** (meal plan, status, chair: Arm chair, Armless
  chair or No chair, **Diabetic diet**, which highlights them on the meal plan sheet) and **Events**
  (**Keeps their seat**) group the settings that hold at every meal.
- **Family:** link residents who are related with **+ Add family**. The link shows on each person's page
  (click a name to open it, × to unlink), and linking a third person makes one family of all three. At events,
  family on the same guest list are relatives automatically: in new events, when one of them is added
  later, and in today's and upcoming events when you link or unlink them. Past events don't change.
- **Per meal:**
  - Where they sit.
  - Up to **2 drinks**, picked by type first (Milk, Juice, Coffee, Tea), then the drink.
    Coffee is the default for anyone new to a meal: at Breakfast it's a **Coffee** switch
    that doesn't count toward the 2, and at Dinner and Supper it's their first drink.
  - Extras (napkins, jelly, fruit…). An extra with kinds can have a backup for when the
    kitchen is out of the first choice: "Banana, else Apple" or "…, else any kind" (no
    backup means nothing). Backups show only on the card, not on the sheets.
  - **Special water** (None / RO / Hot water) and portion (Full / Half).
- **Drinks** have a cup, and creamer for coffee. Coffee and tea always go in a mug; milk goes in a
  glass, juice glass or to-go cup (at Breakfast, Skim and 2% Milk can also go in a milk pitcher);
  juice in a glass, juice glass or to-go cup.
  A full glass or full to-go cup of juice counts as **2 drinks** (a juice glass or a half
  counts as 1), and adding the same juice again makes one full glass. **Extra glass** (one for water) is offered beside a drink in a glass,
  or beside two of the same juice poured into one glass. Only a glass or a to-go cup comes in
  Full or Half. Two halves of the
  same drink are **poured together**: two juice glasses become one glass, and two half to-go
  cups become one. The card says so, and the sheets follow.
- The **⋯** menu offers rename, **Archive** (hides them everywhere but keeps their details,
  and can be restored) and **Delete** (removes them; Undo brings them back).

### Meal Plan

The weekly meal plan sheet, after the paper one, to print and mark by hand. It lists everyone on
the plan for at least one meal (last name A–Z, 28 to a Letter page), with their Apt # and a
yellow name if they're on a diabetic diet. Each day, Sunday to Saturday, has a box for Breakfast,
a wide one for Dinner and one for Supper: shaded and empty where they're on the plan, * where
they aren't. The header has the month, the week and the legend of codes (✓ eaten, C canceled,
S.T. sick tray, N.N. nursing notified, SL sack lunch, RT room tray). **‹ ›** changes the week,
and **Print** opens the print dialog. Who's on the plan is set on each resident's card.

### Events

Thanksgiving, Christmas and the like, each with its own guest list and seating. The guest list
starts with everyone who usually comes to that meal (not away or gone). Someone new to the meal
afterwards (a new resident, someone who starts coming, back from away, or restored) joins every
event for that meal, whatever its date; someone who stops coming stays on until cancelled.
**Cancelled** (left) and **Additions** (right) each have a search: type a name and click its row,
or press Enter when only one name matches (matches float over the list); × on a cancelled name
puts them back. Picking a name in the Additions search puts them on that list with no guests (set them
there), each row showing the party's **Total** (resident plus guests). **+ Relative** on an Additions row adds a
family member there too, grouped with a family total; on the **Seating** tab, a selected
resident's **Relatives** does the same. Residents linked as **Family** on their page are already
relatives here; linking or unlinking on the event changes only that event. **Arrange** seats each family at one table (a family
bigger than the biggest table is seated as separate parties). Drag the dots at the left of a name to put
**Cancelled** or **Additions** in any order (a family moves together; drag within it to reorder the
family); the printed **Cancellations & additions** uses the same order, anyone added later goes to the
bottom, and **Sort A–Z** puts a list back. Arrange keeps everyone in their own
seat, else their own table, else their own section. When guests make a table too full, the party with
guests moves (to an empty table if there is one) and the tablemates stay. If no table has room for a
party, residents sitting on their own give up a table big enough (moving together if a table has room
for them all) rather than the party being squeezed in. A party sits side by side with the host in the
middle and guests either side, around the host's own seat when they stay at their table, and on the map
each guest's seat shows **+1** (a second one **+2**) beside their resident's name, on the side away from the table, in italics on a tinted seat beside them. A table switched to **Seat last** in the Room
Designer (it shows SEAT LAST on the seating maps) gets nobody moved or added to it while any other table
has room; those whose own seat is there keep it. A table switched to **Closed** (greyed, CLOSED on the maps)
gets nobody at all, except someone placed there by hand, and those whose seat is there move within their section.
A resident switched to **Keeps their seat** (on their card) is never moved to make room or to combine
tables; their tablemates move instead, and only a closed table moves them.
Someone who moves joins other residents rather than another family. A table cancellations leave a third full or less (1 of 4, 2 of 6)
joins residents nearby, in its section first, choosing whatever fills a table best (2 + 2 at a 4-top);
someone who usually sits alone stays put, and half-empty tables are left as they are. The header shows **Total for meal** (residents coming
plus guests) and **Total cancellations**, with two pop-ups that print: **Cancellations & additions** (who's
cancelled and who's added) and **Resident sheet** (everyone coming, A–Z, with guests and totals).
**Setup & beverage sheets** (once seats are arranged) prints the meal's everyday setup and beverage sheets
from the event's seats: residents with their own chair and drinks, each guest as "+ Kim A." with blank
drinks. People in extra places past a table's seats aren't on the sheets; the window says how many.
On the **Seating** tab, **Print…** prints the seating map itself, one landscape Letter page per
section, with names at every seat (each guest as **+1** on a tinted seat beside their resident) and anyone in extra places listed under it.

### Room Designer

The room layout used by every screen and sheet. Open it from **Settings → Room layout**;
**← Settings** goes back.

- Add tables (round seats 4, rectangle seats 6), and duplicate, move, rotate or delete them.
- **Even out spacing** tidies rows.
- Deleting a table frees its seats at every meal, in one undoable step.

### Settings

- **Drinks, cups & extras:**
  - Add or rename drinks, set the short name printed on beverage sheets, and pick pill colours.
  - Add cups.
  - Edit the "Add an extra" list, and drag it into order (setup sheets list extras in this order).
  - Renaming a drink updates every resident who has it. Anything still in use can't be removed.
- **Meals & sections:** which tables each meal uses, in plain words ("Sections 1, 2 and 3",
  "Section 2's tables, named 'Section 1'"). Open or close each section's tables per meal, and rename them.
  Closing a section sends its seated residents back to waiting, as one undoable step.
- **Room layout:** opens the Room Designer.
- **Backups:** change the folder, or restore a backup. If the folder can't be written (on a Mac, the app may need permission for Documents again after an update), the app still opens, saves the day's backup in its own folder instead, and says so here with how to allow access.

### Undo

**Undo** (top right) steps back through every change made since the app was opened. The
label shows what it will undo. The history is cleared when the app closes or after a restore.

## Printed sheets

| Sheet | Paper | For | Shows |
| --- | --- | --- | --- |
| **Setup** | 11×17 | Setting the tables | Every section on one page. At each seat, what's added to the usual setting (a glass and a coffee mug): **+Glass**, **+Juice**, **+To-Go**, **+Pitcher** (milk pitcher or hot water), one above the other with the drinkware nearest the table on every side, then the resident's **extras** in one yellow box outside them, one per line, always in the order of the Extras list in Settings (drag it into order there; it starts Napkins, Soup Spoon, Butter, Jelly, Brown Sugar, Fruit), at full size; an extra with kinds shows its name and count with the kind bulleted underneath (Jelly ×2 / • Grape; a backup like “else Strawberry” stays on the resident card and isn't printed), fruit is just its kind (Banana), a bowl reads by its kind on one line (Cereal Bowl), and a line too long for the box carries on, indented (a count like ×2 stays with its word); the lines share a left edge and sit centred in the box. Every chip and box on a sheet is the same width (as wide as the sheet's longest line needs, 72–110 px) and the same type size, so each seat's stack lines up. The usual glass holds the first drink in a glass, or else RO water / the water glass. A seat with no coffee or tea gets a red dot on the table: take the mug away. On the table edge at each seat (bent along the edge on a round table), one length for every chair: a thin dark grey bar for an arm chair, light grey **Armless** (dark outline) for an armless chair, red **No chair** (take the chair away). The two word marks have softly rounded corners rather than round ends, so the words get the mark's whole length. Red is the only colour on the edge, and the words mean there's nothing to learn. Tables where anyone takes creamer are tinted. The key under the drawing reads as short instructions in three groups: **Chairs** (Arm chair, Armless chair, Remove chair), **Table** (Remove mug, Add creamer tray) and **Place setting** (+Glass: Add drinkware, +Extra: Add extras), every sample pill one size. Chips that crowd each other slide apart, judged by their shapes as drawn (so a table set at an angle keeps each seat's chips by its seat), and never back onto the chair marks. Tables slide apart sideways so neighbouring chips keep a clear gap; each section gets the width it needs. When the page has room to spare, everything (tables, chips and chair marks) is drawn up to 1.6× larger to fill it. A very full sheet is drawn smaller, with its rows spread down the page's whole height; tables always stay lined up in their rows (crowded neighbours only ever slide sideways). At **Breakfast** (one section) the setup sheet follows its server sheet's layout: the same tables in the same arrangement, spread across the full width of the 11 × 17 page, and like a server sheet drawn up to 1.6× larger (tables, chips and words) when the room has space to spare, always to the room's true scale. |
| **Beverages** (the server sheet below) | Letter, one per section | Pouring drinks | Every seat keeps room for a name and two drinks, whether anyone sits there or not, so a sheet's proportions and size come from the room alone and never change with who's seated or what they drink: the stress tests show every table exactly where it always is (a table by the wall sits far enough in for them). At Breakfast, where the server and setup sheets share a layout, each seat also keeps room for two drink chips (+Glass, +Juice) and its chips are always a seat wide, so drinks never move anything there either. Tables in different rows only ever move apart up and down, so a table stays in the column of the one above it (Section 3's Table 4 stays under Table 2, even beside the angled Table 7, at the cost of that sheet being drawn a little smaller); tables in the same row slide apart sideways. The drawing has the whole page under the header; a section whose room has space to spare is drawn up to 1.6× larger (tables, names and drinks alike), and the tables keep their arrangement. Each resident's name with a pill for everything the server fills, all one width and always in the same order from the name: milk, juice, tea, other drinks (short names from Settings: Orange, Apple, Cranberry…), RO water is a small aqua **RO** pill (bent along the edge on a round table) on the table under the resident's name (it's rare, so the labels keep room for just two drinks). Hot water isn't on the server sheet: it comes in a pitcher, which the setup sheet adds. A dark band under each pill names what it goes in (GLASS, JUICE GLASS, TO-GO, PITCHER); tea's band says which tea instead (CHAMOMILE, BLACK, GREEN), since a mug isn't filled by the server. Half a glass or cup shows in the band: **½ GLASS**. Two of the same juice are poured together: one pill (Cranberry) with the cup it goes in (GLASS). Tables spread apart by what's actually at each seat, keeping a clear gap; a section too full for that is drawn smaller, every label by the same amount. |
| **Setup & beverages** | 11×17, Supper only | Setting and pouring | Supper's one page, in place of its setup and server sheets. At each seat, from the table outward: the name, the drink pills (as on the server sheet), then the extras chips. Each drink pill names its cup on its band (no +Glass / +Juice chips); an extra glass for water is a **Water** pill. A red dot on the table means no mug. Chair pills on the table edge, the creamer tint, the key and the notes are all on it. Like a server sheet, a room with space to spare is drawn up to 1.6× larger, always to the room's true scale (a long notes list can take some of that back). |

Each page's top right shows when anything on the sheets last changed (“Updated Nov 22, 2026”): any change to seating, residents or settings, or importing or restoring data; holiday events don't count, and Undo puts the old date back. There's no footer, so the drawing gets that room.

## Your data, backups and privacy

| | Mac | Windows |
| --- | --- | --- |
| Database | `~/Library/Application Support/com.boulderestates.dining/dining.sqlite3` | `%APPDATA%\com.boulderestates.dining\dining.sqlite3` |
| Daily backups | `~/Documents/Boulder Estates Backups` | `Documents\Boulder Estates Backups` |

- A backup is saved **every day** and kept for **30 days**. Another is saved before the app
  upgrades its database.
- **Restore a backup** checks the file first: it must be a sound dining-app database, and
  not from a newer version. It also saves the current data as "Before a restore", so a
  restore can itself be undone.
- Each computer keeps its own data. Nothing syncs, and nothing is sent anywhere. The app
  only goes online to check GitHub for updates.
- Installing, updating or uninstalling the app leaves the data and backups in place.
  The Windows uninstaller asks before it deletes app data, and it never touches the
  backups folder.

## Updates

The app looks for a newer version when it opens and every 4 hours while it's open. When
one is published, the top bar shows **Update to x.y.z**, and the menu item changes to match.
Clicking it downloads the update, installs it and restarts the app. Your data is kept.

You can also check at any time:

- **Mac:** Boulder Estates Dining menu → **Check for Updates…** (**About** shows the version)
- **Windows:** **File → Check for Updates…** (**About** is there too)

Updates are cryptographically signed. The app only installs updates signed with this
project's key. Versions before 0.1.2 can't update themselves, so install 0.1.2 or later by
hand once.

---

## For developers

### Tech stack

| Layer | Choice |
| --- | --- |
| Desktop shell | [Tauri 2](https://tauri.app) (Rust) |
| UI | React 18 + TypeScript (strict), Vite |
| Database | SQLite through our own `rusqlite` commands (see [Why not tauri-plugin-sql](#why-not-tauri-plugin-sql)) |
| Browser dev / tests | [sql.js](https://sql.js.org) (SQLite compiled to WebAssembly) |
| Tests | Vitest (TypeScript), `cargo test` (Rust) |
| Installers | NSIS (Windows), `.app` + `.dmg` (Mac) |
| Updates | `tauri-plugin-updater`, served from GitHub Releases |

### Getting started

Requirements: **Node.js 20+** and **Rust** (via [rustup](https://rustup.rs)).

```bash
git clone https://github.com/josephlilleberg/boulder-estates-dining.git
cd boulder-estates-dining
npm ci
```

Run it in a browser (fast UI work; the data lives in the browser's localStorage):

```bash
npm run dev
```

Run it as the real desktop app:

```bash
npm run app:dev
```

To work with realistic data in the browser, import `src/test/fixture-residents.json` (85
made-up residents) in Settings → Import residents.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server in the browser (sql.js database in localStorage) |
| `npm run app:dev` | Desktop app in development mode |
| `npm run test-app` | The **test app**: the desktop app run from the source, updating live as the code changes. Its own data and backups (`com.boulderestates.dining.test`), never the real app's; no updates; marked TEST APP |
| `npm run test-app:copy` | Copy the real app's data into the test app (read-only on the real data; close the test app first) |
| `npm test` | All TypeScript tests (Vitest) |
| `npm run test:rust` | Rust tests (database commands, backup and restore) |
| `npm run typecheck` | `tsc` with strict settings |
| `npm run build` | Type-check and build the web bundle into `dist/` |
| `npm run build:mac` | Apple Silicon `.app` and `.dmg` |
| `npm run build:win` | Windows `setup.exe`, cross-compiled on the Mac |
| `npm run release -- "notes"` | Test, build both installers, and publish a GitHub release with update files |

### Project layout

```
src/
  db/            SQLite access: schema + migrations, the Tauri and sql.js drivers,
                 repo (rows → domain objects), resident import
  domain/        Pure model and rules: types, sites/meals, room geometry, labels, palette
  state/         Store (load, save, undo), actions per area, backups, updates
  screens/       One folder per screen: seating, residents, designer, events, mealplan, settings
  sheets/        Sheet geometry and rendering shared by View, Print preview and paper
  shell/         Top bar, meal strip, native menu bar
  ui/            Small shared components (dialogs, switches)
  styles/        Design tokens and screen styles
  test/          Test fixture (made-up residents) and seeding helper
src-tauri/
  src/db.rs      SQLite commands: select, batch (one transaction), backup, list, restore
  src/lib.rs     App setup and plugins
  tauri.conf.json, capabilities/, icons/
scripts/
  release.mjs    Build + sign + publish a release
docs/
  INSTALLERS.md  Build, install and release details
```

### How it works

**One way to change data.** Every edit is an action, `(data) => Op[]`, built from three
operations: `put`, `patch` and `del`. `Store.change(label, action)` does the rest:

1. Computes the inverse of each op from the rows as they are just before it.
2. Runs all the ops in **one SQLite transaction**.
3. Reloads the data, and pushes the inverse onto the undo stack.

That gives generic, exact undo for every feature. A change either saves completely or not
at all.

**Pure rules, thin screens.** Sheet layout (label placement, spacing, rows), setup-sheet
rules, drink pills and seating geometry are plain functions in `src/sheets` and
`src/domain`. They're unit-tested without a browser, and View, the Print preview and the
printed page all render from the same output.

**Schema migrations.** `src/db/schema.ts` holds the DDL and a numbered `MIGRATIONS` record.
On startup the app backs up first, then upgrades older databases, including restored
backups, in one transaction. It refuses databases from a newer version.

**No resident data in code.** A new database contains the catalog (drinks, cups, extras),
rooms and tables, and nothing else. Residents arrive through `importResidents`, which
validates the file and only runs on an empty database. Tests use made-up residents.

#### Why not tauri-plugin-sql

The plugin's connection pool can split `BEGIN` and `COMMIT` across connections, which
breaks the one-transaction-per-change guarantee. `src-tauri/src/db.rs` keeps one
connection behind a mutex and exposes a `db_batch` command that runs a list of statements
atomically.

### Testing

```bash
npm test
```

```bash
npm run test:rust
```

The TypeScript suite covers:

- Every resident edit: it survives a restart and undoes exactly.
- Settings actions.
- Seating and table geometry.
- Setup-sheet rules.
- **Server-sheet spacing:** a stress test puts two drinks at every seat and checks for
  zero label overlaps and nothing off the page, for every meal and section.
- Migrations.
- Resident import and validation.

The Rust tests cover:

- Atomic batches (all or nothing).
- Daily backups, and pruning that only touches the app's own files.
- Restore, including the safety copy and refusing foreign or newer databases.

### Building installers

Both installers build on the Mac. One-time setup for the Windows cross-compile:

```bash
brew install nsis llvm lld
```

```bash
rustup target add x86_64-pc-windows-msvc
```

```bash
cargo install --locked cargo-xwin
```

Then run `npm run build:mac` or `npm run build:win`. Both scripts read the updater signing
key from `~/.tauri/boulder-estates-dining.key`. See [docs/INSTALLERS.md](docs/INSTALLERS.md)
for building on a Windows PC instead, and for known quirks: NSIS needs a UTF-8 locale, and
the `LNK4099` linker warnings are harmless.

### Releasing a new version

1. Bump the version in `package.json`, `src-tauri/tauri.conf.json` and
   `src-tauri/Cargo.toml`.
2. Commit and push.
3. Publish:

   ```bash
   npm run release -- "What changed, in a sentence or two"
   ```

The script refuses to run if:

- the tree isn't clean or isn't pushed,
- the versions don't match,
- the tag already exists, or
- any resident name from the local private data file shows up in the built bundle.

Otherwise it runs the tests, builds both installers, signs the update bundles, writes
`latest.json` and publishes the GitHub release. Installed apps then offer the update.

> **Keep a backup of `~/.tauri/boulder-estates-dining.key`.** Installed apps only accept
> updates signed with it. If it's lost, every computer has to install the next version by
> hand.

### Privacy rules for contributors

- Never commit resident data. `src/db/seed/legacy-be.json`, the design mockup and the
  original brief are git-ignored for that reason.
- Use `src/test/fixture-residents.json` (made-up names) for tests and demos.
- The release script checks the built bundle for real names whenever the private data file
  is present locally.
