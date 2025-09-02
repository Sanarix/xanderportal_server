const express = require('express');
const router = express.Router();
const db = require('../db');


router.get('/debt', async (_, res) => {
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
  const transactions = req.body.transactions;

  if (!transactions || !Array.isArray(transactions)) {
    return res.status(404).send({ status: 'error', message: 'Некорректный формат данных' });
  }

  const workerIds = transactions.map(t => t.workerId);
  const checkSql = `SELECT id, salary FROM USERS WHERE id IN (${workerIds.join(', ')})`;

  try {
    const [rows] = await db.query(checkSql);

    const insufficientFunds = rows.some(row => {
      const transaction = transactions.find(t => t.workerId === row.id);
      return row.salary < transaction.amount;
    });

    if (insufficientFunds) {
      return res.status(400).send({ errorMessage: 'Для некоторых работников выплачивается больше чем они заработали' });
    }

    const updateSalarySql = `
      UPDATE USERS
      SET salary = CASE
        ${transactions.map(t => `WHEN id = ${t.workerId} THEN salary - ${t.amount}`).join(' ')}
        END
      WHERE id IN (${workerIds.join(', ')})
    `;
    const updateTotalSalarySql = `
      UPDATE USERS
      SET total_salary = CASE
        ${transactions.map(t => `WHEN id = ${t.workerId} THEN total_salary + ${t.amount}`).join(' ')}
        ELSE total_salary
      END
      WHERE id IN (${workerIds.join(', ')});
`;

    await db.query(updateSalarySql);
    await db.query(updateTotalSalarySql);
    res.send({ message: 'Средства успешно зачислены' });
  } catch (err) {
    console.error('Ошибка базы данных', err);
    res.status(500).send({ errorMessage: 'Ошибка базы данных' });
  }
});

module.exports = router;