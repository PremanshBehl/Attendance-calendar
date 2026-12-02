const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/env');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, originalHash] = String(stored || '').split(':');
  if (!salt || !originalHash) return false;
  const hashBuf = crypto.scryptSync(password, salt, 64);
  const origBuf = Buffer.from(originalHash, 'hex');
  if (hashBuf.length !== origBuf.length) return false;
  return crypto.timingSafeEqual(hashBuf, origBuf);
}

function generateTempPassword(length = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let result = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

async function generateUniqueUsername(fullName, UserModel) {
  const tokens = String(fullName || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const first = (tokens[0] || 'emp').slice(0, 12);
  const candidates = [first];
  if (tokens.length > 1) {
    candidates.push(`${first}${tokens[tokens.length - 1][0]}`);
  }

  for (const cand of candidates) {
    const taken = await UserModel.exists({ username: cand });
    if (!taken) return cand;
  }

  let idx = 2;
  while (true) {
    const cand = `${first}${idx}`;
    const taken = await UserModel.exists({ username: cand });
    if (!taken) return cand;
    idx++;
  }
}

function signAuthToken(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
}

function verifyAuthToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

function sanitizeUser(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    employeeId: doc.employeeId,
    name: doc.name,
    username: doc.username,
    role: doc.role,
    createdAt: doc.createdDate,
  };
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateTempPassword,
  generateUniqueUsername,
  signAuthToken,
  verifyAuthToken,
  sanitizeUser,
};
