
const { Op } = require('sequelize');
const bcrypt = require('bcrypt');
const { User } = require('../models');
const Contest = require('../models/mongo/contest');

// GET /users?search=&page=1
exports.getAllUsers = async (req, res, next) => {
  try {
    const search = (req.query.search || '').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = 10;
    const offset = (page - 1) * limit;

    const where = search
      ? {
          [Op.or]: [
            { nickname: { [Op.iLike]: `%${search}%` } },
            { email: { [Op.iLike]: `%${search}%` } }
          ]
        }
      : {};

    const { count, rows } = await User.findAndCountAll({
      where,
      attributes: [
        'id',
        'nickname',
        'email',
        'role',
        'createdAt'
      ],
      order: [['id', 'ASC']],
      limit,
      offset
    });

    res.json({
      items: rows,
      total: count,
      page,
      totalPages: Math.ceil(count / limit),
      hasMore: offset + rows.length < count
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /users/:id/role
exports.updateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({
        error: 'Допустимые роли: user, admin'
      });
    }

    if (Number(id) === Number(req.user.id)) {
      return res.status(403).json({
        error: 'Нельзя изменить собственную роль'
      });
    }

    const user = await User.findByPk(id);

    if (!user) {
      return res.status(404).json({
        error: 'Пользователь не найден'
      });
    }

    user.role = role;
    await user.save();

    res.json({
      message: 'Роль пользователя обновлена',
      user: {
        id: user.id,
        nickname: user.nickname,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /users/:id
exports.deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (Number(id) === Number(req.user.id)) {
      return res.status(403).json({
        error: 'Нельзя удалить собственный аккаунт'
      });
    }

    const user = await User.findByPk(id);

    if (!user) {
      return res.status(404).json({
        error: 'Пользователь не найден'
      });
    }

    await user.destroy();

    res.json({
      message: 'Пользователь успешно удалён'
    });
  } catch (err) {
    next(err);
  }
};

// PUT /users/me
exports.updateMyProfile = async (req, res, next) => {
  try {
    const user = req.currentUser;

    if (!user) {
      return res.status(401).json({
        error: 'Пользователь не найден'
      });
    }

    const { nickname, email, password, currentPassword } = req.body;

    if (
      nickname === undefined &&
      email === undefined &&
      password === undefined
    ) {
      return res.status(400).json({
        error: 'Нет данных для обновления'
      });
    }

    if (nickname !== undefined) {
      if (
        typeof nickname !== 'string' ||
        !nickname.trim()
      ) {
        return res.status(400).json({
          error: 'Никнейм не может быть пустым'
        });
      }

      user.nickname = nickname.trim();
    }

    if (email !== undefined) {
      if (
        typeof email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ) {
        return res.status(400).json({
          error: 'Некорректный email'
        });
      }

      user.email = email.trim().toLowerCase();
    }

    if (password !== undefined) {
      if (
        typeof password !== 'string' ||
        password.length < 6
      ) {
        return res.status(400).json({
          error: 'Пароль должен содержать минимум 6 символов'
        });
      }

      if (
        typeof currentPassword !== 'string' ||
        !currentPassword
      ) {
        return res.status(400).json({
          error: 'Введите текущий пароль'
        });
      }

      const isPasswordValid = await bcrypt.compare(
        currentPassword,
        user.passwordHash
      );

      if (!isPasswordValid) {
        return res.status(400).json({
          error: 'Текущий пароль указан неверно'
        });
      }

      user.passwordHash = await bcrypt.hash(password, 10);
    }

    await user.save();

    return res.json({
      message: 'Профиль успешно обновлён',
      user: {
        id: user.id,
        nickname: user.nickname,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      }
    });
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const field = err.errors?.[0]?.path;

      return res.status(409).json({
        error: field === 'nickname'
          ? 'Этот никнейм уже занят'
          : 'Этот email уже используется'
      });
    }

    if (err.name === 'SequelizeValidationError') {
      return res.status(400).json({
        error: err.errors?.[0]?.message || 'Ошибка валидации'
      });
    }

    next(err);
  }
};

// DELETE /users/me
exports.deleteMyAccount = async (req, res, next) => {
  try {
    const user = req.currentUser;

    if (!user) {
      return res.status(401).json({
        error: 'Пользователь не найден'
      });
    }

    const { currentPassword } = req.body;

    if (
      typeof currentPassword !== 'string' ||
      !currentPassword
    ) {
      return res.status(400).json({
        error: 'Введите текущий пароль'
      });
    }

    // Проверяем текущий пароль
    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.passwordHash
    );

    if (!isPasswordValid) {
      return res.status(400).json({
        error: 'Текущий пароль указан неверно'
      });
    }

    const userId = Number(user.id);

    // Находим ID всех работ пользователя
    const contestsWithEntries = await Contest.find({
      'entries.authorId': userId
    }).select('entries._id');

    const deletedEntryIds = contestsWithEntries.flatMap(contest =>
      contest.entries.map(entry => entry._id)
    );

    // Удаляем работы пользователя и его голоса,
    // включая голоса за работы, которые будут удалены
    await Contest.updateMany(
      {},
      {
        $pull: {
          entries: {
            authorId: userId
          },
          votes: {
            $or: [
              { userId },
              { entryId: { $in: deletedEntryIds } }
            ]
          }
        }
      }
    );

    // Если удалённая работа была победителем,
    // сбрасываем победителя конкурса
    if (deletedEntryIds.length > 0) {
      await Contest.updateMany(
        {
          winnerId: { $in: deletedEntryIds }
        },
        {
          $set: {
            winnerId: null
          }
        }
      );
    }

    // Удаляем пользователя из SQL-базы
    await user.destroy();

    return res.json({
      message: 'Аккаунт успешно удалён'
    });

  } catch (err) {
    next(err);
  }
};
