# Study Cafe Finder HK (COMP3810SEF Group Project)

## 1. Project info

Study Cafe Finder HK helps students in Hong Kong find a café that works for studying. Every café lists its Wi-Fi, power sockets, noise level, price, opening hours, seats and district. Students can search, read and write reviews, and save favourites. Developers add and manage their own cafés and moderate the reviews on them.

Built with Express, MongoDB (official driver), EJS and cookie-session. There is also a RESTful API for cafés.

## 2. Group info

**Group no. 87**

Lok Kai Chun | 13877806 | Backend Lead: Server wiring, sessions, middleware, startup, REST API routes
MOHAMED IMRAN Mohamed Maheen | 13766356 | Backend Developer: Database layer, validation, aggregation, password hashing, search filters, HK data

Limbu Yunchho | 13880269 | UI/ styling: Full stylesheet, responsive breakpoints, region→district filter
Rohan Roka | 13511636 | Ui/styling: Shared nav, footer, café form, district dropdown, end-to-end testing

Albin Gurung | 13872558 | Frontend Developer: Café cards, detail page, forms, filter UI, pagination
Lam Chun Hei | 13873912 | Frontend Developer: Login, sign-up, moderation table, dashboard



## 3. Project file intro

## server.js

This is the file that actually runs. It connects to MongoDB, sets up the models and indexes, loads sample data if the database is empty, defines every route, and then starts listening for requests. It's long, but it follows a clear order: config → middleware → login → web pages → REST API → errors → start.

**app.set('view engine', 'ejs')**; tells Express to look in `views/` for `.ejs` files when a route calls `res.render(...)`.

**app.use(express.static('public'))**; makes the `public/` folder available to the browser, so `/style.css` and `/app.js` work.

**app.use(express.urlencoded()) and express.json()** :these read form submissions and JSON request bodies into `req.body`, so routes can access things like `req.body.name` or `req.body.rating`.

**app.use(session(...))**: sets up login sessions. After a user logs in, `req.session.username` and `req.session.role` stick around across requests, so the app remembers who they are. The cookie is signed with a secret so nobody can fake it.

**The `res.locals` middleware**: every view gets some shared data for free: the logged-in user, their role, the current URL, the config lists (regions, sockets, noise, price), and helper functions like `stars()` and `isOpen()`. That's why templates can call `stars(cafe.ratingAvg)` without the route passing it in every time.

**requireRole('developer')**: a guard that blocks routes like `/create`, `/edit`, `/delete`, and `/stats` unless the logged-in user is a developer. The views also hide those buttons, but this is what actually stops people — you never rely on the UI for security.

**safeBack(url)**: checks that a "go back" URL is a local path before redirecting. Stops attackers from using the app to bounce users to an external phishing site.

**ownCafe(req, id)** : loads a café but returns it only if the logged-in developer owns it. Every developer action uses this, so one developer can never edit or delete another developer's cafés.

**The startup block at the bottom** connects to MongoDB, runs `init()` on each model (which creates indexes and the demo accounts), gives any ownerless cafés to the demo developer.


## package.json

This is the project's ID card. It says what the project is called, what version it's on, what Node version it needs, and which packages must be installed. Anyone who downloads the project can just run `npm install` and `npm start` and it works.

**"scripts": { "start": "node server.js" }**; this is the shortcut. Instead of typing `node server.js`, you type `npm start`. Cloud platforms also read this line to know how to launch the app.

**"dependencies"**; the four packages the app can't run without: `express` (the web framework), `mongodb` (talks to the database), `ejs` (renders the HTML templates), and `cookie-session` (keeps users logged in). `npm install` downloads these into `node_modules/`, which is why that folder is never committed to git — it can always be rebuilt from this list.

**"engines"**; just says "needs Node 18 or newer." Stops the app from being deployed on an old server and failing mysteriously.

# Public Folder

The **public/** folder holds static assets: files served directly to the browser without any server-side processing. Express serves it with `express.static('public')`, so `public/style.css` becomes `/style.css` and `public/app.js` becomes `/app.js`. These are the CSS and client-side JavaScript that the EJS templates link to in `head.ejs`.



## app.js

Client-side JavaScript that runs in the browser: it handles interactive behaviour after the page loads. Currently it makes the search form smarter: choosing a region hides districts that don't belong to that region.

**DOMContentLoaded event**: waits until the HTML is fully parsed before running, so the script can safely find `#region` and `#district` elements. If either element is missing (e.g. on a page without the search form), it returns early and does nothing.

**apply() function**: reads the selected region, then loops over every `<optgroup>` in the district dropdown: groups whose label doesn't match the chosen region are hidden and disabled. It also clears the district selection if the currently selected district belongs to a different region, preventing an invalid combination from being submitted.

**region.addEventListener('change', apply)**: re-runs `apply()` every time the region dropdown changes, so the district list updates immediately without a page reload.



## style.css

The single stylesheet for the entire app; defines colours, layout, components, and responsive breakpoints. It uses CSS custom properties (`:root` variables) so the brand colour, spacing, and status colours are defined once and reused everywhere.

**:root variables**: `--brand: #17695f`, `--danger`, `--ok`, `--star`, `--radius`, etc. Change one variable and every button, badge, and border updates consistently.

**Layout grids**:.cafes { grid-template-columns: repeat(3, 1fr); }` lays out café cards in three columns; `.facts` uses four columns for café detail facts; `.review-layout` uses a 280px sidebar plus flexible main area.

**Component classes**:`.btn-primary`, `.btn-ghost`, `.btn-danger` for buttons; `.badge.developer` / `.badge.student` / `.badge.hidden` for role and status labels; `.tag.good` / `.tag.off` / `.tag.noise-quiet` for study-feature tags; `.bar span` for the rating and dashboard progress bars.

**Role-card interaction**: `.roles input:checked + .role-card { border-color: var(--brand); background: var(--brand-soft); }` highlights the selected role card on login/register using the CSS sibling selector, with no JavaScript needed.

**Hint visibility**; `#r-student:checked ~ .hint-student, #r-dev:checked ~ .hint-dev { display: block; }` shows the relevant demo-account hint only when that role is selected.

**Responsive breakpoints**: `@media (max-width: 900px)` drops café cards to two columns and stacks the review layout; `@media (max-width: 620px)` drops to one column and collapses the filter grid to two columns, keeping the app usable on phones.

## How it fits with the rest of the project

- **`views/partials/head.ejs`** links to `/style.css` and `/app.js`: those URLs map directly to `public/style.css` and `public/app.js` via `express.static`.
- **Separation of concerns**; the EJS templates produce the HTML structure; `style.css` controls appearance; `app.js` adds progressive enhancement (the search form still works without JavaScript, just without the district filtering).


# Views Folder

The presentation layer EJS templates that turn data from the models into the HTML the user sees. Each page template includes shared partials for the head, foot, and form, and all use `<%= %>` to display data safely.





**admin-reviews.ejs**: The developer's moderation table listing every review with café name, student, rating, comment, date, and status, plus Show/Hide and Delete buttons.
- `stars(r.rating)`: a helper that converts a numeric rating into star characters for display.
- The Hide/Show form flips `status` between `visible` and `hidden` and sends the current page as `back` so the developer returns to the same view.

**create.ejs**: The "Add a café" page, which simply includes the shared `form` partial with the create action and an empty café object.
- `include('partials/form', { action: '/create', submitLabel: 'Create café', cafe, error })`: reuses one form template for both create and edit, passing only the action and label that differ.

**details.ejs**: The café detail page showing facts, opening status, favourite button, rating summary with a 5→1 star distribution, a review form for students, and the list of reviews with moderation controls.
- `isOpen(cafe)`: a helper that checks the café's opening minutes against the current Hong Kong time to show "Open now" or "Closed now".
- `Math.round((dist[s] || 0) / cafe.ratingCount * 100)`: calculates the width percentage for each rating-bar row.
- The write-review form pre-selects the student's existing rating and comment (`own.rating === n ? 'selected' : ''`) so editing feels natural.

**edit.ejs**: The "Edit café" page, which includes the same shared form partial as `create.ejs` but with the `/update` action, the existing café data, and a "Save changes" label.
- `cafe.name` in the heading: confirms which café is being edited, since the form itself is shared.

**info.ejs**: A generic message page showing either a success or error alert and a "Back to cafés" button.
- `<%= kind === 'error' ? 'alert-error' : 'alert-ok' %>`: picks the CSS class based on the `kind` variable the controller passes in.

**list.ejs**: The main search/browse page with a filter form (keyword, district, seats, Wi-Fi, sockets, noise, rating, open-at, sort, order), a grid of café cards, and pagination.
- `pageUrl(result.page - 1)`: a helper that builds the previous/next page link while preserving the current filters.
- `myFavs.has(String(c._id))`: checks a Set of the student's favourite IDs to decide whether the heart is filled.
- `SOCKETS[c.sockets]` / `NOISE[c.noise]`: looks up human-readable labels from the config maps imported into the template's scope.

**login.ejs**: The login page with a role picker (student or developer radio cards), username/password fields, and demo-account hints.
- `<%= chosen === 'student' ? 'checked' : '' %>`: keeps the user's chosen role selected after a failed login attempt.
- `error` is displayed in an alert box only when the controller passes one.

**register.ejs**:  The sign-up page with the same role picker plus username, password, and confirm-password fields, and inline hints about the rules.
- `value="<%= form.name || '' %>"`: repopulates the username field after a validation error so the user doesn't retype it.
- `minlength="6"` on the password inputs mirrors the server-side rule in `user.js`.

**stats.ejs**: The developer dashboard showing KPI cards, a ranking table of cafés by average rating, cafés by region, study-feature distributions (sockets, noise, price, Wi-Fi), and a by-district table.
- `dist(rows, labels)`: a local helper that maps aggregation rows to `{ label, n }`, optionally translating keys via the config label maps.
- `Math.max(1, ...overview.byRegion.map(r => r.cafes))`: finds the largest bar value so each bar's width is scaled proportionally.
- `'$'.repeat(x.label)`:  turns a numeric price range (1–3) into `$`, `$$`, or `$$$` for display.



## Partials (reusable pieces)

**partials/head.ejs**: The top of every page: doctype, `<head>` with title and CSS/JS links, the top navigation bar (different links per role), the user/logout area, and the opening `<main>` tag.
- `page === 'list' ? 'active' : ''`:  highlights the current nav link based on the `page` variable the controller passes.
- `role === 'developer'` / `role === 'student'`conditionally shows developer-only or student-only nav items.

**partials/foot.ejs**:  Closes the page: the footer line, `</body>`, and `</html>`.
- It's the matching closing half of `head.ejs` every page template wraps its content between these two includes.

**partials/form.ejs** : The shared café create/edit form with sections for basics (name, district, seats, address, phone, description) and study features (Wi-Fi, sockets, noise, price, opening hours).
- `<% if (cafe._id) { %>`:  adds a hidden `_id` field only when editing, so the same form works for both create and update.
- `cafe.seats ?? ''`:  uses the nullish coalescing operator so a seat count of `0` still displays (unlike `|| ''`).
- `String(cafe.priceRange) === k`: casts the stored number to a string so it matches the `<option>` value when pre-selecting.

**partials/districtOptions.ejs** : Renders the 18 districts as `<optgroup>`s grouped by region, optionally pre-selecting one.
- `Object.keys(REGIONS)`: iterates the region names from `config/hk.js`.
- `selected === d ? 'selected' : ''` : marks the matching district as selected, so the same partial serves both the filter form and the café form.


## Partials (reusable pieces)

**partials/head.ejs**: The top of every page: doctype, `<head>` with title and CSS/JS links, the top navigation bar (different links per role), the user/logout area, and the opening `<main>` tag.
- page === 'list' ? 'active' : '': highlights the current nav link based on the `page` variable the controller passes.
- role === 'developer'` / `role === 'student': conditionally shows developer-only or student-only nav items.

**partials/foot.ejs**: Closes the page: the footer line, `</body>`, and `</html>`.
- It's the matching closing half of `head.ejs: every page template wraps its content between these two includes.

**partials/form.ejs**: The shared café create/edit form with sections for basics (name, district, seats, address, phone, description) and study features (Wi-Fi, sockets, noise, price, opening hours).
- `<% if (cafe._id) { %>`; adds a hidden `_id` field only when editing, so the same form works for both create and update.
- `cafe.seats ?? ''`; uses the nullish coalescing operator so a seat count of `0` still displays (unlike `|| ''`).
- String(cafe.priceRange) === k: casts the stored number to a string so it matches the `<option>` value when pre-selecting.

**partials/districtOptions.ejs**; Renders the 18 districts as `<optgroup>`s grouped by region, optionally pre-selecting one.
- Object.keys(REGIONS); iterates the region names from `config/hk.js`.
- selected === d ? 'selected' : ''; marks the matching district as selected, so the same partial serves both the filter form and the café form.

# Models Folder

The data layer of the app — each file defines one "thing" the app stores, how it's validated, and the query functions the rest of the app calls.


## user.js

Stores user accounts (username, role, salt, password hash) with passwords hashed via scrypt, never plain text and creates two demo accounts on first start. It owns all authentication security, so no route ever touches a password directly.

**verify(username, password)**: re-hashes the supplied password with the stored salt and compares it to the stored hash using a constant time comparison (`timingSafeEqual`) to prevent timing attacks.

**register(username, password, confirm, role)**: validates the username and password, checks the two passwords match, rejects taken usernames case-insensitively, and returns { error } or { user }, it never throws.



## review.js

Stores one review per student per café (enforced by a unique index), with a rating 1–5, a comment, and a moderation status. It also computes rating averages and distributions via MongoDB aggregation.

**averageFor(cafeId)**: uses an aggregation pipeline ($match: visible reviews → $group by café → $avg/$sum) to compute the average rating and review count.

**save(cafeId, username, rating, comment)**: creates or edits the student's own review, keeps the existing moderation status when editing, then calls recompute  to keep the café's stored average in sync.

**setStatus(id, status)**: moderation: hides or shows a review (hidden reviews don't count toward the average) and recomputes the café's rating.



## favourite.js

A minimal join table between students and cafés one document per (username, cafeId) pair, enforced by a unique index. It does exactly one job: track which cafés a student has favourited.

**toggle(username, cafeId)**: adds the favourite if missing, removes it if present, and returns `true` when the café is now a favourite.

**idsFor(username)** :returns the café IDs a student has favourited, used by the "my favourites" search filter.



## cafe.js

The main model defines cafés and ties together both config files (`hk.js` for districts, `options.js` for sockets/noise/price/time rules). It owns validation, search/filtering, and dashboard aggregations.

**validate(src, partial)**: cleans and validates café input, supports partial updates, derives region from district (never trusts the client), and handles opening hours including cafés that close after midnight.

**buildFilter(q, opts)**: turns the query string into a MongoDB filter (keyword, region, district, seats, Wi-Fi, sockets, noise, price, rating, "open now", favourites, owner), with `escapeRegex` to prevent regex injection.

**search(q, opts)**: applies the filter, sorting (whitelisted fields), and paging (limit clamped 1–100, page clamped to valid range), returning items plus total/page metadata.

**overview(owner)**: a `$facet` aggregation computing cafés by region, by district, and distributions by sockets, noise, price, and Wi-Fi for the developer dashboard.

# Config Folder

Shared reference data and rules used across the app. No secrets, no business logic.


## hk.js

Defines Hong Kong's three regions and their 18 districts as one list, so forms, search, and validation all use the same geography. It also exports a helper that finds a district's region. Change the list here and everything updates.

**regionOf(district)** : takes a district name and returns its region, or `null` if unrecognised.


## options.js

Holds allowed café attribute values (sockets, noise, price) as key-to-label maps, so the database stores short keys and the UI shows friendly text. It also contains the time rules for validation and the "open now" filter. Defined once, reused everywhere.

**hkNowMin()** : returns current Hong Kong time as minutes since midnight, regardless of server timezone.

**isOpenAt(cafe, m)** : checks if a café is open at minute `m`, including cafés that close after midnight.



## seed.js

Loads sample café and review data on first run so the database isn't empty. Names are fictional, districts are real. Delete this file (and its use in `server.js`) to start empty.

**load(Cafe, Review, owner)** : inserts each sample café and its reviews, skipping any that already exist so it's safe to re-run.


## 4. Operation guide

### Setup

```bash
export MONGO_URI='mongodb+srv://USER:PASSWORD@cluster.xxxxx.mongodb.net/'   # IN Line 26 in server.js file, Paste Your Mongo@cluster inside '...'
npm install
npm start          # http://localhost:8099
```

On the first start the app creates the two demo accounts. If the database is empty it also loads the sample cafés and reviews.

### Login and logout

1. Open `http://localhost:8099/login`.
2. Choose **Student** or **Developer** at the top of the form.
3. Type the username and password, then click **Log in**.
4. To log out, click **Log out** at the top right of any page.

Role | Demo login | What the role can do 

Student | `student` / `student` | Search and read all cafés. Write, edit and delete their own review. Save favourites. 

Developer | `developer` / `developer` | Add, edit and delete their own cafés. Hide, show or delete reviews on their own cafés. See a dashboard for their own cafés. 

Visitor (not logged in) | none | Search and read all cafés and reviews. Cannot create, edit, delete or review. 

To make a new account, go to `/register`, pick Student or Developer, choose a username (3 to 20 letters, numbers or `_`) and a password of at least 6 characters.

Every café belongs to the developer who added it. A developer only sees, edits, deletes and moderates their own cafés, and another developer's café answers "not found". The server checks the role on every create, update, delete and moderation route (403 for the wrong role, redirect to login for visitors). Hiding the buttons is only for looks.



**REST API: the full list**
The API is separate from the web pages. It speaks JSON in, JSON out, needs no login, and lives under /api/.... Because there's no login, the create endpoint takes an owner field in the body to say which developer owns the café (defaults to "developer").

Base URL: http://localhost:8099

#	What it does	Method	Path	Body / query
1	List / search cafés	GET	/api/cafe	query filters (see below)
2	Get one café by name	GET	/api/cafe/:name	—
3	Get a café's visible reviews	GET	/api/cafe/:name/reviews	—
4	Create a café	POST	/api/cafe/:name	JSON body
5	Update a café	PUT	/api/cafe/:name	JSON body, any subset of fields
6	Delete a café	DELETE	/api/cafe/:name	—
7	Average rating per café	GET	/api/stats/ratings	—
8	All allowed filter values	GET	/api/options	—
9	Regions → districts	GET	/api/districts	—
:name is the café's name in the URL, e.g. /api/cafe/Harbour%20Study%20Lounge (spaces become %20).

Filters for GET /api/cafe: keyword, region, district, minSeats, wifi=yes, sockets=some|many, noise=quiet|moderate, maxPrice=1-3, minRating, openNow=1, openAt=HH:MM, sort=name|rating|seats|price|district, order=asc|desc, page, limit.

Body for POST / PUT: address, district, seats, wifi, sockets, noise, priceRange, opensAt, closesAt, phone, description, and for POST also owner (a developer username). The name comes from the URL for POST.

Status codes: 200 OK, 201 created, 400 bad input, 404 not found, 409 name already exists, 500 server error.



### CRUD web pages

 Action / Where / Button / Who /

Create / `/create` /**Add café** in the top menu or **+ Add café** on the list page, fill in the form, then **Create café**/Developer

Read and search / `/list` / Fill in the search form and click **Search**. **Reset** clears it. **Prev** and **Next** change the page/ Everyone 

Read one café / `/details?_id=...` /Click a café name or **View & reviews** / Everyone 

Update /`/edit?_id=...` / **Edit** on a café card or on the details page, change the form, then **Save changes** / Developer (own cafés) 

Delete  /`POST /delete` / **Delete** on a card or on the details page, then confirm / Developer (own cafés) 

The search form filters by keyword (name, address or description), district, minimum seats, Wi-Fi, power sockets, noise level, minimum rating and "open at" a given time (Hong Kong time, cafés that close after midnight are handled). You can sort by name, rating, seats or district, in either direction.

Deleting a café also deletes its reviews and the favourites that point to it.

Reviews and favourites:
- Student: on the details page, **Post review** (or **Update review**) and **Delete** for their own review. Hearts on the cards and **Save to favourites** on the details page, with the list under **My favourites**.
- Developer: **Moderate reviews** in the top menu, or **Hide** and **Delete** under each review on their own cafés. A hidden review disappears from the public page and from the average rating.

### RESTful CRUD services

No login is needed. The API can read and change cafés of every owner.

| Method | URI | What it does | Success status |

| POST | `/api/cafe/:name` | Create a café | 201 |
| GET | `/api/cafe` | List cafés, with filters | 200 |
| GET | `/api/cafe/:name` | Read one café | 200 |
| PUT | `/api/cafe/:name` | Update a café (send only the fields to change) | 200 |
| DELETE | `/api/cafe/:name` | Delete a café and its reviews | 200 |
| GET | `/api/cafe/:name/reviews` | Visible reviews of one café | 200 |
| GET | `/api/stats/ratings` | Average rating per café (aggregation) | 200 |
| GET | `/api/options` | Regions, districts and allowed values | 200 |
| GET | `/api/districts` | Regions and their districts | 200 |

Errors come back as JSON such as `{"error": "not found"}`: 400 for bad input, 404 when the café does not exist, 409 when a name is already taken.

Create body (JSON): `address, district, seats, wifi, sockets, noise, priceRange, opensAt, closesAt, phone, description`. The name comes from the URL. `district` is required. `owner` is optional and must be an existing developer username (default `developer`). For an update, `opensAt` and `closesAt` must be sent together.

Filters for `GET /api/cafe`: `keyword, region, district, minSeats, wifi=yes, sockets=some|many, noise=quiet|moderate, maxPrice=1-3, minRating, openNow=1, openAt=HH:MM, sort, order, page, limit`. The API still accepts `region`, `maxPrice` and `openNow` even though the search page no longer shows them.

Test commands, in the order to run them for a demo (the server must be running on port 8099):

```bash
# CREATE (expect 201)
curl -X POST -H "Content-Type: application/json" \
  --data '{"address":"1 Test Rd","district":"Kwun Tong","seats":30,"wifi":true,"sockets":"many","noise":"quiet","priceRange":1,"opensAt":"08:00","closesAt":"22:00"}' \
  localhost:8099/api/cafe/Alabasta-Study-Cafe

# READ
curl localhost:8099/api/cafe
curl "localhost:8099/api/cafe?wifi=yes&sockets=many&noise=quiet&maxPrice=2&sort=rating&order=desc&limit=5"
curl "localhost:8099/api/cafe?openNow=1&region=Kowloon"
curl localhost:8099/api/cafe/Alabasta-Study-Cafe
curl "localhost:8099/api/cafe/Harbour%20Study%20Lounge/reviews"
curl localhost:8099/api/stats/ratings
curl localhost:8099/api/options

# UPDATE (expect 200 and "modifiedCount": 1)
curl -X PUT -H "Content-Type: application/json" --data '{"seats":45,"noise":"moderate"}' localhost:8099/api/cafe/Alabasta-Study-Cafe

# DELETE (expect 200 and "deletedCount": 1)
curl -X DELETE localhost:8099/api/cafe/Alabasta-Study-Cafe
# After the delete, this should return 404
curl -i localhost:8099/api/cafe/Alabasta-Study-Cafe
```
