const jwt = require('jsonwebtoken');
const { User } = require('../models');

module.exports = async function (req, res, next) {
  const authHeader = req.headers.authorization;

  // Гость — допустимый вариант для публичных маршрутов
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  try {
    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!Number.isInteger(decoded.id) || decoded.id <= 0) {
      return next();
    }

    const user = await User.findByPk(decoded.id);

    if (user) {
      req.currentUser = user;
      req.user = {
        id: user.id,
        nickname: user.nickname,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      };
    }
  } catch (err) {
    // Ошибка токена не должна блокировать публичный просмотр
    // Защищённые маршруты по-прежнему используют auth.js
  }

  next();
};