const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

router.get('/', requireAuth, async (req, res) => {
  try {
    const [rows] = await db.execute(`SELECT * FROM PRODUCTS`);
    
    res.send(rows);
  } catch (err) {
    console.error('Ошибка при запросе продуктов', err);
    res.status(500).send({ errorMessage: 'Ошибка при запросе списка продуктов' });
  }
});

router.post('/add', requireAdmin, async (req, res) => {
  const { productName, productPrice } = req.body;
  try {
    await db.execute(`INSERT INTO PRODUCTS (product_name, price) VALUES (?, ?)`, [productName, productPrice]);
    res.send({ message: 'Продукт успешно добавлен' });
  } catch (err) {
    console.error('Ошибка при добавлении продукта', err);
    res.status(500).send({ message: 'Ошибка при добавлении продукта' });
  }
});

router.put('/edit', requireAdmin, async (req, res) => {
  const { productId, productName, productPrice } = req.body;
  console.log('Редактирование продукта - ', productName);

  const fieldsToUpdate = [];
  const params = [];

  if (productName !== undefined) {
    fieldsToUpdate.push('product_name = ?');
    params.push(productName);
  }

  if (productPrice !== undefined) {
    fieldsToUpdate.push('price = ?');
    params.push(productPrice);
  }

  if (fieldsToUpdate.length === 0) {
    return res.json({ message: 'Нет данных для обновления' });
  }

  params.push(productId); // добавляем ID последним для WHERE

  try {
    await db.query(`UPDATE PRODUCTS SET ${fieldsToUpdate.join(', ')} WHERE product_id = ?`, params);
    res.json({ message: 'Продукт успешно обновлён' });
  } catch (err) {
    console.error('Ошибка при обновлении продукта', err);
    res.status(500).json({ message: 'Ошибка при обновлении продукта' });
  }
});

router.delete('/delete/:productId', requireAdmin, async (req, res) => {
  const { productId } = req.params;
  try {
    await db.execute(`DELETE FROM PRODUCTS WHERE product_id = ?`, [productId]);
    res.send({ message: 'Продукт успешно удалён' });
  } catch (err) {
    console.error('Ошибка при удалении продукта', err);
    res.status(500).send({ message: 'Ошибка при удалении продукта' });
  }
});


module.exports = router;