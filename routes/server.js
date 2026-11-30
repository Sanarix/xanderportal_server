const express = require('express');
const cors = require('cors');
const chalk = require('chalk');

const app = express();
const port = 4000;

const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const plannerRoutes = require('./routes/planner');
const productsRoutes = require('./routes/products');
const salaryRoutes = require('./routes/salary');
const reportRoute = require('./routes/report')
app.use(express.json());
app.use(cors());

app.use('/', authRoutes);
app.use('/users', usersRoutes);
app.use('/planner', plannerRoutes);
app.use('/products', productsRoutes);
app.use('/salary', salaryRoutes);
app.use('/report', reportRoute);


app.get('/test', (_, res) => {
  console.log('сервер работает');
  res.send('Successfully');
});

app.listen(port, () => {
  console.log('--------------------------------------------------------');
  console.log(`Сервер запущен на ${chalk.yellowBright(port)} порте.`);
  console.log(`Название подключённой базы данных : ${chalk.blue(process.env.DB_NAME)}`);
  console.log('--------------------------------------------------------');
});
