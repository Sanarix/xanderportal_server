const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');

router.get('/', requireAdmin, async (req, res) => {
	const {stat, period} = req.query;
	try {
		let result;

		if(stat === 'production') {
			if(period === 'all') {
				try {
						const [rows] = await db.execute(
							`SELECT SUM(count) as total_count FROM PLANNER WHERE price > 0`
						);
						return res.send(rows[0]);
					} catch (err) {
						console.error('Ошибка при выполнении запроса:', err);
						return res.status(500).send({ errorMessage: 'Ошибка при получении количества собраных изделий за всё время' });
					}
			}else if(period === 'month') {
					const now = new Date();
					const startDate = new Date();
					startDate.setMonth(now.getMonth() - 1);
					const formatDate = date => date.toISOString().split('T')[0];

					const start = formatDate(startDate);
					const end = formatDate(now);

					try {
							const [rows] = await db.execute(
								`SELECT SUM(count) as month_count FROM PLANNER WHERE date BETWEEN ? AND ? AND price > 0`,
								[start, end]
							);
							
							return res.send(rows[0]);
						} catch (err) {
							console.error('Ошибка при получении работы за последнюю неделю', err);
							return res.status(500).send({ errorMessage: 'Ошибка при получении количества собраных изделий за месяц' });
						}
			}
		}

		if(stat === 'payments') {
			try {
						const [rows] = await db.execute(
							`SELECT SUM(total_salary) as total_salary FROM USERS WHERE total_salary > 0`
						);
						return res.send(rows[0]);
					} catch (err) {
						console.error('Ошибка при получении total_salary:', err);
						return res.status(500).send({ errorMessage: 'Ошибка при получении суммы зарплат рабочих' });
					}
		}

		if(stat === 'revenue') {
				try {
						const [rows] = await db.execute(
							`SELECT SUM(total_salary) as total_revenue FROM USERS WHERE isAdmin > 0`
						);
						return res.send(rows[0]);
					} catch (err) {
						console.error('Ошибка при получении total_revenue для админа:', err);
						return res.status(500).send({ errorMessage: 'Ошибка при получении суммы зарплаты админа' });
					}
		}

			if(stat === 'productionByModel') {
			try {
						const [rows] = await db.execute(
							`SELECT *, SUM(count) as count FROM PLANNER WHERE price > 0 GROUP BY product_name ORDER BY count DESC`
						);
						return res.send(rows);
					} catch (err) {
						console.error('Ошибка при получении total_salary:', err);
						return res.status(500).send({ errorMessage: 'Ошибка при получении суммы зарплат рабочих' });
					}
		}

		res.json(result);
	}catch(err) {
		console.error('Ошибка при получении статистики', err);
		res.status(500).json({message: 'Ошибка сервера'})
	}
});

module.exports = router;