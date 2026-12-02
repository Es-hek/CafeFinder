/*
  MODEL: cafes (MongoDB Node.js driver, Lecture 5).
  A cafe document:
    name, address, district, region, seats, phone, description,
    wifi (bool), sockets (none|few|many), noise (quiet|moderate|lively), priceRange (1-3),
    opensAt / closesAt ("HH:MM") + openMin / closeMin (minutes, used for searching),
    ratingAvg / ratingCount (kept up to date from the reviews collection, see models/review.js)
    owner = username of the developer who added the cafe. Only the owner sees it in the developer pages;
            students and visitors can see every cafe (read-only).
 */
const { ObjectId } = require('mongodb');
const { REGIONS, regionOf } = require('../config/hk');
const { SOCKETS, NOISE, PRICE, TIME_RX, toMin } = require('../config/options');

let col;

const init = async (db) => {
  col = db.collection('cafes');
  try { await col.createIndex({ name: 1 }, { unique: true }); }
  catch (e) { console.warn('Could not create unique index on cafe name:', e.message); }
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toId = (id) => (ObjectId.isValid(id) ? new ObjectId(id) : null);

// validation: clean user input. partial=true is for PUT (only supplied fields)  
const validate = (src = {}, partial = false) => {
  const doc = {};
  const has = (k) => src[k] !== undefined;
  // pick an enum value: use default when missing (create), reject when present but invalid
  const pick = (key, allowed, dflt) => {
    if (!has(key) || src[key] === '') return partial ? undefined : dflt;
    const v = String(src[key]);
    return allowed.includes(v) ? v : null;
  };

  if (!partial || has('name')) doc.name = String(src.name || '').trim();
  if (!partial || has('address')) doc.address = String(src.address || '').trim();
  if (!partial || has('district')) {
    doc.district = String(src.district || '').trim();
    doc.region = regionOf(doc.district);                  // region is derived, never trusted from the client
  }
  if (!partial || has('seats')) doc.seats = Number(src.seats);
  if (!partial || has('phone')) doc.phone = String(src.phone || '').trim();
  if (!partial || has('description')) doc.description = String(src.description || '').trim();
  if (!partial || has('wifi')) doc.wifi = ['true', 'on', '1', 'yes'].includes(String(src.wifi).toLowerCase());

  const sockets = pick('sockets', Object.keys(SOCKETS), 'few');
  const noise = pick('noise', Object.keys(NOISE), 'moderate');
  const price = pick('priceRange', Object.keys(PRICE), '2');
  if (sockets === null) return { error: 'Sockets must be none, few or many' };
  if (noise === null) return { error: 'Noise must be quiet, moderate or lively' };
  if (price === null) return { error: 'Price range must be 1, 2 or 3' };
  if (sockets !== undefined) doc.sockets = sockets;
  if (noise !== undefined) doc.noise = noise;
  if (price !== undefined) doc.priceRange = Number(price);

  // opening hours: both times together
  if (partial ? has('opensAt') || has('closesAt') : true) {
    const o = has('opensAt') ? String(src.opensAt) : (partial ? null : '09:00');
    const c = has('closesAt') ? String(src.closesAt) : (partial ? null : '21:00');
    if (!o || !c) return { error: 'Provide both opensAt and closesAt' };
    if (!TIME_RX.test(o) || !TIME_RX.test(c)) return { error: 'Opening hours must look like 08:30' };
    const om = toMin(o); let cm = toMin(c);
    if (cm === om) return { error: 'Closing time must differ from opening time' };
    if (cm < om) cm += 1440;                               // closes after midnight
    Object.assign(doc, { opensAt: o, closesAt: c, openMin: om, closeMin: cm });
  }

  if ('name' in doc && !doc.name) return { error: 'Name is required' };
  if ('name' in doc && doc.name.length > 80) return { error: 'Name must be 80 characters or less' };
  if ('district' in doc && !doc.region) return { error: 'Please choose a valid Hong Kong district' };
  if ('seats' in doc && (!Number.isInteger(doc.seats) || doc.seats < 0 || doc.seats > 1000))
    return { error: 'Seats must be a whole number from 0 to 1000' };
  if (doc.phone && !/^[0-9 +()-]{6,20}$/.test(doc.phone)) return { error: 'Phone looks invalid' };
  if (doc.description && doc.description.length > 300) return { error: 'Description must be 300 characters or less' };
  return { doc };
};

//search: turn the query string into a MongoDB filter + sort + paging 
const SORT_FIELDS = { name: 'name', rating: 'ratingAvg', seats: 'seats', price: 'priceRange', district: 'district' };

const buildFilter = (q = {}, opts = {}) => {
  const f = {};
  if (q.keyword) {                                          // one box searching name, address and description
    const rx = new RegExp(escapeRegex(String(q.keyword).trim()), 'i');
    f.$or = [{ name: rx }, { address: rx }, { description: rx }];
  }
  if (REGIONS[q.region]) f.region = q.region;
  if (q.district) f.district = String(q.district);
  if (q.minSeats !== undefined && q.minSeats !== '' && Number.isFinite(Number(q.minSeats))) f.seats = { $gte: Number(q.minSeats) };
  if (q.wifi === 'yes') f.wifi = true;
  if (q.sockets === 'many') f.sockets = 'many';
  if (q.sockets === 'some') f.sockets = { $in: ['few', 'many'] };
  if (q.noise === 'quiet') f.noise = 'quiet';
  if (q.noise === 'moderate') f.noise = { $in: ['quiet', 'moderate'] };
  if (PRICE[q.maxPrice]) f.priceRange = { $lte: Number(q.maxPrice) };
  if (q.minRating && Number(q.minRating) > 0) f.ratingAvg = { $gte: Number(q.minRating) };
  // open at a given minute (opts.openAtMin): open that day, or still open after midnight from the day before
  if (Number.isFinite(opts.openAtMin)) {
    const m = opts.openAtMin;
    f.$and = [{ $or: [{ openMin: { $lte: m }, closeMin: { $gt: m } }, { closeMin: { $gt: m + 1440 } }] }];
  }
  if (opts.favIds) f._id = { $in: opts.favIds };            // "my favourites"
  if (opts.owner) f.owner = opts.owner;                      // a developer only searches their own cafes
  return f;
};

const search = async (q = {}, opts = {}) => {
  const filter = buildFilter(q, opts);
  const sortKey = SORT_FIELDS[q.sort] || 'name';
  const dir = q.order === 'desc' ? -1 : 1;
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 9, 1), 100);
  const total = await col.countDocuments(filter);
  const pages = Math.max(Math.ceil(total / limit), 1);
  const page = Math.min(Math.max(parseInt(q.page, 10) || 1, 1), pages);
  const items = await col.find(filter)
    .sort({ [sortKey]: dir, name: 1 }).skip((page - 1) * limit).limit(limit).toArray();
  return { items, total, page, pages, limit, sort: q.sort in SORT_FIELDS ? q.sort : 'name', order: dir === 1 ? 'asc' : 'desc' };
};

const findAll = (filter = {}) => col.find(filter).sort({ name: 1 }).toArray();
const findById = async (id) => (toId(id) ? col.findOne({ _id: toId(id) }) : null);
const findByName = (name) => col.findOne({ name });
const findByIds = (ids) => col.find({ _id: { $in: ids } }).toArray();
const insert = (doc, owner) => col.insertOne({ ratingAvg: 0, ratingCount: 0, ...doc, owner, createdAt: new Date() });
const updateById = (id, doc) => col.updateOne({ _id: toId(id) }, { $set: { ...doc, updatedAt: new Date() } });
const updateByName = (name, doc) => col.updateOne({ name }, { $set: { ...doc, updatedAt: new Date() } });
const removeById = (id) => col.deleteOne({ _id: toId(id) });
const removeByName = (name) => col.deleteOne({ name });
const count = () => col.estimatedDocumentCount();
const idsByOwner = async (owner) => (await col.find({ owner }).toArray()).map((c) => c._id);
// cafes created before owners existed are given to one account so they do not disappear
const claimOrphans = (owner) => col.updateMany({ owner: { $exists: false } }, { $set: { owner } });
const setRating = (id, avg, n) => col.updateOne({ _id: id }, { $set: { ratingAvg: avg, ratingCount: n } });

// aggregation (Lecture 3): overview numbers for the developer dashboard 
const overview = async (owner) => {
  const [r] = await col.aggregate([{ $match: owner ? { owner } : {} }, {
    $facet: {
      byRegion: [
        { $group: { _id: '$region', cafes: { $sum: 1 }, totalSeats: { $sum: '$seats' }, avgSeats: { $avg: '$seats' } } },
        { $sort: { cafes: -1 } }
      ],
      byDistrict: [
        { $group: { _id: { region: '$region', district: '$district' }, cafes: { $sum: 1 }, totalSeats: { $sum: '$seats' } } },
        { $sort: { cafes: -1, '_id.district': 1 } }
      ],
      sockets: [{ $group: { _id: '$sockets', n: { $sum: 1 } } }],
      noise: [{ $group: { _id: '$noise', n: { $sum: 1 } } }],
      price: [{ $group: { _id: '$priceRange', n: { $sum: 1 } } }],
      wifi: [{ $group: { _id: '$wifi', n: { $sum: 1 } } }]
    }
  }]).toArray();
  return r;
};

module.exports = {
  init, validate, search, findAll, findById, findByName, findByIds, insert,
  updateById, updateByName, removeById, removeByName, count, setRating, overview, idsByOwner, claimOrphans
};
