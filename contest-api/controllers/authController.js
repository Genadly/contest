
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

// Данные пользователя, которые разрешено возвращать клиенту
const getPublicUser = (user) => ({
  id: user.id,
  nickname: user.nickname,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt
});

// POST /auth/register
exports.register = async (req, res, next) => {
  try {
    let { nickname, email, password } = req.body;

    if (
      typeof nickname !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({
        error: 'Никнейм, email и пароль обязательны'
      });
    }

    nickname = nickname.trim();
    email = email.trim().toLowerCase();

    if (!nickname || !email || !password) {
      return res.status(400).json({
        error: 'Никнейм, email и пароль обязательны'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: 'Пароль должен содержать минимум 6 символов'
      });
    }

    const existingEmail = await User.findOne({
      where: { email }
    });

    if (existingEmail) {
      return res.status(409).json({
        error: 'Пользователь с таким email уже существует'
      });
    }

    const existingNickname = await User.findOne({
      where: { nickname }
    });

    if (existingNickname) {
      return res.status(409).json({
        error: 'Этот никнейм уже занят'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      nickname,
      email,
      passwordHash
    });

    return res.status(201).json(getPublicUser(user));
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const field = err.errors?.[0]?.path;

      return res.status(409).json({
        error: field === 'nickname'
          ? 'Этот никнейм уже занят'
          : 'Пользователь с таким email уже существует'
      });
    }

    next(err);
  }
};

// POST /auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        error: 'Email и пароль обязательны'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      where: { email: normalizedEmail }
    });

    if (!user) {
      return res.status(401).json({
        error: 'Неверный email или пароль'
      });
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        error: 'Неверный email или пароль'
      });
    }

    // В JWT храним только идентификатор пользователя
    const token = jwt.sign(
      { id: user.id },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '1h'
      }
    );

    return res.json({ token });
  } catch (err) {
    next(err);
  }
};

// GET /auth/profile
exports.profile = async (req, res, next) => {
  try {
    // Актуальные данные уже получены middleware auth
    return res.json(req.user);
  } catch (err) {
    next(err);
  }
};
