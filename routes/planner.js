const express = require('express');
const router = express.Router();
const db = require('../db');

router.post('/works', async (req, res) => {
  console.log('Добавление выполненой работы');
  const { product_name, user_id, count, product_price } = req.body;
  const currentDate = new Date().toISOString().split('T')[0];
  console.log(user_id);

  const sql = `
    INSERT INTO PLANNER (product_name, worker_id, count, price, date) VALUES (?, ?, ?, ?, ?)
  `;
  const values = [product_name, user_id, count, product_price, currentDate];

  try {
    await db.query(sql, values);
    res.status(201).send({ message: 'Работа добавлена' });
  } catch (err) {
    console.error('Ошибка при добавлении работы', err);
    res.status(500).send({ error: 'Ошибка базы данных' });
  }
});

router.get('/today', async (_, res) => {
  const currentDate = new Date().toISOString().split('T')[0];
  console.log('Запрос выполненной работы за день, дата:', currentDate);

  try {
    const [rows] = await db.execute(
      `SELECT *, SUM(count) as count FROM PLANNER WHERE date = ? GROUP BY product_name`,
      [currentDate]
    );
    res.send(rows);
  } catch (err) {
    console.error('Ошибка при выполнении запроса:', err);
    res.status(500).send({ errorMessage: 'Ошибка при получении работы за сегодня' });
  }
});

router.get('/yesterday', async (_, res) => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const isoDate = yesterday.toISOString().split('T')[0];

  try {
    const [rows] = await db.execute(
      `SELECT *, SUM(count) as count FROM PLANNER WHERE date = ? GROUP BY product_name`,
      [isoDate]
    );
    res.send(rows);
  } catch (err) {
    console.error('Ошибка при получении работы за вчера', err);
    res.status(500).send({ errorMessage: 'Ошибка при получении работы за вчера' });
  }
});

router.get('/lastWeek', async (_, res) => {
  const now = new Date();
  const startDate = new Date();
  startDate.setDate(now.getDate() - 7);
  const formatDate = date => date.toISOString().split('T')[0];

  const start = formatDate(startDate);
  const end = formatDate(now);

  try {
    const [rows] = await db.execute(
      `SELECT *, SUM(count) as count FROM PLANNER WHERE date BETWEEN ? AND ? GROUP BY product_name`,
      [start, end]
    );
    console.log(rows);
    
    res.send(rows);
  } catch (err) {
    console.error('Ошибка при получении работы за последнюю неделю', err);
    res.status(500).send({ errorMessage: 'Ошибка при получении работы за последнюю неделю' });
  }
});

router.get('/lastMonth', async (_, res) => {
  const now = new Date();
  const startDate = new Date();
  startDate.setMonth(now.getMonth() - 1);
  const formatDate = date => date.toISOString().split('T')[0];

  const start = formatDate(startDate);
  const end = formatDate(now);

  try {
    const [rows] = await db.execute(
      `SELECT *, SUM(count) as count FROM PLANNER WHERE date BETWEEN ? AND ? GROUP BY product_name`,
      [start, end]
    );
    
    res.send(rows);
  } catch (err) {
    console.error('Ошибка при получении работы за последний месяц', err);
    res.status(500).send({ errorMessage: 'Ошибка при получении работы за последний месяц' });
  }
});

router.get('/today/user/:userId', async (req, res) => {
  const { userId } = req.params;
  const currentDate = new Date().toISOString().split('T')[0];

  try {
    const [rows] = await db.execute(
      `SELECT * FROM PLANNER WHERE date = ? AND worker_id = ?`,
      [currentDate, userId]
    );
    res.send(rows);
  } catch (err) {
    console.error(`Ошибка при получении работы за день для user_id=${userId}`, err);
    res.status(500).send({ errorMessage: 'Ошибка при запросе выполненой работы за день' });
  }
});

router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  const { product_name, count } = req.body;

  try {
    const [rows] = await db.execute(
      `UPDATE PLANNER SET product_name = ?, count = ? WHERE id = ?`,
      [product_name, count, id]
    );
    res.send(rows);
  } catch (err) {
    console.error('Ошибка базы данных', err);
    res.status(500).send({ errorMessage: 'Ошибка базы данных' });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const [rows] = await db.execute(
      `DELETE FROM PLANNER WHERE id = ?`,
      [id]
    );
    res.send(rows);
  } catch (err) {
    console.error('Ошибка удаления', err);
    res.status(500).send({ errorMessage: 'Ошибка удаления' });
  }
});

module.exports = router;