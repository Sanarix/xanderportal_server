const express = require('express');
const router = express.Router();
const db = require('../db');

router.post('/auth', async (req, res) => {
  const { userName, password } = req.body;
  try {
    const [rows] = await db.query(`SELECT * FROM USERS WHERE userName = ?`, [userName]);
    const user = rows[0];
    if (!user) {
      return res.send({ isAuth: false, user: null, errorMessage: 'Пользователь не найден' });
    }
    if (password !== user.password) {
      return res.send({ isAuth: false, user: null, errorMessage: 'Неверный пароль' });
    }
    res.send({ isAuth: true, user });
  } catch (err) {
    console.error('Ошибка авторизации', err);
    res.status(500).send({ error: 'Ошибка авторизации' });
  }
});

router.post('/checkIsAdmin', async (req, res) => {
  const { userName, password } = req.body;
  try {
    const [rows] = await db.query(`SELECT * FROM USERS WHERE userName = ? AND password = ?`, [userName, password]);
    const user = rows[0];
    if (!user) {
      return res.send({ isAdmin: false, errorMessage: 'Пользователь не найден' });
    }
    res.send({ isAdmin: user.isAdmin, errorMessage: '' });
  } catch (err) {
    console.error('Ошибка проверки на права администратора', err);
    res.status(500).send({ errorMessage: 'Ошибка при проверке на права администратора' });
  }
});

module.exports = router;