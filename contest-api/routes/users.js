
const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');

const {
  getAllUsers,
  updateUserRole,
  deleteUser,
  updateMyProfile,
  deleteMyAccount
} = require('../controllers/userController');

// Редактирование собственного профиля
// Доступно любому авторизованному пользователю
router.put('/me', auth, updateMyProfile);

// Самостоятельное удаление аккаунта
router.delete('/me', auth, deleteMyAccount);

// Все остальные маршруты доступны только администратору
router.delete('/:id', auth, isAdmin, deleteUser);
router.get('/', auth, isAdmin, getAllUsers);
router.patch('/:id/role', auth, isAdmin, updateUserRole);

module.exports = router;
