
import { useState } from 'react';
import styles from './ContestForm.module.css';

const getDateValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

export default function ContestForm({ onAdd, onCancel }) {
  const today = new Date();
  const nextWeek = new Date(today);
  nextWeek.setDate(nextWeek.getDate() + 7);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(getDateValue(today));
  const [endDate, setEndDate] = useState(getDateValue(nextWeek));
  const [tags, setTags] = useState('');
  const [status, setStatus] = useState('draft');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim() || !description.trim()) {
      setError('Заполните название и описание конкурса');
      return;
    }

    if (!startDate || !endDate || endDate < startDate) {
      setError('Дата окончания не может быть раньше даты начала');
      return;
    }

    const contestData = {
      title: title.trim(),
      description: description.trim(),
      startDate: new Date(`${startDate}T00:00:00`).toISOString(),
      endDate: new Date(`${endDate}T23:59:59`).toISOString(),
      status,
      tags: tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)
    };

    try {
      setLoading(true);
      await onAdd(contestData);
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Не удалось создать конкурс. Попробуйте ещё раз.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.heading}>
        <h2>Создание конкурса</h2>
        <p>Заполните информацию о новом фотоконкурсе</p>
      </div>

      <div className={styles.field}>
        <label htmlFor="contest-title">Название конкурса</label>
        <input
          id="contest-title"
          className={styles.input}
          type="text"
          placeholder="Например, Магия зимы"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={100}
          required
        />
      </div>

      <div className={styles.field}>
        <label htmlFor="contest-description">Описание</label>
        <textarea
          id="contest-description"
          className={styles.textarea}
          placeholder="Расскажите участникам о конкурсе..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          maxLength={2000}
          required
        />
      </div>

      <div className={styles.dateRow}>
        <div className={styles.field}>
          <label htmlFor="contest-start">Дата начала</label>
          <input
            id="contest-start"
            className={styles.input}
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="contest-end">Дата окончания</label>
          <input
            id="contest-end"
            className={styles.input}
            type="date"
            value={endDate}
            min={startDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
          />
        </div>
      </div>

      <div className={styles.field}>
        <label htmlFor="contest-tags">Теги</label>
        <input
          id="contest-tags"
          className={styles.input}
          type="text"
          placeholder="Природа, Пейзаж, Город"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
        />
        <span className={styles.hint}>
          Разделяйте теги запятыми
        </span>
      </div>

      <div className={styles.field}>
        <label htmlFor="contest-status">Статус конкурса</label>
        <select
          id="contest-status"
          className={styles.input}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="draft">Черновик</option>
          <option value="active">Активный</option>
        </select>
      </div>

      {error && (
        <div className={styles.error}>
          {error}
        </div>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.cancelButton}
          onClick={onCancel}
          disabled={loading}
        >
          Отмена
        </button>

        <button
          type="submit"
          className={styles.button}
          disabled={loading}
        >
          {loading ? 'Создание...' : 'Создать конкурс'}
        </button>
      </div>
    </form>
  );
}
