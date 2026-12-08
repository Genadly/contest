const express = require('express');
const router = express.Router();

const controller = require('../controllers/contestController');

const auth = require('../middleware/auth');
const optionalAuth = require('../middleware/optionalAuth');
const isAdmin = require('../middleware/isAdmin');

// Публичный просмотр.
// Администратор дополнительно получает доступ к черновикам.
router.get('/', optionalAuth, controller.getAll);
router.get('/my/entries', auth, controller.getMyEntries);
router.get('/:id', optionalAuth, controller.getById);

// Создание, редактирование и удаление конкурса
router.post('/', auth, isAdmin, controller.create);
router.put('/:id', auth, isAdmin, controller.update);
router.delete('/:id', auth, isAdmin, controller.remove);

// Добавление, редактирование и удаление работ
router.post('/:id/entries', auth, controller.addEntry);
router.patch('/:id/entries/:entryId', auth, controller.updateEntry);
router.delete('/:id/entries/:entryId', auth, controller.removeEntry);

// Голосование
router.post('/:id/vote', auth, controller.vote);
router.delete('/:id/vote', auth, controller.removeVote);

// Административные операции
router.patch(
  '/:id/entries/:entryId/status',
  auth,
  isAdmin,
  controller.moderateEntry
);

router.post('/:id/tags', auth, isAdmin, controller.addTag);

module.exports = router;


