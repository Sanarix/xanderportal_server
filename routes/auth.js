const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { setSessionCookie, clearSessionCookie } = require('../session');

router.post('/auth', async (req, res) => {
  const { userName, password } = req.body;
  try {
    const [rows] = await db.query(
      'SELECT id, userName, isAdmin, password FROM USERS WHERE userName = ?',
      [userName]
    );
    const user = rows[0];
    if (!user) {
      return res.send({ isAuth: false, user: null, errorMessage: 'Пользователь не найден' });
    }
    if (password !== user.password) {
      return res.send({ isAuth: false, user: null, errorMessage: 'Неверный пароль' });
    }
    setSessionCookie(res, user.id);
    res.send({
      isAuth: true,
      user: {
        id: user.id,
        userName: user.userName,
        isAdmin: Boolean(user.isAdmin),
      },
    });
  } catch (err) {
    console.error('Ошибка авторизации', err);
    res.status(500).send({ error: 'Ошибка авторизации' });
  }
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.send({ message: 'Вы вышли' });
});

router.get('/session', requireAuth, (req, res) => {
  res.send(req.user);
});

router.post('/checkIsAdmin', requireAuth, (req, res) => {
  res.send({ isAdmin: req.user.isAdmin, errorMessage: '' });
});

module.exports = router;
