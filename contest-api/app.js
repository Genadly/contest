const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const contestRoutes = require('./routes/contests');
const uploadRoutes = require('./routes/upload');
const userRoutes = require('./routes/users');

const app = express();

app.use(cors());
app.use(express.json());
app.use('/upload', uploadRoutes);
app.use('/users', userRoutes);

// Healthcheck (для Docker)
app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

// Маршруты
app.use('/auth', authRoutes);
app.use('/contests', contestRoutes);

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Маршрут не найден' });
});

// Глобальный обработчик ошибок
app.use((err, req, res, next) => {
  console.error('Ошибка:', err.stack);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});


module.exports = app;