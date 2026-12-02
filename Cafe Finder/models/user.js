/*
  MODEL: users, stored in MongoDB with salted scrypt password hashes (never plain text).
    { username, role: 'student' | 'developer', salt, hash, createdAt }
  Two demo accounts are created on first start: student/student and developer/developer.
 */
const crypto = require('crypto');

let col;

const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');

const init = async (db) => {
  col = db.collection('users');
  try { await col.createIndex({ username: 1 }, { unique: true }); }
  catch (e) { console.warn('Could not create users index:', e.message); }
  for (const [username, role] of [['developer', 'developer'], ['student', 'student']]) {
    if (!(await col.findOne({ username }))) await create(username, role, username);
  }
};

const create = async (username, role, password) => {
  const salt = crypto.randomBytes(8).toString('hex');
  await col.insertOne({ username, role, salt, hash: hash(password, salt), createdAt: new Date() });
};

// self sign-up: a student or a developer account (the person chooses on the sign-up page)
const register = async (username, password, confirm, role) => {
  role = role === 'developer' ? 'developer' : 'student';
  username = String(username || '').trim();
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return { error: 'Username: 3-20 letters, numbers or _' };
  if (String(password || '').length < 6) return { error: 'Password must be at least 6 characters' };
  if (password !== confirm) return { error: 'Passwords do not match' };
  if (await col.findOne({ username: new RegExp(`^${username}$`, 'i') })) return { error: 'That username is already taken' };
  await create(username, role, password);
  return { user: { username, role } };
};

const isDeveloper = async (username) => !!(await col.findOne({ username: String(username || ''), role: 'developer' }));

const verify = async (username, password) => {
  const u = await col.findOne({ username: String(username || '').trim() });
  if (!u) return null;
  const a = Buffer.from(hash(String(password || ''), u.salt));
  const b = Buffer.from(u.hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? u : null;
};

module.exports = { init, register, verify, isDeveloper };
