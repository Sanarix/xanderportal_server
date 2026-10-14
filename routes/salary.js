const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');

router.use(requireAdmin);

router.get('/debt', async (req, res) => {
	try {
		const [rows] = await db.execute(`SELECT salary, SUM(salary) as salary FROM USERS`);
		res.send(rows[0]);
	} catch (err) {
		console.error('Ошибка при запросе задолженности', err);
		res.status(500).send({ errorMessage: 'Ошибка при запросе задолженности' });
	}
});

router.put('/calculateSalary', async (req, res) => {
  try {
    const [usersArr] = await db.query('SELECT id FROM USERS WHERE isAdmin < 1');

    if (!usersArr || usersArr.length === 0) {
      return res.json({ message: 'Нет пользователей для обработки' });
    }

    for (const user of usersArr) {
      const userId = user.id;
      await db.query(`
        UPDATE USERS u
        JOIN (
          SELECT 
            worker_id,
            SUM(count_sum * price) AS total_price
          FROM (
            SELECT 
              worker_id,
              SUM(count) AS count_sum,
              price
            FROM 
              PLANNER
            WHERE 
              is_calculated < 1 AND worker_id = ?
            GROUP BY 
              worker_id, price
          ) sub
          GROUP BY worker_id
        ) p ON u.id = p.worker_id
        SET u.salary = u.salary + p.total_price;
      `, [userId]);
    }

    // Обновляем статус is_calculated
    await db.query(`UPDATE PLANNER SET is_calculated = 1 WHERE is_calculated < 1;`);
    res.json({ message: 'Обновление завершено' });
  } catch (err) {
    console.error('Ошибка:', err);
    res.status(500).json({ message: 'Ошибка сервера' });
  }
});

router.post('/updateDebts', async (req, res) => {
  const transactions = Array.isArray(req.body.transactions)
    ? req.body.transactions.map((item) => ({
        workerId: Number(item?.workerId),
        amount: Number(item?.amount),
      }))
    : null;

  const isValid =
    transactions &&
    transactions.length > 0 &&
    transactions.every(
      (item) => Number.isInteger(item.workerId) && item.workerId > 0 && Number.isFinite(item.amount) && item.amount >= 0
    );

  if (!isValid) {
    return res.status(400).send({ status: 'error', message: 'Некорректный формат данных' });
  }

  const workerIds = transactions.map((item) => item.workerId);
  const placeholders = workerIds.map(() => '?').join(', ');

  try {
    const [rows] = await db.query(`SELECT id, salary FROM USERS WHERE id IN (${placeholders})`, workerIds);

    if (rows.length !== new Set(workerIds).size) {
      return res.status(400).send({ errorMessage: 'Работник не найден' });
    }

    const insufficientFunds = rows.some((row) => {
      const transaction = transactions.find((item) => item.workerId === Number(row.id));
      return !transaction || Number(row.salary) < transaction.amount;
    });

    if (insufficientFunds) {
      return res.status(400).send({ errorMessage: 'Для некоторых работников выплачивается больше чем они заработали' });
    }

    const caseSql = transactions.map(() => 'WHEN id = ? THEN salary - ?').join(' ');
    const totalCaseSql = transactions.map(() => 'WHEN id = ? THEN total_salary + ?').join(' ');
    const caseParams = transactions.flatMap((item) => [item.workerId, item.amount]);

    await db.query(
      `UPDATE USERS SET salary = CASE ${caseSql} END WHERE id IN (${placeholders})`,
      [...caseParams, ...workerIds]
    );
    await db.query(
      `UPDATE USERS SET total_salary = CASE ${totalCaseSql} ELSE total_salary END WHERE id IN (${placeholders})`,
      [...caseParams, ...workerIds]
    );
    res.send({ message: 'Средства успешно зачислены' });
  } catch (err) {
    console.error('Ошибка базы данных', err);
    res.status(500).send({ errorMessage: 'Ошибка базы данных' });
  }
});

module.exports = router;