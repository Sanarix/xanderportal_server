const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

router.post('/works', requireAuth, async (req, res) => {
  console.log('Добавление выполненой работы');
  const count = Number(req.body.count);
  const productId = req.body.product_id ?? null;
  const productName = req.body.product_name ?? null;
  const currentDate = new Date().toISOString().split('T')[0];

  if (!Number.isFinite(count) || count <= 0) {
    return res.status(400).send({ message: 'Укажите количество' });
  }

  try {
    const [products] = productId
      ? await db.query('SELECT product_name, price FROM PRODUCTS WHERE product_id = ? LIMIT 1', [productId])
      : await db.query('SELECT product_name, price FROM PRODUCTS WHERE product_name = ? LIMIT 1', [productName]);
    const product = products[0];
    if (!product) {
      return res.status(400).send({ message: 'Продукт не найден' });
    }

    await db.query(
      'INSERT INTO PLANNER (product_name, worker_id, count, price, date) VALUES (?, ?, ?, ?, ?)',
      [product.product_name, req.user.id, count, product.price, currentDate]
    );
    res.status(201).send({ message: 'Работа добавлена' });
  } catch (err) {
    console.error('Ошибка при добавлении работы', err);
    res.status(500).send({ error: 'Ошибка базы данных' });
  }
});

router.get('/today', requireAdmin, async (req, res) => {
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

router.get('/yesterday', requireAdmin, async (req, res) => {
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

router.get('/lastWeek', requireAdmin, async (req, res) => {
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
    
    res.send(rows);
  } catch (err) {
    console.error('Ошибка при получении работы за последнюю неделю', err);
    res.status(500).send({ errorMessage: 'Ошибка при получении работы за последнюю неделю' });
  }
});

router.get('/lastMonth', requireAdmin, async (req, res) => {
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

router.get('/today/user/:userId', requireAuth, async (req, res) => {
  const { userId } = req.params;
  const currentDate = new Date().toISOString().split('T')[0];

  if (!req.user.isAdmin && Number(userId) !== req.user.id) {
    return res.status(403).json({ message: 'Недостаточно прав' });
  }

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

async function ownWork(req, res) {
  const workId = Number(req.params.workId);
  if (!Number.isInteger(workId)) {
    res.status(400).send({ message: 'Некорректные данные' });
    return null;
  }
  const [works] = await db.execute('SELECT id, worker_id, is_calculated FROM PLANNER WHERE id = ?', [workId]);
  const work = works[0];
  if (!work) {
    res.status(404).send({ message: 'Работа не найдена' });
    return null;
  }
  const own = Number(work.worker_id) === req.user.id;
  const calculated = Number(work.is_calculated) >= 1;
  if (!req.user.isAdmin && (!own || calculated)) {
    res.status(403).json({ message: 'Недостаточно прав' });
    return null;
  }
  return work;
}

router.patch('/edit/:workId', requireAuth, async (req, res) => {
  const { product_name, count } = req.body;
  const countNumber = Number(count);

  if (!product_name || !Number.isFinite(countNumber) || countNumber <= 0) {
    return res.status(400).send({ message: 'Некорректные данные' });
  }

  try {
    const work = await ownWork(req, res);
    if (!work) {
      return;
    }
    const [products] = await db.execute('SELECT product_id FROM PRODUCTS WHERE product_name = ? LIMIT 1', [product_name]);
    if (!products[0]) {
      return res.status(400).send({ message: 'Продукт не найден' });
    }
    await db.execute('UPDATE PLANNER SET product_name = ?, count = ? WHERE id = ?', [
      product_name,
      countNumber,
      work.id,
    ]);
    res.send({ message: 'Работа обновлена' });
  } catch (err) {
    console.error('Ошибка базы данных', err);
    res.status(500).send({ errorMessage: 'Ошибка базы данных' });
  }
});

router.delete('/delete/:workId', requireAuth, async (req, res) => {
  try {
    const work = await ownWork(req, res);
    if (!work) {
      return;
    }
    await db.execute('DELETE FROM PLANNER WHERE id = ?', [work.id]);
    res.send({ message: 'Работа удалена' });
  } catch (err) {
    console.error('Ошибка удаления', err);
    res.status(500).send({ errorMessage: 'Ошибка удаления' });
  }
});

module.exports = router;