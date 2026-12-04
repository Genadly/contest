const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

// ------------------------------------------------------------
// POST /auth/register — регистрация (с ником)
// ------------------------------------------------------------
exports.register = async (req, res, next) => {
  try {
    const { nickname, email, password } = req.body;

    if (!nickname || !email || !password) {
      return res.status(400).json({ error: 'Никнейм, email и пароль обязательны' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Пароль должен быть не короче 6 символов' });
    }

    // Проверяем уникальность email
    const existingEmail = await User.findOne({ where: { email } });
    if (existingEmail) {
      return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
    }

    // Проверяем уникальность никнейма
    const existingNick = await User.findOne({ where: { nickname } });
    if (existingNick) {
      return res.status(409).json({ error: 'Этот никнейм уже занят' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ nickname, email, passwordHash });

    res.status(201).json({
      id: user.id,
      nickname: user.nickname,
      email: user.email,
      role: user.role
    });
  } catch (err) {
    next(err);
  }
};

// ------------------------------------------------------------
// POST /auth/login — вход (добавляем ник в JWT)
// ------------------------------------------------------------
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email и пароль обязательны' });
    }

    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }

    // Генерируем токен, добавляя nickname
    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email, 
        nickname: user.nickname, // <-- добавили
        role: user.role 
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
    );

    res.json({ token });
  } catch (err) {
    next(err);
  }
};

// ------------------------------------------------------------
// GET /auth/profile — получение профиля
// ------------------------------------------------------------
exports.profile = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ['id', 'nickname', 'email', 'role', 'createdAt'] // <-- добавили nickname
    });
    
    if (!user) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }
    
    res.json(user);
  } catch (err) {
    next(err);
  }
};