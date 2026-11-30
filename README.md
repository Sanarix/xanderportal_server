# polustruev_server

HTTP API for the xanderportal workshop app. Workers record finished items, and an administrator reviews output, calculates pay, and manages workers and products.

The browser UI is [xanderportal](https://github.com/Sanarix/xanderportal). This repository is the API only.

Sign-in sets an httpOnly cookie named `session` for 12 hours. The cookie is signed with `SESSION_SECRET`. Responses never include the password. Every route below, except `POST /auth`, `POST /logout`, and `GET /test`, requires that cookie. Admin routes also require `isAdmin`.

## Run it locally

You need Node.js, npm, and a MySQL database.

```bash
npm install
cp .env.example .env
```

On Windows:

```powershell
copy .env.example .env
```

Fill in the database settings in `.env`, then start the server:

```bash
npm start
```

It listens on port 4000. Do not commit `.env`. The values in `.env.example` are placeholders.

## Environment

| Variable | Role |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL connection. The process exits on startup if host, user, password, or database name is missing. |
| `SESSION_SECRET` | Signs the session cookie. Without it, a new secret is generated on each start and existing sessions stop working. |
| `CLIENT_ORIGIN` | Comma-separated browser origins allowed by CORS. Defaults to `http://localhost:8080`, `http://localhost:3000`, and the same hosts on `127.0.0.1`. |
| `COOKIE_SAMESITE` | Defaults to `none`, so the cookie can be sent between a site and an API on different domains. |
| `COOKIE_SECURE` | Defaults to on. Set `false` only for plain HTTP that is not localhost. |

## Who can call what

Any signed-in user can list products, see their own work for today, add work, edit or delete their own work that has not been included in payroll yet, and change their own password.

Only an administrator can list and edit workers, edit products, read planner summaries, calculate and pay salaries, and read reports.

`GET /test` is public and returns the text `Successfully`. It does not read the database.

A worker asking for another worker's day, or editing work that is already calculated, gets `403`.

## Routes

### Session

| Method and path | Access | Body | Result |
| --- | --- | --- | --- |
| `POST /auth` | public | `{ "userName", "password" }` | Sets the cookie. `{ "isAuth": true, "user": { "id", "userName", "isAdmin" } }` or `{ "isAuth": false, "user": null, "errorMessage" }` |
| `POST /logout` | public | none | Clears the cookie |
| `GET /session` | signed in | none | `{ "id", "userName", "isAdmin" }` |
| `POST /checkIsAdmin` | signed in | none | `{ "isAdmin", "errorMessage" }` |

### Workers

| Method and path | Access | Body | Result |
| --- | --- | --- | --- |
| `GET /users/workers` | admin | none | Workers who are not administrators: `id`, `userName`, `isAdmin`, `salary` |
| `POST /users/addWorker` | admin | `{ "userName", "password" }` | Creates a worker |
| `PUT /users/editWorker` | admin | `{ "userId", "userName", "password" }` | Updates the name, the password, or both. `userId` is required |
| `PUT /users/changePassword` | signed in | `{ "oldPassword", "newPassword" }` | Changes the signed-in user's password. The new password must be at least 5 characters |
| `DELETE /users/deleteUser/:workerId` | admin | none | Deletes a worker whose remaining salary is not positive |

### Planner

| Method and path | Access | Body | Result |
| --- | --- | --- | --- |
| `POST /planner/works` | signed in | `{ "count", "product_id" }` or `{ "count", "product_name" }` | Adds today's work for the signed-in user. Price is taken from the product |
| `GET /planner/today` | admin | none | Today's output grouped by product |
| `GET /planner/yesterday` | admin | none | Yesterday |
| `GET /planner/lastWeek` | admin | none | The last 7 days |
| `GET /planner/lastMonth` | admin | none | The last month |
| `GET /planner/today/user/:userId` | signed in | none | That user's work for today. A worker can read only their own id |
| `PATCH /planner/edit/:workId` | signed in | `{ "product_name", "count" }` | Updates one entry |
| `DELETE /planner/delete/:workId` | signed in | none | Deletes one entry |

### Products

| Method and path | Access | Body | Result |
| --- | --- | --- | --- |
| `GET /products` | signed in | none | All products |
| `POST /products/add` | admin | `{ "productName", "productPrice" }` | Creates a product |
| `PUT /products/edit` | admin | `{ "productId", "productName", "productPrice" }` | Updates the fields that were sent |
| `DELETE /products/delete/:productId` | admin | none | Deletes a product |

### Salary and reports

| Method and path | Access | Body | Result |
| --- | --- | --- | --- |
| `GET /salary/debt` | admin | none | Current salary totals |
| `PUT /salary/calculateSalary` | admin | none | Adds unfinished work into each worker's salary and marks that work as calculated |
| `POST /salary/updateDebts` | admin | `{ "transactions": [{ "workerId", "amount" }] }` | Subtracts a payout from a worker's salary. The amount cannot exceed what that worker has earned |
| `GET /report` | admin | query `stat` and, for production, `period` | See the query values below |

`GET /report` accepts:

- `stat=production` and `period=all` — items produced in total
- `stat=production` and `period=month` — items produced in the last month
- `stat=payments` — sum of recorded payouts
- `stat=revenue` — administrator total
- `stat=productionByModel` — counts grouped by product name

## Status codes

| Code | Meaning |
| --- | --- |
| 200 | Success |
| 201 | Created |
| 400 | The request body is not valid |
| 401 | No session |
| 403 | The session is valid, but this user cannot do that |
| 500 | Server or database error |

---

# polustruev_server

HTTP API для приложения мастерской xanderportal. Рабочие записывают сделанные изделия, администратор смотрит выработку, считает оплату и ведёт рабочих и продукцию.

Интерфейс в браузере — [xanderportal](https://github.com/Sanarix/xanderportal). В этом репозитории только API.

Вход ставит httpOnly-cookie `session` на 12 часов. Cookie подписывается секретом `SESSION_SECRET`. Пароль в ответах не возвращается. Все ручки ниже, кроме `POST /auth`, `POST /logout` и `GET /test`, требуют эту cookie. Админские ручки дополнительно требуют `isAdmin`.

## Локальный запуск

Нужны Node.js, npm и база MySQL.

```bash
npm install
copy .env.example .env
```

Заполните в `.env` параметры базы и запустите сервер:

```bash
npm start
```

Он слушает порт 4000. Файл `.env` в git не коммитьте. В `.env.example` только пустые образцы.

## Окружение

| Переменная | Зачем |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Подключение к MySQL. Если нет хоста, пользователя, пароля или имени базы, процесс останавливается при старте. |
| `SESSION_SECRET` | Подпись cookie сессии. Без него при каждом запуске создаётся новый секрет, и старые сессии перестают действовать. |
| `CLIENT_ORIGIN` | Адреса фронтенда через запятую для CORS. По умолчанию `http://localhost:8080`, `http://localhost:3000` и те же хосты на `127.0.0.1`. |
| `COOKIE_SAMESITE` | По умолчанию `none`, чтобы cookie ходила между сайтом и API на разных доменах. |
| `COOKIE_SECURE` | По умолчанию включена. `false` нужен только для обычного HTTP не на localhost. |

## Кто что может

Любой вошедший пользователь может получить список изделий, увидеть свою работу за сегодня, добавить работу, поправить или удалить свою ещё не посчитанную работу и сменить свой пароль.

Только администратор может смотреть и менять рабочих, менять изделия, читать сводки планировщика, считать и выплачивать зарплату и читать отчёты.

`GET /test` открыт и отвечает текстом `Successfully`. Базу он не читает.

Если рабочий запрашивает чужой день или правит уже посчитанную работу, сервер отвечает `403`.

## Ручки

### Сессия

| Метод и путь | Доступ | Тело | Результат |
| --- | --- | --- | --- |
| `POST /auth` | открыто | `{ "userName", "password" }` | Ставит cookie. `{ "isAuth": true, "user": { "id", "userName", "isAdmin" } }` или `{ "isAuth": false, "user": null, "errorMessage" }` |
| `POST /logout` | открыто | нет | Сбрасывает cookie |
| `GET /session` | вошедший | нет | `{ "id", "userName", "isAdmin" }` |
| `POST /checkIsAdmin` | вошедший | нет | `{ "isAdmin", "errorMessage" }` |

### Рабочие

| Метод и путь | Доступ | Тело | Результат |
| --- | --- | --- | --- |
| `GET /users/workers` | администратор | нет | Рабочие без прав администратора: `id`, `userName`, `isAdmin`, `salary` |
| `POST /users/addWorker` | администратор | `{ "userName", "password" }` | Создаёт рабочего |
| `PUT /users/editWorker` | администратор | `{ "userId", "userName", "password" }` | Меняет имя, пароль или оба поля. `userId` обязателен |
| `PUT /users/changePassword` | вошедший | `{ "oldPassword", "newPassword" }` | Меняет пароль текущего пользователя. Новый пароль не короче 5 символов |
| `DELETE /users/deleteUser/:workerId` | администратор | нет | Удаляет рабочего, у которого не осталось положительной зарплаты |

### Планировщик

| Метод и путь | Доступ | Тело | Результат |
| --- | --- | --- | --- |
| `POST /planner/works` | вошедший | `{ "count", "product_id" }` или `{ "count", "product_name" }` | Добавляет сегодняшнюю работу текущего пользователя. Цена берётся из изделия |
| `GET /planner/today` | администратор | нет | Выработка за сегодня, сгруппированная по изделию |
| `GET /planner/yesterday` | администратор | нет | За вчера |
| `GET /planner/lastWeek` | администратор | нет | За последние 7 дней |
| `GET /planner/lastMonth` | администратор | нет | За последний месяц |
| `GET /planner/today/user/:userId` | вошедший | нет | Работа этого пользователя за сегодня. Рабочий может читать только свой id |
| `PATCH /planner/edit/:workId` | вошедший | `{ "product_name", "count" }` | Обновляет одну запись |
| `DELETE /planner/delete/:workId` | вошедший | нет | Удаляет одну запись |

### Изделия

| Метод и путь | Доступ | Тело | Результат |
| --- | --- | --- | --- |
| `GET /products` | вошедший | нет | Все изделия |
| `POST /products/add` | администратор | `{ "productName", "productPrice" }` | Создаёт изделие |
| `PUT /products/edit` | администратор | `{ "productId", "productName", "productPrice" }` | Обновляет переданные поля |
| `DELETE /products/delete/:productId` | администратор | нет | Удаляет изделие |

### Зарплата и отчёты

| Метод и путь | Доступ | Тело | Результат |
| --- | --- | --- | --- |
| `GET /salary/debt` | администратор | нет | Текущие суммы зарплат |
| `PUT /salary/calculateSalary` | администратор | нет | Добавляет ещё не посчитанную работу в зарплату и помечает её посчитанной |
| `POST /salary/updateDebts` | администратор | `{ "transactions": [{ "workerId", "amount" }] }` | Списывает выплату с зарплаты. Сумма не может быть больше того, что рабочий заработал |
| `GET /report` | администратор | query `stat` и для производства `period` | Значения query ниже |

`GET /report` принимает:

- `stat=production` и `period=all` — сколько изделий сделано всего
- `stat=production` и `period=month` — сколько сделано за последний месяц
- `stat=payments` — сумма записанных выплат
- `stat=revenue` — итог администратора
- `stat=productionByModel` — количество по имени изделия

## Коды ответа

| Код | Значение |
| --- | --- |
| 200 | Успех |
| 201 | Создано |
| 400 | Тело запроса неверное |
| 401 | Нет сессии |
| 403 | Сессия есть, но этому пользователю действие недоступно |
| 500 | Ошибка сервера или базы |
