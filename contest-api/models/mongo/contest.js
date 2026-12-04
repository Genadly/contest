const mongoose = require('mongoose');

// Работа участника
const entrySchema = new mongoose.Schema({
  authorId: {
    type: Number,
    required: true
  },

  authorName: {
    type: String,
    required: true,
    trim: true
  },

  photoUrl: {
    type: String,
    required: true
  },

  description: {
    type: String,
    default: '',
    trim: true
  },

  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },

  submittedAt: {
    type: Date,
    default: Date.now
  }
});

// Голос
const voteSchema = new mongoose.Schema({
  userId: {
    type: Number,
    required: true
  },

  entryId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  }
});

// Конкурс
const contestSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },

  description: {
    type: String,
    required: true,
    trim: true
  },

  coverImage: {
    type: String,
    default: ''
  },

  startDate: {
    type: Date,
    required: true
  },

  endDate: {
    type: Date,
    required: true,
    validate: {
      validator(value) {
        return !this.startDate || value >= this.startDate;
      },
      message: 'Дата окончания не может быть раньше даты начала'
    }
  },

  status: {
    type: String,
    enum: ['draft', 'active', 'finished'],
    default: 'draft'
  },

  tags: {
    type: [String],
    default: []
  },

  entries: {
    type: [entrySchema],
    default: []
  },

  votes: {
    type: [voteSchema],
    default: []
  },

  winnerId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },

  createdBy: {
    type: Number,
    required: true
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

const Contest = mongoose.model('Contest', contestSchema);

module.exports = Contest;