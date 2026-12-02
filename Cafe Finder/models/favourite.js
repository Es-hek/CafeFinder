/*
  MODEL: favourites. One document per (student, cafe):  { username, cafeId, createdAt }
 */
let col;

const init = async (db) => {
  col = db.collection('favourites');
  try { await col.createIndex({ username: 1, cafeId: 1 }, { unique: true }); }
  catch (e) { console.warn('Could not create favourites index:', e.message); }
};

const idsFor = async (username) =>
  (await col.find({ username }).toArray()).map((f) => f.cafeId);

// add if missing, remove if present. Returns true when the cafe is now a favourite.
const toggle = async (username, cafeId) => {
  const existing = await col.findOne({ username, cafeId });
  if (existing) { await col.deleteOne({ _id: existing._id }); return false; }
  await col.insertOne({ username, cafeId, createdAt: new Date() });
  return true;
};

const removeByCafe = (cafeId) => col.deleteMany({ cafeId });

module.exports = { init, idsFor, toggle, removeByCafe };
