const express = require('express');
const router = express.Router();
const controller = require('../controllers/contestController');
const auth = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');

// Публичные маршруты (доступны всем)
router.get('/', controller.getAll);
router.get('/:id', controller.getById);

// Только для админа
router.post('/', auth, isAdmin, controller.create);
router.put('/:id', auth, isAdmin, controller.update);
router.delete('/:id', auth, isAdmin, controller.remove);

// Для авторизованных пользователей
router.post('/:id/entries', auth, controller.addEntry); // Добавить работу
router.post('/:id/vote', auth, controller.vote);        // Проголосовать / сменить голос
router.delete('/:id/vote', auth, controller.removeVote); // Отозвать голос

// Только для админа
router.patch('/:id/entries/:entryId/status', auth, isAdmin, controller.moderateEntry); // Модерация
router.post('/:id/tags', auth, isAdmin, controller.addTag); // Добавить тег

module.exports = router;