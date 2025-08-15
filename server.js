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
	console.log(req.body);
	
	connection.query(`SELECT * FROM USERS WHERE userName = '${req.body.userName}'`, (err, rows) => {
			if(err) throw err;
			const userName = rows[0]?.userName;
			const password = rows[0]?.password;
			let errorMessage = '';
			
			if(req.body.password !== password) {
							errorMessage= 'Неверный пароль';
						}

			if(req.body.userName !== userName || userName === undefined) {
				errorMessage = 'Неверное имя пользователя';
			}

			if(!errorMessage) {
				res.send({
					isAuth: req.body.userName === userName 
						&& req.body.password === password,
					user: rows[0]
				});
			}else {
				res.send({
					isAuth: false,
					user: null,
					errorMessage: errorMessage,
				})
			}
		})
})

app.post('/checkIsAdmin', (req, res) => {
	console.log('Запрос информации о правах администратора');
	console.log(req.body);
	
	connection.query(`SELECT * FROM USERS WHERE userName = '${req.body.userName}' AND password = '${req.body.password}'`, (err, rows) => {
		if(err) throw err;
		if(rows[0] === undefined) {
			res.send({isAdmin: false, errorMessage: 'User not found'})
		} else {
			res.send({isAdmin: rows[0]?.isAdmin, errorMessage: ''});
		}
	})
})
app.post('/addWork', (req, res) => {
	console.log('Добавление выполненой работы');
	const product = req.body;
	const date = new Date();
	const currentDate = date.toISOString().split('T')[0];
	console.log(product);
	
	connection.query(`
		INSERT PLANNER(product_name, worker_id, count, price, date) 
		VALUES(
		'${product.product_name}',
		'${product.user_id}',
		'${product.count}',
		'${product.product_price}',
		'${currentDate}')
		`, (err, rows) => {
		if(err) throw err;
		res.send(rows);
	})
	console.log(product);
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

//---------GET queries---------

app.get('/users/getDebt', (_, res) => {
	console.log('Запрос задолженности перед рабочими');
	connection.query(`SELECT salary, SUM(salary) as salary FROM USERS`, (err, rows) => {
		if(err) throw err;
		res.send(rows[0]);
	})
})

app.get('/planner/today', (_, res) => {
	console.log('Администратор: Запрос выполненой работы за сегодняшний день');
	const now = new Date();
	const currentDate = now.toISOString().split('T')[0];
	connection.query(`SELECT *, SUM(count) as count FROM PLANNER WHERE date = '${currentDate}' GROUP BY product_name`, (err, rows) => {
		if(err) throw err;
		res.send(rows);
	})
})

app.get('/planner/yesterday', (_, res) => {
	console.log('Администратор: Запрос выполненой работы за вчерашний день');
	const yesterday = new Date();
	yesterday.setDate(yesterday.getDate() - 1);
	const isoDate = yesterday.toISOString().split('T')[0];
	console.log(isoDate);
	connection.query(`SELECT *, SUM(count) as count FROM PLANNER WHERE date = '${isoDate}' GROUP BY product_name`, (err, rows) => {
		if(err) throw err;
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
		if(err) throw err;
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
		if(err) throw err;
		res.send(rows);
	})
})

app.get('/productsNames', (_, res) => {
	console.log('Запрос списка имён продукции');
	connection.query(`SELECT * FROM PRODUCTS`, (err, rows) => {
		if(err) throw err;
		res.send(rows);
	})
})
app.get('/planner/today/user/:userId', (req, res) => {
	console.log('Рабочий: Запрос выполненой работы за день');
	const {userId} = req.params;
	console.log(userId);
	
	const date = new Date();
	const currentDate = date.toISOString().split('T')[0];
	connection.query(`SELECT * FROM PLANNER WHERE date = '${currentDate}' AND worker_id = ?`, [userId], (err, rows) => {
		if(err) throw err;
		res.send(rows);
	})
})

	app.get('/calculateSalaryForUser/:userId', (req, res) => {})
//---------PATCH queries---------

app.patch('/planner/:id', (req, res) => {
	const {id} = req.params;
	const product_name = req.body.product_name;
	const count = req.body.count;
	connection.query(`UPDATE PLANNER SET product_name = '${product_name}', count = '${count}' WHERE id = ?`, [id], (err, rows) => {
		if (err) throw err;
		res.send(rows);
	})
})

//---------DELETE queries---------
app.delete('/planner/:id', (req, res) => {
	const {id} = req.params;
	connection.query(`DELETE FROM PLANNER WHERE id = ?`, [id], (err, rows) => {
		if(err) throw err;
		res.send(rows);
	})
})


app.listen(`${port}`, () => {
	console.log('--------------------------------------------------------');
	console.log(`Сервер запущен на ${chalk.yellowBright(port)} порте.`);
	console.log(`Название подключённой базы данных : ${chalk.blue(connection.config.connectionConfig.database)}`);
	console.log('--------------------------------------------------------');
})


