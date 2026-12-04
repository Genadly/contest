
const jwt = require('jsonwebtoken');
const { User } = require('../models');

module.exports = async function (req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Требуется авторизация'
    });
  }

  const token = authHeader.slice(7).trim();

  if (!token) {
    return res.status(401).json({
      error: 'Токен не предоставлен'
    });
  }

  let decoded;

  // 1. Проверяем подпись и срок действия JWT
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({
      error: 'Неверный или истёкший токен'
    });
  }

  // 2. Проверяем идентификатор пользователя в токене
  if (
    !decoded ||
    !Number.isInteger(decoded.id) ||
    decoded.id <= 0
  ) {
    return res.status(401).json({
      error: 'Некорректный токен'
    });
  }

  // 3. Получаем актуального пользователя из PostgreSQL
  try {
    const user = await User.findByPk(decoded.id);

    if (!user) {
      return res.status(401).json({
        error: 'Пользователь не найден'
      });
    }

    // Полная Sequelize-модель для операций с пользователем
    req.currentUser = user;

    // Безопасные данные для контроллеров
    req.user = {
      id: user.id,
      nickname: user.nickname,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    };

    next();
  } catch (err) {
    next(err);
  }
};
