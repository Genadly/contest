const Contest = require('../models/mongo/contest');

exports.getAll = async (req, res, next) => {
  try {
    const { search, limit = 4, offset = 0 } = req.query;
    
    // Создаем объект для фильтрации
    let query = {};
    
    // Поиск по названию (регистронезависимый)
    if (search) {
      query.title = { $regex: search, $options: 'i' };
    }

    // Сортируем по дате создания (новые сверху), берем limit и offset
    const contests = await Contest.find(query)
      .sort({ createdAt: -1 })
      .skip(Number(offset))
      .limit(Number(limit));

    // Проверяем, есть ли еще конкурсы в базе (для ленты)
    const total = await Contest.countDocuments(query);
    const hasMore = Number(offset) + contests.length < total;

    res.json({
      items: contests,
      hasMore,
      total
    });
  } catch (err) {
    next(err);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const contest = await Contest.findById(req.params.id);
    if (!contest) return res.status(404).json({ error: 'Конкурс не найден' });
    res.json(contest);
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const { title, description } = req.body;

    if (!title || !description) {
      return res.status(400).json({ error: 'Название и описание обязательны' });
    }

    // Создаем конкурс, добавляя ID создателя из токена
    const contest = await Contest.create({
      ...req.body,
      createdBy: req.user.id // <-- Вот это поле мы добавили
    });

    res.status(201).json(contest);
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const contest = await Contest.findByIdAndUpdate(
      req.params.id, req.body,
      { returnDocument: 'after', runValidators: true }
    );
    if (!contest) return res.status(404).json({ error: 'Конкурс не найден' });
    res.json(contest);
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    const contest = await Contest.findByIdAndDelete(req.params.id);
    if (!contest) return res.status(404).json({ error: 'Конкурс не найден' });
    res.status(204).send();
  } catch (err) { next(err); }
};

exports.addEntry = async (req, res, next) => {
  try {
    const { photoUrl, description } = req.body;

    if (!photoUrl) {
      return res.status(400).json({ error: 'URL фотографии обязателен' });
    }

    // Достаём ник и id из JWT (req.user)
    const entry = {
      authorId: req.user.id,
      authorName: req.user.nickname,
      photoUrl,
      description: description || '',
      status: 'pending'   // ждёт модерации
    };

    const contest = await Contest.findByIdAndUpdate(
      req.params.id,
      { $push: { entries: entry } },
      { returnDocument: 'after', runValidators: true }
    );

    if (!contest) {
      return res.status(404).json({ error: 'Конкурс не найден' });
    }

    res.status(201).json(contest);
  } catch (err) {
    next(err);
  }
};

exports.vote = async (req, res, next) => {
  try {
    const { entryId } = req.body;
    const userId = req.user.id; // Берем ID из токена

    if (!entryId) {
      return res.status(400).json({ error: 'Не передан ID работы (entryId)' });
    }

    // 1. Проверяем, что конкурс активен и работа существует
    const contest = await Contest.findById(req.params.id);
    if (!contest) return res.status(404).json({ error: 'Конкурс не найден' });

    if (contest.status !== 'active') {
      return res.status(400).json({ error: 'Голосовать можно только в активных конкурсах' });
    }

    const entry = contest.entries.id(entryId);
    if (!entry || entry.status !== 'approved') {
      return res.status(404).json({ error: 'Работа не найдена или не одобрена' });
    }

    // 2. Удаляем старый голос пользователя (если он уже голосовал)
    await Contest.findByIdAndUpdate(
      req.params.id,
      { $pull: { votes: { userId: userId } } }
    );

    // 3. Добавляем новый голос
    const updatedContest = await Contest.findByIdAndUpdate(
      req.params.id,
      { $push: { votes: { userId, entryId } } },
      { returnDocument: 'after' }
    );

    // 4. Отправляем всем в комнате обновление (чтобы счетчики перерисовались)
    const io = req.app.get('io');
    if (io) {
      io.to(req.params.id).emit('vote_updated', { votes: updatedContest.votes });
    }

    res.json(updatedContest);
  } catch (err) {
    next(err);
  }
};

exports.addTag = async (req, res, next) => {
  try {
    const contest = await Contest.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { tags: req.body.tag } },
      { returnDocument: 'after' }
    );
    if (!contest) return res.status(404).json({ error: 'Конкурс не найден' });
    res.json(contest);
  } catch (err) { next(err); }
};

exports.removeVote = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const contest = await Contest.findById(req.params.id);
    if (!contest) return res.status(404).json({ error: 'Конкурс не найден' });

    if (contest.status !== 'active') {
      return res.status(400).json({ error: 'Нельзя отозвать голос в завершенном конкурсе' });
    }

    // Удаляем голос пользователя
    const updatedContest = await Contest.findByIdAndUpdate(
      req.params.id,
      { $pull: { votes: { userId: userId } } },
      { returnDocument: 'after' }
    );

    // Отправляем событие по Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.to(req.params.id).emit('vote_updated', { votes: updatedContest.votes });
    }

    res.json(updatedContest);
  } catch (err) {
    next(err);
  }
};

exports.moderateEntry = async (req, res, next) => {
  try {
    const { status } = req.body; // 'approved' или 'rejected'

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Неверный статус. Допустимо: approved, rejected' });
    }

    // Ищем конкурс и конкретную работу в нем
    const contest = await Contest.findOneAndUpdate(
      { _id: req.params.id, 'entries._id': req.params.entryId },
      { $set: { 'entries.$.status': status } },
      { returnDocument: 'after' }
    );

    if (!contest) {
      return res.status(404).json({ error: 'Конкурс или работа не найдены' });
    }

    res.json(contest);
  } catch (err) {
    next(err);
  }
};