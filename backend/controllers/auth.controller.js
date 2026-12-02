const User = require('../models/User');
const { hashPassword, verifyPassword, signAuthToken, sanitizeUser } = require('../services/auth.service');

async function login(req, res, next) {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const user = await User.findOne({ username: String(username).trim().toLowerCase() });
    if (!user || !verifyPassword(String(password), user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const token = signAuthToken(user);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res) {
  res.json({ ok: true });
}

async function me(req, res) {
  res.json({ user: req.user });
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body || {};
    const cur = String(currentPassword || '');
    const nextPw = String(newPassword || '');

    if (!cur || !nextPw) {
      return res.status(400).json({ error: 'Current and new passwords are required.' });
    }
    if (nextPw.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters.' });
    }
    if (cur === nextPw) {
      return res.status(400).json({ error: 'New password must be different from current password.' });
    }

    const user = await User.findById(req.user.id);
    if (!user || !verifyPassword(cur, user.passwordHash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    user.passwordHash = hashPassword(nextPw);
    await user.save();
    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { login, logout, me, changePassword };
