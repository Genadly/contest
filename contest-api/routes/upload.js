const express = require('express');
const multer = require('multer');
const router = express.Router();
const { storage } = require('../config/cloudinary');
const auth = require('../middleware/auth');

const upload = multer({ storage });

// POST /upload — принимает файл в поле "image", возвращает URL
router.post('/', auth, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Файл не загружен' });
  }
  res.json({ url: req.file.path });
});

module.exports = router;