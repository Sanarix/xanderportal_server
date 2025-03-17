const express = require('express');
const cors = require('cors');
const port = 4000;
const chalk = require('chalk');

const app = express();
app.use(express.json());
app.use(cors());
const mysql = require('mysql2');

const connection = mysql.createPool({
	host: "vh442.timeweb.ru",
  port: "3306",
  user: "cp08789_polustru",
  password: "VK1T2zee",
  database: "cp08789_polustru",
})

// connection.query(`SELECT * FROM USERS`, (err, rows) => {
// 	if(err) throw err;
// 	if(rows[0] === undefined) {
// 		console.log('Пользователь не найден');
		
// 	} else {
// 		console.log(rows[0]?.isAdmin);
// 	}
// })

app.post('/auth', (req, res) => {
	console.log('Запрос авторизации');
	
	connection.query(`SELECT * FROM USERS WHERE userName = '${req.body.userName}'`, (err, rows) => {
		if(err) throw err;
		const userName = rows[0].userName;
		const password = rows[0].password;
		res.send({isAuth: req.body.userName === userName &&req.body.password === password, user: rows[0]});
	})
})

app.post('/checkIsAdmin', (req, res) => {
	console.log('Запрос информации о правах администратора');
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
	connection.query(`
		INSERT PLANNER(product_name, worker_id, count, date) 
		VALUES(
		'${product.product_name}',
		'${product.user_id}',
		'${product.count}',
		'${currentDate}')
		`, (err, rows) => {
		if(err) throw err;
		res.send(rows);
	})
	console.log(product);
})

app.get('/getDebt', (_, res) => {
	console.log('Запрос задолженности перед рабочими');
	connection.query(`SELECT salary, SUM(salary) as salary FROM USERS`, (err, rows) => {
		if(err) throw err;
		res.send(rows[0]);
	})
})

app.get('/getTodayPlanner', (_, res) => {
	console.log('Запрос выполненой работы за день');
	const date = new Date();
	const currentDate = date.toISOString().split('T')[0];
	connection.query(`SELECT *, SUM(count) as count FROM PLANNER WHERE date = '${currentDate}' GROUP BY product_name`, (err, rows) => {
		if(err) throw err;
		res.send(rows);
	})
})

app.get('/getProducts', (_, res) => {
	console.log('Запрос списка продукции');
	connection.query(`SELECT * FROM PRODUCTS`, (err, rows) => {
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
