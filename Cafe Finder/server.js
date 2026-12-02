/*
  Study Cafe Finder (Hong Kong) - Express + MongoDB + EJS + cookie-session + RESTful API
    Who can do what
    Visitor   (not logged in) : browse and search ALL cafes, read details and reviews (read-only)
     Student   (role "student"): everything a visitor can + write/edit reviews and ratings, save favourites
     Developer (role "developer"): anyone can sign up as one. A developer adds / edits / deletes their OWN cafes,
              moderates the reviews of their own cafes and sees a dashboard for them. Other developers cannot see
             or touch those cafes; students and visitors still see them (read-only).
 
  Layout: config/ (HK districts, filter options, sample data)  models/ (MongoDB access)  views/ (EJS)  public/
  Order : CONFIG -> MIDDLEWARE -> LOGIN -> WEB PAGES -> REST API -> ERRORS -> START
 */
const express = require('express');
const session = require('cookie-session');
const { MongoClient } = require('mongodb');

const Cafe = require('./models/cafe');
const Review = require('./models/review');
const Favourite = require('./models/favourite');
const User = require('./models/user');
const seed = require('./config/seed');
const { REGIONS } = require('./config/hk');
const { SOCKETS, NOISE, PRICE, TIME_RX, toMin, hkNowMin, isOpenAt } = require('./config/options');

/* ---------- configuration (no secrets in the code: use environment variables) ---------- */
const MONGO_URI = process.env.MONGO_URI || 'Paste Your Mongodb @cluster0 URl inside this quote';
const DB_NAME = process.env.DB_NAME || 'study_cafes';
const SECRETKEY = process.env.SESSION_SECRET || 'change-me-in-production';
const PORT = process.env.PORT || 8099;

const app = express();
const client = new MongoClient(MONGO_URI, { serverSelectionTimeoutMS: 8000 });
app.set('view engine', 'ejs');

/* 
  MIDDLEWARE (runs in order, before the routes)                [Lecture 7]
 */
app.use((req, res, next) => {                                // 1. logger
  console.log(`${new Date().toISOString()}  ${req.method} ${req.path}`);
  next();
});
app.use(express.static('public'));                            // 2. static files
app.use(express.json());                                      // 3. body parsers
app.use(express.urlencoded({ extended: true }));
app.use(session({ name: 'loginSession', keys: [SECRETKEY], maxAge: 24 * 60 * 60 * 1000 })); // 4. session

app.use((req, res, next) => {                                // 5. data every view needs
  const nowMin = hkNowMin();
  Object.assign(res.locals, {
    user: req.session.username || null,
    role: req.session.role || null,
    here: req.originalUrl,
    page: '',
    flash: req.session.flash || null,
    REGIONS, SOCKETS, NOISE, PRICE,
    stars: (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)),
    isOpen: (c) => isOpenAt(c, nowMin),
    fmtDate: (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
  });
  if (req.session.flash) req.session.flash = null;           // show a message only once
  next();
});

// A path to go back to after an action. Only local paths are accepted (no open redirect).
const safeBack = (url, fallback = '/list') =>
  typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : fallback;

const isLoggedIn = (req, res, next) => {
  if (req.session.authenticated) return next();
  if (req.method === 'GET') req.session.returnTo = req.originalUrl;
  req.session.flash = 'Please log in to continue.';
  res.redirect('/login');
};
// Role guard. Buttons are also hidden in the views, but THIS is what actually protects the routes.
const requireRole = (role) => [isLoggedIn, (req, res, next) =>
  req.session.role === role ? next()
    : res.status(403).render('info', { title: 'Access denied', kind: 'error',
      message: `This function is for ${role} accounts only.` })];

const info = (res, message, kind = 'ok', status = 200) =>
  res.status(status).render('info', { title: kind === 'error' ? 'Error' : 'Done', message, kind });

// The cafe with this id, but only if the logged-in developer owns it (otherwise null = "not found").
const ownCafe = async (req, id) => {
  const cafe = await Cafe.findById(id);
  return cafe && cafe.owner === req.session.username ? cafe : null;
};

// "Open now" / "Open at" -> minutes since midnight (Hong Kong time), or undefined
const openAtMinutes = (q) => {
  if (q.openNow === '1') return hkNowMin();
  return TIME_RX.test(q.openAt || '') ? toMin(q.openAt) : undefined;
};

/* 
  LOGIN / SIGN UP / LOGOUT
 */
app.get('/', (req, res) => res.redirect('/list'));

app.get('/login', (req, res) => {
  if (req.session.authenticated) return res.redirect('/list');
  res.render('login', { page: 'login', error: null, chosen: req.query.role === 'developer' ? 'developer' : 'student' });
});

app.post('/login', async (req, res) => {
  const chosen = req.body.role === 'developer' ? 'developer' : 'student';
  const fail = (msg) => res.status(401).render('login', { page: 'login', error: msg, chosen });
  const u = await User.verify(req.body.name, req.body.password);
  if (!u) return fail('Wrong username or password');
  if (u.role !== chosen)
    return fail(`"${u.username}" is a ${u.role} account. Please choose ${u.role === 'developer' ? 'Developer' : 'Student'} above.`);
  const back = safeBack(req.session.returnTo, '/list');
  req.session.authenticated = true;
  req.session.username = u.username;
  req.session.role = u.role;
  req.session.returnTo = null;
  res.redirect(back);
});

app.get('/register', (req, res) => {
  if (req.session.authenticated) return res.redirect('/list');
  res.render('register', { page: 'login', error: null, form: {}, chosen: req.query.role === 'developer' ? 'developer' : 'student' });
});

app.post('/register', async (req, res) => {
  const { name, password, confirm } = req.body;
  const chosen = req.body.role === 'developer' ? 'developer' : 'student';
  const { user, error } = await User.register(name, password, confirm, chosen);
  if (error) return res.status(400).render('register', { page: 'login', error, form: { name }, chosen });
  req.session.authenticated = true;
  req.session.username = user.username;
  req.session.role = user.role;
  req.session.flash = user.role === 'developer'
    ? `Welcome, ${user.username}! Add your first café with "Add café".`
    : `Welcome, ${user.username}! You can now write reviews and save favourites.`;
  res.redirect('/list');
});

app.get('/logout', (req, res) => { req.session = null; res.redirect('/list'); });

/* 
  READ (visitors, students and developers)
  */
// ----- search / sort / paginate:  /list?keyword=&district=&wifi=yes&sockets=many&noise=quiet&maxPrice=2&openNow=1 ...
app.get('/list', async (req, res) => {
  const q = req.query;
  let favIds;
  if (q.fav === '1') {                                        // "My favourites" is for logged-in students
    if (req.session.role !== 'student') return isLoggedIn(req, res, () => info(res, 'Favourites are for student accounts.', 'error', 403));
    favIds = await Favourite.idsFor(req.session.username);
  }
  const owner = req.session.role === 'developer' ? req.session.username : undefined;   // developers only see their own cafes
  const result = await Cafe.search(q, { favIds, openAtMin: openAtMinutes(q), owner });
  const myFavs = req.session.role === 'student'
    ? new Set((await Favourite.idsFor(req.session.username)).map(String)) : new Set();

  const params = { ...q }; delete params.page;
  const pageUrl = (p) => '/list?' + new URLSearchParams({ ...params, page: p }).toString();
  res.render('list', { page: q.fav === '1' ? 'favourites' : 'list', result, q, myFavs, pageUrl });
});

// ----- one cafe with its reviews
app.get('/details', async (req, res) => {
  const cafe = await Cafe.findById(req.query._id);
  // a developer cannot open another developer's cafe (answered as "not found")
  if (!cafe || (req.session.role === 'developer' && cafe.owner !== req.session.username))
    return info(res, 'Cafe not found', 'error', 404);
  const isAdmin = req.session.role === 'developer';       // = owner here
  const isStudent = req.session.role === 'student';
  const [reviews, dist, own, favs] = await Promise.all([
    Review.forCafe(cafe._id, isAdmin),                        // developers also see hidden reviews
    Review.distributionFor(cafe._id),
    isStudent ? Review.findOwn(cafe._id, req.session.username) : null,
    isStudent ? Favourite.idsFor(req.session.username) : []
  ]);
  res.render('details', { cafe, reviews, dist, own, isFav: favs.some((id) => String(id) === String(cafe._id)) });
});

/* 
  STUDENT: reviews + favourites
 */
app.post('/review', ...requireRole('student'), async (req, res) => {
  const cafe = await Cafe.findById(req.body.cafeId);
  if (!cafe) return info(res, 'Cafe not found', 'error', 404);
  const { rating, comment, error } = Review.validate(req.body);
  if (error) { req.session.flash = error; return res.redirect(`/details?_id=${cafe._id}#reviews`); }
  await Review.save(cafe._id, req.session.username, rating, comment);
  req.session.flash = 'Thanks! Your review has been saved.';
  res.redirect(`/details?_id=${cafe._id}#reviews`);
});

// a student deletes their own review; a developer can delete any review
app.post('/review/delete', isLoggedIn, async (req, res) => {
  const r = await Review.findById(req.body._id);
  if (!r) return info(res, 'Review not found', 'error', 404);
  if (req.session.role === 'developer') {
    const cafe = await ownCafe(req, r.cafeId);               // developers moderate only reviews of their own cafes
    if (!cafe) return info(res, 'Review not found', 'error', 404);
  } else if (r.username !== req.session.username) {
    return info(res, 'You can only delete your own review.', 'error', 403);
  }
  await Review.remove(r._id);
  req.session.flash = 'Review deleted.';
  res.redirect(safeBack(req.body.back, `/details?_id=${r.cafeId}#reviews`));
});

app.post('/favourite', ...requireRole('student'), async (req, res) => {
  const cafe = await Cafe.findById(req.body.cafeId);
  if (!cafe) return info(res, 'Cafe not found', 'error', 404);
  const nowFav = await Favourite.toggle(req.session.username, cafe._id);
  req.session.flash = nowFav ? `Saved "${cafe.name}" to your favourites.` : `Removed "${cafe.name}" from your favourites.`;
  res.redirect(safeBack(req.body.back));
});

/*
  DEVELOPER (admin): CREATE / UPDATE / DELETE cafes
*/
const blankCafe = { seats: 20, wifi: true, sockets: 'many', noise: 'quiet', priceRange: 2, opensAt: '09:00', closesAt: '21:00' };

app.get('/create', ...requireRole('developer'), (req, res) =>
  res.render('create', { page: 'create', error: null, cafe: blankCafe }));

app.post('/create', ...requireRole('developer'), async (req, res) => {
  const { doc, error } = Cafe.validate(req.body);
  const fail = (msg) => res.status(400).render('create', { page: 'create', error: msg, cafe: req.body });
  if (error) return fail(error);
  if (await Cafe.findByName(doc.name)) return fail('A cafe with this name already exists');
  await Cafe.insert(doc, req.session.username);              // the logged-in developer becomes the owner
  req.session.flash = `Added "${doc.name}".`;
  res.redirect('/list');
});

app.get('/edit', ...requireRole('developer'), async (req, res) => {
  const cafe = await ownCafe(req, req.query._id);
  if (!cafe) return info(res, 'Cafe not found', 'error', 404);
  res.render('edit', { error: null, cafe });
});

app.post('/update', ...requireRole('developer'), async (req, res) => {
  const { doc, error } = Cafe.validate(req.body);
  const fail = (msg) => res.status(400).render('edit', { error: msg, cafe: { ...req.body, _id: req.body._id } });
  if (error) return fail(error);
  const clash = await Cafe.findByName(doc.name);
  if (clash && String(clash._id) !== req.body._id) return fail('A cafe with this name already exists');
  if (!(await ownCafe(req, req.body._id))) return info(res, 'Cafe not found', 'error', 404);
  await Cafe.updateById(req.body._id, doc);
  req.session.flash = 'Cafe updated.';
  res.redirect(`/details?_id=${req.body._id}`);
});

// DELETE uses POST because it changes data. Reviews and favourites of the cafe are removed too.
app.post('/delete', ...requireRole('developer'), async (req, res) => {
  const cafe = await ownCafe(req, req.body._id);
  if (!cafe) return info(res, 'Cafe not found', 'error', 404);
  await Cafe.removeById(cafe._id);
  await Review.removeByCafe(cafe._id);
  await Favourite.removeByCafe(cafe._id);
  req.session.flash = `Deleted "${cafe.name}" and its reviews.`;
  res.redirect('/list');
});

//developer: moderate reviews
app.get('/admin/reviews', ...requireRole('developer'), async (req, res) => {
  const mine = await Cafe.idsByOwner(req.session.username);
  const reviews = await Review.listForAdmin(req.query.status, mine);
  res.render('admin-reviews', { page: 'reviews', reviews, status: req.query.status || '' });
});

app.post('/admin/review/status', ...requireRole('developer'), async (req, res) => {
  const r = await Review.findById(req.body._id);
  if (!r || !(await ownCafe(req, r.cafeId))) return info(res, 'Review not found', 'error', 404);
  await Review.setStatus(r._id, req.body.status);
  req.session.flash = req.body.status === 'hidden' ? 'Review hidden from the public.' : 'Review is visible again.';
  res.redirect(safeBack(req.body.back, '/admin/reviews'));
});

//developer: dashboard (aggregations over the developer's OWN cafes) 
app.get('/stats', ...requireRole('developer'), async (req, res) => {
  const mine = await Cafe.idsByOwner(req.session.username);
  const [overview, ranking, reviewCount, hiddenCount] = await Promise.all([
    Cafe.overview(req.session.username), Review.averageRatingPerCafe(50, mine),
    Review.count({ cafeId: { $in: mine } }), Review.count({ cafeId: { $in: mine }, status: 'hidden' })
  ]);
  res.render('stats', { page: 'stats', overview, ranking, reviewCount, hiddenCount, cafeCount: mine.length });
});

/* 
  RESTful API - no login needed, JSON in / JSON out            [Lecture 8]
    POST   /api/cafe/:name           create  (body: address, district, seats, wifi, sockets, noise, priceRange, opensAt, closesAt, phone, description,
                                     optional owner = a developer username, default "developer")
    GET    /api/cafe                 read all, with filters: keyword, region, district, minSeats, wifi=yes, sockets=some|many,
                                     noise=quiet|moderate, maxPrice=1-3, minRating, openNow=1, openAt=HH:MM, sort, order, page, limit
    GET    /api/cafe/:name           read one
    PUT    /api/cafe/:name           update  (any subset of fields)
    DELETE /api/cafe/:name           delete  (also removes its reviews)
    GET    /api/cafe/:name/reviews   visible reviews of one cafe
    GET    /api/stats/ratings        average rating per cafe (MongoDB aggregation)
    GET    /api/options              regions, districts and the allowed filter values
 */
app.get('/api/options', (req, res) =>
  res.status(200).json({ regions: REGIONS, sockets: SOCKETS, noise: NOISE, priceRange: PRICE }));
app.get('/api/districts', (req, res) => res.status(200).json(REGIONS));

app.post('/api/cafe/:name', async (req, res) => {
  const { doc, error } = Cafe.validate({ ...req.body, name: req.params.name });
  if (error) return res.status(400).json({ error });
  if (await Cafe.findByName(doc.name)) return res.status(409).json({ error: 'name already exists' });
  const owner = req.body.owner || 'developer';             // the API has no login, so the owner is named in the body
  if (!(await User.isDeveloper(owner))) return res.status(400).json({ error: 'owner must be an existing developer username' });
  const result = await Cafe.insert(doc, owner);
  res.status(201).json({ message: 'created', _id: result.insertedId, owner });
});

app.get('/api/cafe', async (req, res) => {
  const r = await Cafe.search(req.query, { openAtMin: openAtMinutes(req.query) });
  res.status(200).json({ total: r.total, page: r.page, pages: r.pages, limit: r.limit, cafes: r.items });
});

app.get('/api/stats/ratings', async (req, res) =>
  res.status(200).json(await Review.averageRatingPerCafe(100)));

app.get('/api/cafe/:name', async (req, res) => {
  const cafe = await Cafe.findByName(req.params.name);
  if (!cafe) return res.status(404).json({ error: 'not found' });
  res.status(200).json(cafe);
});

app.get('/api/cafe/:name/reviews', async (req, res) => {
  const cafe = await Cafe.findByName(req.params.name);
  if (!cafe) return res.status(404).json({ error: 'not found' });
  res.status(200).json({ cafe: cafe.name, ratingAvg: cafe.ratingAvg, ratingCount: cafe.ratingCount, reviews: await Review.forCafe(cafe._id) });
});

app.put('/api/cafe/:name', async (req, res) => {
  const { doc, error } = Cafe.validate(req.body, true);
  if (error) return res.status(400).json({ error });
  if (Object.keys(doc).length === 0) return res.status(400).json({ error: 'nothing to update' });
  if (doc.name && doc.name !== req.params.name && (await Cafe.findByName(doc.name)))
    return res.status(409).json({ error: 'name already exists' });
  const result = await Cafe.updateByName(req.params.name, doc);
  if (result.matchedCount === 0) return res.status(404).json({ error: 'not found' });
  res.status(200).json({ message: 'updated', modifiedCount: result.modifiedCount });
});

app.delete('/api/cafe/:name', async (req, res) => {
  const cafe = await Cafe.findByName(req.params.name);
  if (!cafe) return res.status(404).json({ error: 'not found' });
  await Cafe.removeById(cafe._id);
  await Review.removeByCafe(cafe._id);
  await Favourite.removeByCafe(cafe._id);
  res.status(200).json({ message: 'deleted', deletedCount: 1 });
});

/*
  404 + error handler (must be last)
*/
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: `${req.path} - Unknown request!` });
  info(res, `${req.path} - page not found`, 'error', 404);
});

app.use((err, req, res, next) => {
  console.error(err);
  if (req.path.startsWith('/api/')) return res.status(500).json({ error: 'server error' });
  info(res, 'Server error, please try again.', 'error', 500);
});

/* 
  START: connect, prepare collections, create demo accounts, load sample data if empty
  */
console.log('Connecting to MongoDB...');
client.connect()
  .then(async () => {
    const db = client.db(DB_NAME);
    await Cafe.init(db); await Review.init(db); await Favourite.init(db); await User.init(db);
    await Cafe.claimOrphans('developer');                    // cafes from an older version get the demo developer as owner
    if ((await Cafe.count()) === 0) console.log(`Empty database: loaded ${await seed.load(Cafe, Review, 'developer')} sample cafes`);
    console.log('Connected to MongoDB');
    app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
  })
  .catch((err) => { console.error('Cannot connect to MongoDB:', err.message); process.exit(1); });
