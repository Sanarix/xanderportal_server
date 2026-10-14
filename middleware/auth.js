const db = require('../db');
const { readSession, sessionTokenFromRequest } = require('../session');

async function requireAuth(req, res, next) {
  const session = readSession(sessionTokenFromRequest(req));
  if (!session) {
    return res.status(401).json({ message: 'Нужно войти' });
  }
  try {
    const [rows] = await db.execute(
      'SELECT id, userName, isAdmin FROM USERS WHERE id = ? LIMIT 1',
      [session.userId]
    );
    const user = rows[0];
    if (!user) {
      return res.status(401).json({ message: 'Нужно войти' });
    }
    req.user = {
      id: Number(user.id),
      userName: user.userName,
      isAdmin: Boolean(user.isAdmin),
    };
    return next();
  } catch (err) {
    console.error('Ошибка проверки сессии', err);
    return res.status(500).json({ message: 'Ошибка сервера' });
  }
}

function requireAdmin(req, res, next) {
  return requireAuth(req, res, () => {
    if (!req.user?.isAdmin) {
      return res.status(403).json({ message: 'Недостаточно прав' });
    }
    return next();
  });
}

module.exports = { requireAuth, requireAdmin };
