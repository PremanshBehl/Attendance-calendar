const User = require('../models/User');
const { verifyAuthToken, sanitizeUser } = require('../services/auth.service');

function requireAuth(role = null) {
  return async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
      if (!token) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const payload = verifyAuthToken(token);
      if (!payload || !payload.id) {
        return res.status(401).json({ error: 'Session expired or invalid' });
      }

      const user = await User.findById(payload.id).lean();
      if (!user) {
        return res.status(401).json({ error: 'User not found' });
      }

      if (role && user.role !== role) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      req.user = sanitizeUser(user);
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { requireAuth };
