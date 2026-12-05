const mongoose = require('mongoose');
const Contest = require('../models/mongo/contest');

const CONTEST_STATUSES = ['draft', 'active', 'finished'];
const ENTRY_STATUSES = ['pending', 'approved', 'rejected'];

const ALLOWED_UPDATE_FIELDS = [
  'title',
  'description',
  'coverImage',
  'startDate',
  'endDate',
  'status',
  'tags'
];

const isAdmin = (req) => req.user?.role === 'admin';

const isValidId = (id) => mongoose.isValidObjectId(id);

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const isContestInPeriod = (contest) => {
  const now = new Date();

  return (
    now >= new Date(contest.startDate) &&
    now <= new Date(contest.endDate)
  );
};

const validateDates = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);

  return (
    !Number.isNaN(start.getTime()) &&
    !Number.isNaN(end.getTime()) &&
    end >= start
  );
};

// Подготавливаем безопасный объект для frontend
const serializeContest = (contest, user) => {
  const data = contest.toObject
    ? contest.toObject()
    : { ...contest };

  const admin = user?.role === 'admin';
  const userId = user?.id;

  const votes = data.votes || [];

  const entries = (data.entries || [])
    .filter((entry) =>
      admin ||
      entry.status === 'approved' ||
      (userId && entry.authorId === userId)
    )
    .map((entry) => {
      const entryId = String(entry._id);

      const entryVotes = votes.filter(
        (vote) => String(vote.entryId) === entryId
      );

      return {
        ...entry,
        voteCount: entryVotes.length,
        hasVoted: userId
          ? entryVotes.some(
              (vote) => vote.userId === userId
            )
          : false
      };
    });

  delete data.votes;

  return {
    ...data,
    entries,
    entriesCount: entries.length,
    votesCount: votes.length
  };
};

// Уведомляем подключённых пользователей об изменении голосов
const emitVoteUpdate = (req, contest) => {
  const io = req.app.get('io');

  if (!io) return;

  const voteCounts = {};

  for (const vote of contest.votes) {
    const entryId = String(vote.entryId);
    voteCounts[entryId] = (voteCounts[entryId] || 0) + 1;
  }

  io.to(String(contest._id)).emit('vote_updated', {
    contestId: String(contest._id),
    voteCounts,
    votesCount: contest.votes.length
  });
};

// GET /contests
exports.getAll = async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();

    const limitValue = Number(req.query.limit ?? 4);
    const offsetValue = Number(req.query.offset ?? 0);

    const limit = Number.isInteger(limitValue)
      ? Math.min(Math.max(limitValue, 1), 50)
      : 4;

    const offset = Number.isInteger(offsetValue)
      ? Math.max(offsetValue, 0)
      : 0;

    const query = {};

    // Черновики доступны только администратору
    if (!isAdmin(req)) {
      query.status = { $ne: 'draft' };
    }

    if (search) {
      query.title = {
        $regex: escapeRegex(search),
        $options: 'i'
      };
    }

    const [contests, total] = await Promise.all([
      Contest.find(query)
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit),

      Contest.countDocuments(query)
    ]);

    const items = contests.map((contest) =>
      serializeContest(contest, req.user)
    );

    return res.json({
      items,
      total,
      limit,
      offset,
      hasMore: offset + items.length < total
    });
  } catch (err) {
    next(err);
  }
};

// GET /contests/:id
exports.getById = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        error: 'Некорректный ID конкурса'
      });
    }

    const contest = await Contest.findById(req.params.id);

    if (!contest) {
      return res.status(404).json({
        error: 'Конкурс не найден'
      });
    }

    if (contest.status === 'draft' && !isAdmin(req)) {
      return res.status(404).json({
        error: 'Конкурс не найден'
      });
    }

    return res.json(
      serializeContest(contest, req.user)
    );
  } catch (err) {
    next(err);
  }
};

// POST /contests
exports.create = async (req, res, next) => {
  try {
    const {
      title,
      description,
      coverImage = '',
      startDate,
      endDate,
      status = 'draft',
      tags = []
    } = req.body;

    if (
      typeof title !== 'string' ||
      !title.trim() ||
      typeof description !== 'string' ||
      !description.trim()
    ) {
      return res.status(400).json({
        error: 'Название и описание обязательны'
      });
    }

    if (!validateDates(startDate, endDate)) {
      return res.status(400).json({
        error: 'Укажите корректные даты конкурса'
      });
    }

    if (!CONTEST_STATUSES.includes(status)) {
      return res.status(400).json({
        error: 'Некорректный статус конкурса'
      });
    }

    if (
      typeof coverImage !== 'string' ||
      !Array.isArray(tags) ||
      tags.some((tag) => typeof tag !== 'string')
    ) {
      return res.status(400).json({
        error: 'Некорректные данные конкурса'
      });
    }

    const contest = await Contest.create({
      title: title.trim(),
      description: description.trim(),
      coverImage: coverImage.trim(),
      startDate,
      endDate,
      status,
      tags: [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))],
      createdBy: req.user.id
    });

    return res.status(201).json(
      serializeContest(contest, req.user)
    );
  } catch (err) {
    next(err);
  }
};

// PUT /contests/:id
exports.update = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        error: 'Некорректный ID конкурса'
      });
    }

    const contest = await Contest.findById(req.params.id);

    if (!contest) {
      return res.status(404).json({
        error: 'Конкурс не найден'
      });
    }

    const updates = {};

    for (const field of ALLOWED_UPDATE_FIELDS) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        error: 'Нет данных для обновления'
      });
    }

    if (
      updates.title !== undefined &&
      (typeof updates.title !== 'string' || !updates.title.trim())
    ) {
      return res.status(400).json({
        error: 'Название не может быть пустым'
      });
    }

    if (
      updates.description !== undefined &&
      (typeof updates.description !== 'string' ||
        !updates.description.trim())
    ) {
      return res.status(400).json({
        error: 'Описание не может быть пустым'
      });
    }

    if (
      updates.status !== undefined &&
      !CONTEST_STATUSES.includes(updates.status)
    ) {
      return res.status(400).json({
        error: 'Некорректный статус конкурса'
      });
    }

    if (
      updates.tags !== undefined &&
      (!Array.isArray(updates.tags) ||
        updates.tags.some((tag) => typeof tag !== 'string'))
    ) {
      return res.status(400).json({
        error: 'Некорректный список тегов'
      });
    }

    if (
      updates.coverImage !== undefined &&
      typeof updates.coverImage !== 'string'
    ) {
      return res.status(400).json({
        error: 'Некорректный URL обложки'
      });
    }

    const startDate = updates.startDate ?? contest.startDate;
    const endDate = updates.endDate ?? contest.endDate;

    if (!validateDates(startDate, endDate)) {
      return res.status(400).json({
        error: 'Дата окончания не может быть раньше даты начала'
      });
    }

    if (updates.title !== undefined) {
      updates.title = updates.title.trim();
    }

    if (updates.description !== undefined) {
      updates.description = updates.description.trim();
    }

    if (updates.coverImage !== undefined) {
      updates.coverImage = updates.coverImage.trim();
    }

    if (updates.tags !== undefined) {
      updates.tags = [
        ...new Set(
          updates.tags.map((tag) => tag.trim()).filter(Boolean)
        )
      ];
    }

    Object.assign(contest, updates);

    await contest.save();

    return res.json(
      serializeContest(contest, req.user)
    );
  } catch (err) {
    next(err);
  }
};

// DELETE /contests/:id
exports.remove = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        error: 'Некорректный ID конкурса'
      });
    }

    const contest = await Contest.findByIdAndDelete(req.params.id);

    if (!contest) {
      return res.status(404).json({
        error: 'Конкурс не найден'
      });
    }

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
};

// POST /contests/:id/entries
exports.addEntry = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        error: 'Некорректный ID конкурса'
      });
    }

    const { photoUrl, description = '' } = req.body;

    if (typeof photoUrl !== 'string' || !photoUrl.trim()) {
      return res.status(400).json({
        error: 'URL фотографии обязателен'
      });
    }

    if (typeof description !== 'string') {
      return res.status(400).json({
        error: 'Некорректное описание работы'
      });
    }

    let parsedUrl;

    try {
      parsedUrl = new URL(photoUrl);
    } catch {
      return res.status(400).json({
        error: 'Некорректный URL фотографии'
      });
    }

    if (isAdmin(req)) {
      return res.status(403).json({
        error: 'Администраторы не могут отправлять работы'
      });
    }

    if (parsedUrl.protocol !== 'https:') {
      return res.status(400).json({
        error: 'Фотография должна иметь HTTPS URL'
      });
    }

    const contest = await Contest.findById(req.params.id);

    if (!contest || contest.status === 'draft') {
      return res.status(404).json({
        error: 'Конкурс не найден'
      });
    }

    if (
      contest.status !== 'active' ||
      !isContestInPeriod(contest)
    ) {
      return res.status(400).json({
        error: 'Отправлять работы можно только во время активного конкурса'
      });
    }

    contest.entries.push({
      authorId: req.user.id,
      authorName: req.user.nickname,
      photoUrl: photoUrl.trim(),
      description: description.trim(),
      status: 'pending'
    });

    await contest.save();

    return res.status(201).json(
      serializeContest(contest, req.user)
    );
  } catch (err) {
    next(err);
  }
};

// DELETE /contests/:id/entries/:entryId
exports.removeEntry = async (req, res, next) => {
  try {
    const { id, entryId } = req.params;

    if (!isValidId(id) || !isValidId(entryId)) {
      return res.status(400).json({
        error: 'Некорректный ID конкурса или работы'
      });
    }

    const contest = await Contest.findById(id);

    if (!contest) {
      return res.status(404).json({
        error: 'Конкурс не найден'
      });
    }

    const entry = contest.entries.id(entryId);

    if (!entry) {
      return res.status(404).json({
        error: 'Работа не найдена'
      });
    }

    // Удалить работу может её автор или администратор
    if (!isAdmin(req) && entry.authorId !== req.user.id) {
      return res.status(403).json({
        error: 'Нет прав для удаления этой работы'
      });
    }

    contest.entries.pull(entryId);

    // Голоса за удалённую работу тоже удаляются
    contest.votes = contest.votes.filter(
      (vote) => String(vote.entryId) !== String(entryId)
    );

    if (String(contest.winnerId) === String(entryId)) {
      contest.winnerId = null;
    }

    await contest.save();

    return res.json(
      serializeContest(contest, req.user)
    );
  } catch (err) {
    next(err);
  }
};

// POST /contests/:id/vote
exports.vote = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { entryId } = req.body;
    const userId = req.user.id;

    if (isAdmin(req)) {
      return res.status(403).json({
        error: 'Администраторы не участвуют в голосовании'
      });
    }

    if (!isValidId(id) || !isValidId(entryId)) {
      return res.status(400).json({
        error: 'Некорректный ID конкурса или работы'
      });
    }

    const contest = await Contest.findById(id);

    if (!contest) {
      return res.status(404).json({
        error: 'Конкурс не найден'
      });
    }

    if (
      contest.status !== 'active' ||
      !isContestInPeriod(contest)
    ) {
      return res.status(400).json({
        error: 'Голосовать можно только во время активного конкурса'
      });
    }

    const entry = contest.entries.id(entryId);

    if (!entry || entry.status !== 'approved') {
      return res.status(404).json({
        error: 'Работа не найдена или не одобрена'
      });
    }

    if (entry.authorId === userId) {
      return res.status(403).json({
        error: 'Нельзя голосовать за собственную работу'
      });
    }

    // Атомарно заменяем предыдущий голос пользователя.
    // Проверка конкурса и работы выполняется повторно
    // непосредственно в условии обновления.
    const updatedContest = await Contest.findOneAndUpdate(
      {
        _id: id,
        status: 'active',
        startDate: { $lte: new Date() },
        endDate: { $gte: new Date() },
        entries: {
          $elemMatch: {
            _id: new mongoose.Types.ObjectId(entryId),
            status: 'approved',
            authorId: { $ne: userId }
          }
        }
      },
      [
        {
          $set: {
            votes: {
              $concatArrays: [
                {
                  $filter: {
                    input: { $ifNull: ['$votes', []] },
                    as: 'vote',
                    cond: {
                      $ne: ['$$vote.userId', userId]
                    }
                  }
                },
                [
                  {
                    userId,
                    entryId: new mongoose.Types.ObjectId(entryId)
                  }
                ]
              ]
            }
          }
        }
      ],
      { new: true }
    );

    if (!updatedContest) {
      return res.status(409).json({
        error: 'Не удалось проголосовать. Возможно, состояние конкурса изменилось'
      });
    }

    emitVoteUpdate(req, updatedContest);

    return res.json(
      serializeContest(updatedContest, req.user)
    );
  } catch (err) {
    next(err);
  }
};

// DELETE /contests/:id/vote
exports.removeVote = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isAdmin(req)) {
      return res.status(403).json({
        error: 'Администраторы не участвуют в голосовании'
      });
    }

    if (!isValidId(id)) {
      return res.status(400).json({
        error: 'Некорректный ID конкурса'
      });
    }

    const contest = await Contest.findById(id);

    if (!contest) {
      return res.status(404).json({
        error: 'Конкурс не найден'
      });
    }

    if (
      contest.status !== 'active' ||
      !isContestInPeriod(contest)
    ) {
      return res.status(400).json({
        error: 'Отозвать голос можно только во время активного конкурса'
      });
    }

    const updatedContest = await Contest.findOneAndUpdate(
      {
        _id: id,
        status: 'active',
        startDate: { $lte: new Date() },
        endDate: { $gte: new Date() }
      },
      [
        {
          $set: {
            votes: {
              $filter: {
                input: { $ifNull: ['$votes', []] },
                as: 'vote',
                cond: {
                  $ne: ['$$vote.userId', userId]
                }
              }
            }
          }
        }
      ],
      { new: true }
    );

    if (!updatedContest) {
      return res.status(409).json({
        error: 'Не удалось отозвать голос'
      });
    }

    emitVoteUpdate(req, updatedContest);

    return res.json(
      serializeContest(updatedContest, req.user)
    );
  } catch (err) {
    next(err);
  }
};

// PATCH /contests/:id/entries/:entryId/status
exports.moderateEntry = async (req, res, next) => {
  try {
    const { id, entryId } = req.params;
    const { status } = req.body;

    if (!isValidId(id) || !isValidId(entryId)) {
      return res.status(400).json({
        error: 'Некорректный ID конкурса или работы'
      });
    }

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        error: 'Допустимые статусы: approved, rejected'
      });
    }

    const contest = await Contest.findById(id);

    if (!contest) {
      return res.status(404).json({
        error: 'Конкурс не найден'
      });
    }

    const entry = contest.entries.id(entryId);

    if (!entry) {
      return res.status(404).json({
        error: 'Работа не найдена'
      });
    }

    entry.status = status;

    // Если работа отклонена, голоса за неё удаляются
    if (status === 'rejected') {
      contest.votes = contest.votes.filter(
        (vote) => String(vote.entryId) !== String(entryId)
      );

      if (String(contest.winnerId) === String(entryId)) {
        contest.winnerId = null;
      }
    }

    await contest.save();

    return res.json(
      serializeContest(contest, req.user)
    );
  } catch (err) {
    next(err);
  }
};

// POST /contests/:id/tags
exports.addTag = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { tag } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json({
        error: 'Некорректный ID конкурса'
      });
    }

    if (typeof tag !== 'string' || !tag.trim()) {
      return res.status(400).json({
        error: 'Укажите тег'
      });
    }

    const contest = await Contest.findById(id);

    if (!contest) {
      return res.status(404).json({
        error: 'Конкурс не найден'
      });
    }

    const normalizedTag = tag.trim();

    if (!contest.tags.includes(normalizedTag)) {
      contest.tags.push(normalizedTag);
      await contest.save();
    }

    return res.json(
      serializeContest(contest, req.user)
    );
  } catch (err) {
    next(err);
  }
};