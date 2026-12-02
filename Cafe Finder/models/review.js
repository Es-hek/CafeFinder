/*
  MODEL: reviews. One review per student per cafe (a student can edit theirs).
    { cafeId, username, rating (1-5), comment, status: 'visible' | 'hidden', createdAt, updatedAt }
  Developers moderate by hiding / showing / deleting. Hidden reviews do not count towards the average.
 */
const { ObjectId } = require('mongodb');
const Cafe = require('./cafe');

let col;
let cafesCol;

const init = async (db) => {
  col = db.collection('reviews');
  cafesCol = db.collection('cafes');
  try {
    await col.createIndex({ cafeId: 1, username: 1 }, { unique: true });
    await col.createIndex({ status: 1, createdAt: -1 });
  } catch (e) { console.warn('Could not create review indexes:', e.message); }
};

const toId = (id) => (ObjectId.isValid(id) ? new ObjectId(id) : null);
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

// validation 
const validate = (src = {}) => {
  const rating = Number(src.rating);
  const comment = String(src.comment || '').trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'Please choose a rating from 1 to 5' };
  if (comment.length > 500) return { error: 'Comment must be 500 characters or less' };
  return { rating, comment };
};

/* AGGREGATION: average rating per cafe 
  $match visible reviews of one cafe -> $group by cafe -> $avg / $sum.
  The result is stored on the cafe (ratingAvg, ratingCount) so the search can filter and sort by rating.
 */
const averageFor = async (cafeId) => {
  const [r] = await col.aggregate([
    { $match: { cafeId, status: 'visible' } },
    { $group: { _id: '$cafeId', avg: { $avg: '$rating' }, n: { $sum: 1 } } }
  ]).toArray();
  return r ? { avg: round(r.avg), n: r.n } : { avg: 0, n: 0 };
};

const recompute = async (cafeId) => {
  const { avg, n } = await averageFor(cafeId);
  await Cafe.setRating(cafeId, avg, n);
};

// How many 5-star, 4-star ... reviews a cafe has (for the bars on the details page)
const distributionFor = async (cafeId) => {
  const rows = await col.aggregate([
    { $match: { cafeId, status: 'visible' } },
    { $group: { _id: '$rating', n: { $sum: 1 } } }
  ]).toArray();
  const out = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  rows.forEach((r) => { out[r._id] = r.n; });
  return out;
};

// AGGREGATION with $lookup: ranking of cafes by average rating (developer dashboard + REST API)
const averageRatingPerCafe = async (limit = 50, cafeIds = null) => {
  const rows = await col.aggregate([
    { $match: cafeIds ? { status: 'visible', cafeId: { $in: cafeIds } } : { status: 'visible' } },
    { $group: { _id: '$cafeId', avg: { $avg: '$rating' }, reviews: { $sum: 1 } } },
    { $sort: { avg: -1, reviews: -1 } },
    { $limit: limit },
    { $lookup: { from: 'cafes', localField: '_id', foreignField: '_id', as: 'cafe' } },
    { $unwind: '$cafe' },
    { $project: { _id: 0, cafeId: '$_id', name: '$cafe.name', district: '$cafe.district', avgRating: '$avg', reviews: 1 } }
  ]).toArray();
  return rows.map((r) => ({ ...r, avgRating: round(r.avgRating, 2) }));
};

//CRUD
const forCafe = (cafeId, includeHidden = false) =>
  col.find(includeHidden ? { cafeId } : { cafeId, status: 'visible' }).sort({ createdAt: -1 }).toArray();

const findOwn = (cafeId, username) => col.findOne({ cafeId, username });
const findById = async (id) => (toId(id) ? col.findOne({ _id: toId(id) }) : null);

// create or edit the student's own review (moderation status is kept when editing)
const save = async (cafeId, username, rating, comment) => {
  const existing = await findOwn(cafeId, username);
  if (existing) {
    await col.updateOne({ _id: existing._id }, { $set: { rating, comment, updatedAt: new Date() } });
  } else {
    await col.insertOne({ cafeId, username, rating, comment, status: 'visible', createdAt: new Date() });
  }
  await recompute(cafeId);
};

const remove = async (id) => {
  const r = await findById(id);
  if (!r) return false;
  await col.deleteOne({ _id: r._id });
  await recompute(r.cafeId);
  return true;
};

const setStatus = async (id, status) => {
  const r = await findById(id);
  if (!r || !['visible', 'hidden'].includes(status)) return false;
  await col.updateOne({ _id: r._id }, { $set: { status, moderatedAt: new Date() } });
  await recompute(r.cafeId);
  return true;
};

const removeByCafe = (cafeId) => col.deleteMany({ cafeId });

// moderation list (newest first), optional status filter, with the cafe names attached
const listForAdmin = async (status, cafeIds, limit = 100) => {   // only reviews of the given cafes
  const filter = { cafeId: { $in: cafeIds } };
  if (['visible', 'hidden'].includes(status)) filter.status = status;
  const reviews = await col.find(filter).sort({ createdAt: -1 }).limit(limit).toArray();
  const cafes = await Cafe.findByIds([...new Map(reviews.map((r) => [String(r.cafeId), r.cafeId])).values()]);
  const names = new Map(cafes.map((c) => [String(c._id), c.name]));
  return reviews.map((r) => ({ ...r, cafeName: names.get(String(r.cafeId)) || '(deleted cafe)' }));
};

const insertMany = (docs) => col.insertMany(docs);
const count = (filter = {}) => col.countDocuments(filter);

module.exports = {
  init, validate, averageFor, recompute, distributionFor, averageRatingPerCafe,
  forCafe, findOwn, findById, save, remove, setStatus, removeByCafe, listForAdmin, insertMany, count
};
