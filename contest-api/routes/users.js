
const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');

const {
  getAllUsers,
  updateUserRole,
  deleteUser,
  updateMyProfile
} = require('../controllers/userController');

// Редактирование собственного профиля
// Доступно любому авторизованному пользователю
router.put('/me', auth, updateMyProfile);

// Все остальные маршруты доступны только администратору
router.get('/', auth, isAdmin, getAllUsers);
router.patch('/:id/role', auth, isAdmin, updateUserRole);
router.delete('/:id', auth, isAdmin, deleteUser);

module.exports = router;
