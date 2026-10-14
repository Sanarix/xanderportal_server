const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

router.delete('/deleteUser/:workerId', requireAdmin, async (req, res) => {
  const { workerId } = req.params;

  const connection = await db.getConnection(); // Получите соединение из пула

  try {
    await connection.beginTransaction();

    const salarySql = `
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
    `;
    const updateIsCalculatedSql = `UPDATE PLANNER SET is_calculated = 1 WHERE worker_id = ?;`;
    const updatePlannerSql = `UPDATE PLANNER SET worker_id = NULL WHERE worker_id = ?`;
    const checkSalarySql = `SELECT salary FROM USERS WHERE id = ?`;
    const deleteWorkerSql = `DELETE FROM USERS WHERE id = ? AND salary <= 0`;

    await connection.query(salarySql, [workerId]);
    await connection.query(updateIsCalculatedSql, [workerId]);

    const [salaryRows] = await connection.query(checkSalarySql, [workerId]);
    const salary = salaryRows.length > 0 ? salaryRows[0].salary : null;

    if (salary === null) {
      throw new Error('Работник не найден');
    }
    if (salary > 0) {
      throw new Error('Работнику ещё не выплачена зарплата');
    }

    await connection.query(updatePlannerSql, [workerId]);
    await connection.query(deleteWorkerSql, [workerId]);

    await connection.commit();
    res.json({ message: 'Пользователь успешно удалён' });
  } catch (err) {
    await connection.rollback();
    console.error('Ошибка при удалении пользователя:', err);
    res.status(500).json({ message: err.message || 'Ошибка при удалении пользователя' });
  } finally {
    connection.release(); // Освободите соединение
  }
});

router.post('/addWorker', requireAdmin, async (req, res) => {
  const { userName, password } = req.body;
  try {
    await db.execute(`INSERT INTO USERS (userName, isAdmin, password) VALUES (?, ?, ?)`, [userName, 0, password]);
    res.send({ message: 'Пользователь успешно добавлен!' });
  } catch (err) {
    console.error('Ошибка при добавлении пользователя', err);
    res.status(500).send({ message: 'Ошибка при добавлении пользователя' });
  }
});

router.get('/workers', requireAdmin, async (req, res) => {
  console.log('Запрос списка рабочих');

  try {
    const [rows] = await db.execute(
      'SELECT id, userName, isAdmin, salary FROM USERS WHERE isAdmin != 1'
    );
    res.send(rows);
  } catch (err) {
    console.error('Ошибка при запросе списка рабочих', err);
    res.status(500).send({ errorMessage: 'Ошибка при запросе списка рабочих' });
  }
});

router.put('/editWorker', requireAdmin, async (req, res) => {
  const { userId, userName, password } = req.body;

  if (!userId) {
    return res.status(400).json({ message: 'Отсутствует userId' });
  }

  console.log('Администратор: Внесение изменений в данные пользователя id=', userId);

  const fieldsToUpdate = [];
  const params = [];

  if (userName !== undefined) {
    fieldsToUpdate.push('userName = ?');
    params.push(userName);
  }

  if (typeof password === 'string' && password.length > 0) {
    fieldsToUpdate.push('password = ?');
    params.push(password);
  }

  if (fieldsToUpdate.length === 0) {
    return res.json({ message: 'Нет данных для обновления' });
  }

  params.push(userId);

  try {
    const sql = `UPDATE USERS SET ${fieldsToUpdate.join(', ')} WHERE id = ?`;
    await db.execute(sql, params);
    res.json({ message: 'Данные пользователя успешно обновлены' });
  } catch (err) {
    console.error('Ошибка при обновлении пользователя', err);
    res.status(500).json({ message: 'Ошибка при обновлении пользователя' });
  }
});

router.put('/changePassword', requireAuth, async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  if (typeof newPassword !== 'string' || newPassword.length < 5) {
    return res.status(400).json({ message: 'Пароль должен быть не менее 5 символов' });
  }
  const getOldPassword = `SELECT password FROM USERS WHERE id = ?`;
  const setNewPassword = `UPDATE USERS SET password = ? WHERE id = ?`;
  try {
    const [rows] = await db.execute(getOldPassword, [req.user.id]);
    const currentPassword = rows[0]?.password;
    if (oldPassword !== currentPassword) {
      return res.status(400).json({ message: 'Пароли не совпадают' });
    }
    await db.execute(setNewPassword, [newPassword, req.user.id]);
    return res.send({ message: 'Пароль успешно обновлён' });
  } catch (err) {
    console.error('Ошибка при изменении пароля', err);
    res.status(500).json({ message: 'Ошибка при изменении пароля' });
  }
});

module.exports = router;