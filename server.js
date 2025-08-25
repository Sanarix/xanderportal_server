const express = require('express');
const cors = require('cors');
const port = 4000;
const chalk = require('chalk');

const app = express();
app.use(express.json());
app.use(cors());
const mysql = require('mysql2');

const connection = mysql.createPool({
	host: "korsakovla.temp.swtest.ru",
  port: "3306",
  user: "korsakovla",
  password: "6Tn5!aRicC4Cdtk",
  database: "korsakovla",
})

//---------Test queries---------

app.get('/test', (_, res) => {
	console.log('сервер работает');
	res.send('Successfully');
})

//---------POST queries---------

app.post('/auth', (req, res) => {
	console.log('Запрос авторизации');
	const {userName, password} = req.body;

	connection.query(`SELECT * FROM USERS WHERE userName = ?`, [userName], (err, rows) => {
			if(err) {
				console.error('Ошибка авторизации', err);
				return res.status(500).send({error: 'Ошибка авторизации'})
			}

			const user = rows[0];

			if(!user) {
				return res.send({isAuth: false, user: null, errorMessage: 'Пользователь не найден'})
			}

			if(password !== user.password) {
				return res.send({isAuth: false, user: null, errorMessage: 'Неверный пароль'});
			}

			res.send({
				isAuth: true,
				user: user,
			})
		})
})

app.post('/checkIsAdmin', (req, res) => {
	console.log('Запрос информации о правах администратора');
	const {userName, password} = req.body;
	
	connection.query(`SELECT * FROM USERS WHERE userName = ? AND password = ?`, [userName, password], (err, rows) => {
		if(err) {
			console.error('Ошибка проверки на права администратора', err);
			return res.status(500).send({errorMessage: 'Ошибка при проверке на права администратора'});
		}

		const user = rows[0];

		if(!user) {
			return res.send({isAdmin: false, errorMessage: 'Пользователь не найден'});
		}

		res.send({isAdmin: user.isAdmin, errorMessage: ''});
	})
})
app.post('/planner/works', (req, res) => {
	console.log('Добавление выполненой работы');
	const {product_name, user_id, count, product_price} = req.body;
	const currentDate = new Date().toISOString().split('T')[0];
	console.log(user_id);
	

	const sql = `
		INSERT INTO PLANNER (product_name, worker_id, count, price, date) VALUES (?, ?, ?, ?, ?)
	`;

	const values = [product_name, user_id, count, product_price, currentDate];
	
	connection.query(sql, values, (err, rows) => {
		if(err) {
			console.error('Ошибка при добавлении работы', err);
			return res.status(500).send({error: 'Ошибка базы данных'});
		}
		res.status(201).send({message: 'Работа добавлена'});
	})
})

app.post('/updateDebts', (req, res) => {
	const transactions = req.body.transactions;

	if(!transactions || !Array.isArray(transactions)) {
		return res.status(404).send({status: 'error', message: 'Некорректный формат данных'});
	}

	const workerIds = transactions.map(t => t.workerId);
	const checkSql = `SELECT id, salary FROM USERS WHERE id IN (${workerIds.join(', ')})`;

	connection.query(checkSql, (err, rows) => {
		if(err) {
			console.error('Ошибка базы данных', err);
			res.status(500).send({errorMessage: 'Ошибка базы данных'});
		}
		const insufficientFunds = rows.some(row => {
			const transaction = transactions.find(t => t.workerId === row.id);
			return row.salary < transaction.amount;
		});
		if(insufficientFunds) {
			return res.status(400).send({errorMessage: 'Для некоторых работников выплачивается больше чем они заработали'});
		}

		const updateSql = `
		UPDATE USERS
		SET salary = CASE
			${transactions.map(t => `WHEN id = ${t.workerId} THEN salary - ${t.amount}`).join(' ')}
			END
			WHERE id IN (${workerIds.join(', ')})
		`

		connection.query(updateSql, (err, rows) => {
			if(err) {
				console.error('Ошибка базы даных', err);
				return res.status(500).send({errorMessage: 'Ошибка базы данных'});
			}
			res.send({message: 'Средства успешно зачислены'});
		})
	})
})

app.post('/users/addWorker', (req, res) => {
	const {userName, password} = req.body;
	console.log('Администратор: Добавлен пользователь', userName);
	connection.query(`
		INSERT INTO USERS (userName, isAdmin, password) VALUES (?, ?, ?)
		`, [userName, 0, password], (err, rows) => {
			if(err) {
				console.error('Ошибка при добавлении пользователя');
				return res.send({message: 'Ошибка при добавлении пользователя'})
			}
			res.send({message: 'Пользователь успешно добавлен!'})
		})
})

app.post('/products/add', (req, res) => {
	const {productName, productPrice} = req.body;
	console.log('Администратор: Добавление продукта - ', productName);
	connection.query(`
		INSERT INTO PRODUCTS (product_name, price) VALUES (?, ?)
		`, [productName, productPrice], (err, rows) => {
			if(err) {
				console.error('Ошибка при добавлении нового продукта', err);
				return res.send({message: 'Ошибка при добавлении нового продукта'})
			}
			res.send({message: 'Продукт успешно добавлен'})
		})
})


//---------PUT queries---------

app.put('/calculateSalary', (req, res) => {
  // Получаем всех неадминов
  connection.query('SELECT id FROM USERS WHERE isAdmin < 1', (err, usersArr) => {
    if (err) {
      console.error('Ошибка получения пользователей:', err);
      return res.status(500).json({ message: 'Ошибка сервера' });
    }

    // Проверка, есть ли пользователи
    if (!usersArr || usersArr.length === 0) {
      return res.json({ message: 'Нет пользователей для обработки' });
    }

    // Объявляем счетчик выполненных запросов
    let completed = 0;

    // Обрабатываем каждого пользователя по очереди
    usersArr.forEach((user) => {
      const userId = user.id;

      // Выполняем обновление зарплаты для конкретного пользователя
      connection.query(`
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
      `, [userId], (err) => {
        if (err) {
          console.error(`Ошибка при обработке пользователя ${userId}:`, err);
        }

        // После выполнения запроса увеличиваем счетчик
        completed++;
        if (completed === usersArr.length) {
          // Все обновления выполнены
          
          // Теперь обновим статус is_calculated для всех
          connection.query(`UPDATE PLANNER SET is_calculated = 1 WHERE is_calculated < 1;`, (err2) => {
            if (err2) {
              console.error('Ошибка обновления PLANNER:', err2);
              return res.status(500).json({ message: 'Ошибка сервера' });
            }
            console.log('Обновление зарплаты для всех завершено');
            res.json({ message: 'Зарплаты обновлены для всех пользователей' });
          });
        }
      });
    });
  });
});

app.put('/users/editWorker', (req, res) => {
	const {userId, userName, password} = req.body;
		console.log('Администратор: Внесение изменений в данные пользователя id= ', userId);
	const fieldsToUpdate = [];
	const params = [];

	if(userName !== undefined) {
		fieldsToUpdate.push('userName = ?');
		params.push(userName);
	}

	if(password !== undefined) {
		fieldsToUpdate.push('password = ?');
		params.push(password);
	}

	if(fieldsToUpdate.length === 0) {
		return res.send({message: 'Нет данных для обновления'});
	}

	params.push(userId);
	
	connection.query(`UPDATE USERS SET ${fieldsToUpdate.join(', ')} WHERE id = ?`, params, (err, rows) => {
		if(err) {
			console.error('Ошибка при обновлении пользователя', err);
			return res.status(500).json({message: 'Ошибка при обновлении пользователя'});
		}
		res.send({message: 'Данные пользователя успешно обновлены'});
	})
})

app.put('/products/edit', (req, res) => {
	const {productId, productName, productPrice} = req.body;
	console.log('Администратор: Редактирование продукта - ', productName);
	const fieldsToUpdate = [];
	const params = [];
	
	if(productName !== undefined) {
		fieldsToUpdate.push('product_name = ?');
		params.push(productName);
	}
	
	if(productPrice !== undefined) {
		fieldsToUpdate.push('price = ?');
		params.push(productPrice);
	}

	if(fieldsToUpdate.length === 0) {
		return res.send({message: 'Нет данных для обновления'})
	}

	params.push(productId);

	connection.query(`UPDATE PRODUCTS SET ${fieldsToUpdate.join(', ')} WHERE product_id = ?`, params, (err, rows) => {
		if(err) {
			console.error('Ошибка при обновлении продукта', err);
			return res.status(500).json({message: 'Ошибка при обновлении продукта'});
		}
		res.send({message: 'Продукт успешно обновлён'});
	})
})
//---------GET queries---------

app.get('/users/debt', (_, res) => {
	console.log('Запрос задолженности перед рабочими');
	connection.query(`SELECT salary, SUM(salary) as salary FROM USERS`, (err, rows) => {
		if(err) {
			console.error('Ошибка при запросе задолженности', err);
			return res.status(500).send({errorMessage: 'Ошибка при запросе задолженности'})
		}
		res.send(rows[0]);
	})
})

app.get('/users/workers', (_, res) => {
	console.log('Запрос списка рабочих');
	connection.query('SELECT * FROM USERS WHERE isAdmin != 1', (err, rows) => {
		if(err) {
			console.error('Ошибка при запросе списка рабочих', err);
			return res.status(500).send({errorMessage: 'Ошибка при запросе списка рабочих'});
		}
		res.send(rows)
	})
})

app.get('/planner/today', (_, res) => {
	console.log('Администратор: Запрос выполненой работы за сегодняшний день');
	const currentDate = new Date().toISOString().split('T')[0];
	connection.query(`SELECT *, SUM(count) as count FROM PLANNER WHERE date = ? GROUP BY product_name`, [currentDate], (err, rows) => {
		if(err) {
			console.error('Ошибка при получении запроса выполненой работы за сегодняшний день', err);
			return res.status(500).send({errorMessage: 'Ошибка при получении выполненой работы за сегодняшний день'});
		}
		res.send(rows);
	})
})

app.get('/planner/yesterday', (_, res) => {
	console.log('Администратор: Запрос выполненой работы за вчерашний день');
	const yesterday = new Date();
	yesterday.setDate(yesterday.getDate() - 1);
	const isoDate = yesterday.toISOString().split('T')[0];
	connection.query(`SELECT *, SUM(count) as count FROM PLANNER WHERE date = '${isoDate}' GROUP BY product_name`, (err, rows) => {
		if(err) {
			console.error('Ошибка при запросе выполненой работы за вчерашний день', err);
			return res.status(500).send({errorMessage: 'Ошибка при запросе выполненой работы за вчерашний день'});
		}
		res.send(rows);
	})
})

app.get('/planner/lastWeek', (_, res) => {
	console.log('Администратор: Запрос выполненой работы за последнбюю неделю');
	const now = new Date();
  const startDate = new Date();
  startDate.setDate(now.getDate() - 7)// устанавливаем дату неделю назад;
	const formatDate = date => date.toISOString().split('T')[0];
	const start = formatDate(startDate);
  const end = formatDate(now);
	connection.query(`SELECT *, SUM(count) as count 
    FROM PLANNER 
    WHERE date BETWEEN '${start}' AND '${end}'
    GROUP BY product_name`, (err, rows) => {
		if(err) {
				console.error('Ошибка при запросе выполненой работы за последнюю неделю', err);
			return res.status(500).send({errorMessage: 'Ошибка при запросе выполненой работы за последнюю неделю'});
		}
		res.send(rows);
	})
})

app.get('/planner/lastMonth', (_, res) => {
	console.log('Администратор: Запрос выполненой работы за последний месяц');
const now = new Date();
  const startDate = new Date();
  startDate.setMonth(now.getMonth() - 1); // устанавливаем дату месяц назад
  const formatDate = date => date.toISOString().split('T')[0];
  const start = formatDate(startDate);
  const end = formatDate(now);
	connection.query(`SELECT *, SUM(count) as count 
    FROM PLANNER 
    WHERE date BETWEEN '${start}' AND '${end}'
    GROUP BY product_name`, (err, rows) => {
		if(err) {
				console.error('Ошибка при запросе выполненой работы за последний месяц', err);
			return res.status(500).send({errorMessage: 'Ошибка при запросе выполненой работы за последний месяц'});
		}
		res.send(rows);
	})
})

app.get('/products', (_, res) => {
	console.log('Запрос списка имён продукции');
	connection.query(`SELECT * FROM PRODUCTS`, (err, rows) => {
		if(err) {
			console.error('Ошибка при запросе списка имён продукции', err);
			return res.status(500).send({errorMessage: 'Ошибка при запросе списка имён продукции'})
		}
		res.send(rows);
	})
})

app.get('/planner/today/user/:userId', (req, res) => {
	console.log('Рабочий: Запрос выполненой работы за день');
	const {userId} = req.params;
	console.log('user_id - ', userId);
	const currentDate = new Date().toISOString().split('T')[0];
	connection.query(`SELECT * FROM PLANNER WHERE date = ? AND worker_id = ?`, [currentDate, userId], (err, rows) => {
		if(err) {
			console.error(`Ошибка при запросе выполненой работы за день для user_id = ${userId}`, err);
			return res.status(500).send({errorMessage: 'Ошибка при запросе выполненой работы за день для user_id = ${userId}'})
		}
		res.send(rows);
	})
})

//---------PATCH queries---------

app.patch('/planner/:id', (req, res) => {
	const {id} = req.params;
	const product_name = req.body.product_name;
	const count = req.body.count;
	connection.query(`UPDATE PLANNER SET product_name = '${product_name}', count = '${count}' WHERE id = ?`, [id], (err, rows) => {
		if (err) {
			console.error('Ошибка базы данных', err);
			return res.status(500).send({errorMessage: 'Ошибка базы данных'});
		}
		res.send(rows);
	})
})

//---------DELETE queries---------
app.delete('/planner/:id', (req, res) => {
	const {id} = req.params;
	connection.query(`DELETE FROM PLANNER WHERE id = ?`, [id], (err, rows) => {
		if(err) {
			console.error('Ошибка удаления', err);
			return res.status(500).send({errorMessage: 'Ошибка удаления'});
		}
		res.send(rows);
	})
})

app.delete('/users/deleteUser/:workerId', async (req, res) => {
    const { workerId } = req.params;
		console.log('Запрос на удаление аккаунта');
	
    const queryAsync = (sql, params) => {
        return new Promise((resolve, reject) => {
            connection.query(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    };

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
    const deleteWorkerSql = `DELETE FROM USERS WHERE id = ? AND salary <=0`;

    try {
        await queryAsync('START TRANSACTION');
				
        await queryAsync(salarySql, [workerId]);
        await queryAsync(updateIsCalculatedSql, [workerId]);
				const salaryResult = await queryAsync(checkSalarySql, [workerId]);
				const salary = salaryResult.length > 0 ? salaryResult[0].salary : null;
				if (salary === null) {
            throw new Error('Работник не найден');
        }

        if (salary > 0) {
            // Если зарплата ещё есть, откатываем транзакцию
            throw new Error('Работнику ещё не выплачена зарплата');
        }

        await queryAsync(updatePlannerSql, [workerId]);
        await queryAsync(deleteWorkerSql, [workerId]);

        await queryAsync('COMMIT');
        res.json({ message: 'Пользователь успешно удалён' });
    } catch (err) {
        await queryAsync('ROLLBACK');
        console.error('Ошибка при удалении пользователя:', err);
        res.status(500).json({ message: 'Ошибка при удалении пользователя' });
    }
});


app.listen(`${port}`, () => {
	console.log('--------------------------------------------------------');
	console.log(`Сервер запущен на ${chalk.yellowBright(port)} порте.`);
	console.log(`Название подключённой базы данных : ${chalk.blue(connection.config.connectionConfig.database)}`);
	console.log('--------------------------------------------------------');
})


