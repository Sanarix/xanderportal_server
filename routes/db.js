const mysql = require('mysql2');

const pool = mysql.createPool({
	host: "korsakovla.temp.swtest.ru",
	port: "3306",
	user: "korsakovla",
	password: "6Tn5!aRicC4Cdtk",
	database: "korsakovla",
})

module.exports = pool.promise();