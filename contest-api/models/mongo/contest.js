const mongoose = require('mongoose');

// Вложенная схема Работы (Entry)
const entrySchema = new mongoose.Schema({
  authorId: { type: Number, required: true }, // ID юзера из PostgreSQL
  authorName: { type: String, required: true }, // Никнейм (дублируем для быстрого отображения)
  photoUrl: { type: String, required: true },
  description: { type: String, default: '' },
  status: { 
    type: String, 
    enum: ['pending', 'approved', 'rejected'], 
    default: 'pending' // По умолчанию работа ждет модерации
  },
  submittedAt: { type: Date, default: Date.now }
});

// Схема Голоса
const voteSchema = new mongoose.Schema({
  userId: { type: Number, required: true },
  entryId: { type: mongoose.Schema.Types.ObjectId, required: true }
});

// Основная схема Конкурса
const contestSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  coverImage: { type: String, default: '' }, // Обложка конкурса
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  status: { 
    type: String, 
    enum: ['draft', 'active', 'finished'], 
    default: 'draft' 
  },
  tags: [String],
  entries: [entrySchema],
  votes: [voteSchema], // Массив голосов (кто за какую работу голосовал)
  winnerId: { type: mongoose.Schema.Types.ObjectId, default: null },
  createdBy: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now }
});

const Contest = mongoose.model('Contest', contestSchema);
module.exports = Contest;