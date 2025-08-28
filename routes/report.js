const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', (req, res) => {
	const {stat, period} = req.query;
	try {
		let result;

		if(stat === 'production') {
			if(period === 'all') {
				result = {name: 'Изделия', value: 1000}
			}else if(period === 'month') {
				result = {name: 'Изделия', value: 100}
			}
		}

		if(stat === 'payments') {
			if(period === 'all') {

			}else if(period === 'month') {
				
			}
		}

		if(stat === 'revenue') {
			if(period === 'all') {

			}else if(period === 'month') {
				
			}
		}

		res.json(result);
	}catch(err) {
		console.error('Ошибка при получении статистики', err);
		res.status(500).json({message: 'Ошибка сервера'})
	}
});

module.exports = router;