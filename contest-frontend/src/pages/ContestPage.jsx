import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { getProfile } from '../api/auth';
import { uploadImage } from '../api/upload';
import { addContestEntry } from '../api/contests';
import styles from './ContestPage.module.css';

export default function ContestPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [contest, setContest] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(null);

  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [entryDescription, setEntryDescription] = useState('');
  const [entryLoading, setEntryLoading] = useState(false);
  const [entryError, setEntryError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadContest = async () => {
      try {
        const [contestRes, userData] = await Promise.all([
          api.get(`/contests/${id}`),
          getProfile()
        ]);

        if (!isMounted) return;

        setContest(contestRes.data);
        setUser(userData);
      } catch (error) {
        console.error('Ошибка загрузки конкурса:', error);
        navigate('/');
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadContest();

    return () => {
      isMounted = false;
    };
  }, [id, navigate]);

    useEffect(() => {
    if (!selectedImage) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedImage(null);
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedImage]);

    useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const formatDate = (date) => {
    if (!date) return 'Не указана';

    return new Date(date).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  const getStatusLabel = (status) => {
    const statuses = {
      draft: 'Черновик',
      active: 'Активный',
      finished: 'Завершён'
    };

    return statuses[status] || status;
  };

  const getEntryStatusLabel = (status) => {
    const statuses = {
      pending: 'На модерации',
      approved: 'Одобрена',
      rejected: 'Отклонена'
    };

    return statuses[status] || status;
  };


const handleFileChange = (e) => {
  const file = e.target.files[0];

  if (!file) return;

  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ];

  if (!allowedTypes.includes(file.type)) {
    setEntryError('Разрешены только JPG, PNG и WebP');
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    setEntryError('Размер фотографии не должен превышать 10 МБ');
    return;
  }

  setEntryError('');
  setSelectedFile(file);
  setPreviewUrl(URL.createObjectURL(file));
};

const handleCloseEntryModal = () => {
  setIsEntryModalOpen(false);
  setSelectedFile(null);
  setPreviewUrl(null);
  setEntryDescription('');
  setEntryError('');
};

const handleSubmitEntry = async (e) => {
  e.preventDefault();

  if (!selectedFile) {
    setEntryError('Сначала выберите фотографию');
    return;
  }

  try {
    setEntryLoading(true);
    setEntryError('');

    // 1. Загружаем фотографию в Cloudinary
    const uploadResponse = await uploadImage(selectedFile);
    const photoUrl = uploadResponse.data.url;

    // 2. Отправляем работу в конкурс
    await addContestEntry(id, {
      photoUrl,
      description: entryDescription
    });

    // 3. Обновляем информацию о конкурсе
    const contestResponse = await api.get(`/contests/${id}`);
    setContest(contestResponse.data);

    // 4. Закрываем форму и очищаем поля
    setIsEntryModalOpen(false);
    setSelectedFile(null);
    setPreviewUrl(null);
    setEntryDescription('');

  } catch (error) {
    console.error('Ошибка отправки работы:', error);

    setEntryError(
      error.response?.data?.error ||
      'Не удалось отправить работу. Попробуйте ещё раз.'
    );
  } finally {
    setEntryLoading(false);
  }
};

  if (loading) {
    return <div className={styles.loader}>Загрузка конкурса...</div>;
  }

  if (!contest || !user) return null;

  const isAdmin = user.role === 'admin';
  const entries = contest.entries || [];

  return (
    <main className={styles.container}>
      <button
        className={styles.backBtn}
        onClick={() => navigate('/')}
      >
        ← Назад к конкурсам
      </button>

      {/* ИНФОРМАЦИЯ О КОНКУРСЕ */}
      <section className={styles.contestHeader}>
        {contest.coverImage && (
          <img
            className={styles.coverImage}
            src={contest.coverImage}
            alt={contest.title}
          />
        )}

        <div className={styles.contestInfo}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{contest.title}</h1>

            <span className={`${styles.status} ${styles[contest.status]}`}>
              {getStatusLabel(contest.status)}
            </span>
          </div>

          <p className={styles.description}>
            {contest.description}
          </p>

          <div className={styles.meta}>
            <span>
              Начало: {formatDate(contest.startDate)}
            </span>

            <span>
              Окончание: {formatDate(contest.endDate)}
            </span>

            <span>
              Работ: {contest.entriesCount ?? entries.length}
            </span>

            <span>
              Голосов: {contest.votesCount ?? 0}
            </span>
          </div>

          {contest.tags?.length > 0 && (
            <div className={styles.tags}>
              {contest.tags.map((tag, index) => (
                <span key={`${tag}-${index}`} className={styles.tag}>
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ГАЛЕРЕЯ РАБОТ */}
      <section className={styles.gallerySection}>
        <div className={styles.galleryHeading}>
          <h2>Работы участников</h2>

          {!isAdmin && contest.status === 'active' && (
            <button
              type="button"
              className={styles.addEntryBtn}
              onClick={() => setIsEntryModalOpen(true)}
            >
              + Добавить работу
            </button>
          )}
        </div>

        {entries.length === 0 ? (
          <div className={styles.emptyState}>
            <h3>Пока нет работ</h3>
            <p>
              Здесь появятся фотографии участников конкурса.
            </p>
          </div>
        ) : (
          <div className={styles.gallery}>
            {entries.map((entry) => (
              <article
                key={entry._id}
                className={styles.entryCard}
              >
                <div className={styles.imageWrapper}>
                  <button
                    type="button"
                    className={styles.imageButton}
                    onClick={() =>
                      setSelectedImage({
                        url: entry.photoUrl,
                        authorName: entry.authorName
                      })
                    }
                    aria-label={`Открыть фотографию автора ${entry.authorName}`}
                  >
                    <img
                      src={entry.photoUrl}
                      alt={`Работа пользователя ${entry.authorName}`}
                      className={styles.entryImage}
                      loading="lazy"
                    />
                  </button>

                  {(isAdmin || String(entry.authorId) === String(user?.id)) && (
                    <span
                      className={`${styles.entryStatus} ${styles[entry.status]}`}
                    >
                      {getEntryStatusLabel(entry.status)}
                    </span>
                  )}
                </div>

                <div className={styles.entryInfo}>
                  <h3>{entry.authorName}</h3>

                  {entry.description && (
                    <p className={styles.entryDescription}>
                      {entry.description}
                    </p>
                  )}

                  <div className={styles.entryFooter}>
                    <span className={styles.voteCount}>
                      ♥ {entry.voteCount || 0}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>


      {/* ФОРМА ДОБАВЛЕНИЯ РАБОТЫ */}
      {isEntryModalOpen && (
        <div
          className={styles.modalOverlay}
          onClick={handleCloseEntryModal}
        >
          <div
            className={styles.entryModal}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2>Добавить работу</h2>

              <button
                type="button"
                className={styles.modalClose}
                onClick={handleCloseEntryModal}
                disabled={entryLoading}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitEntry}>
              <label className={styles.uploadLabel}>
                Фотография

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  disabled={entryLoading}
                />
              </label>

              {previewUrl && (
                <div className={styles.previewWrapper}>
                  <img
                    src={previewUrl}
                    alt="Предпросмотр работы"
                    className={styles.previewImage}
                  />
                </div>
              )}

              <label className={styles.descriptionLabel}>
                Описание работы

                <textarea
                  value={entryDescription}
                  onChange={(e) =>
                    setEntryDescription(e.target.value)
                  }
                  placeholder="Расскажите о своей фотографии..."
                  rows={4}
                  maxLength={1000}
                  disabled={entryLoading}
                />
              </label>

              {entryError && (
                <p className={styles.formError}>
                  {entryError}
                </p>
              )}

              <button
                type="submit"
                className={styles.submitEntryBtn}
                disabled={entryLoading || !selectedFile}
              >
                {entryLoading
                  ? 'Отправка...'
                  : 'Отправить на модерацию'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ПОЛНОЭКРАННЫЙ ПРОСМОТР ФОТОГРАФИИ */}
      {selectedImage && (
        <div
          className={styles.lightbox}
          onClick={() => setSelectedImage(null)}
        >
          <button
            type="button"
            className={styles.closeLightbox}
            onClick={() => setSelectedImage(null)}
            aria-label="Закрыть фотографию"
          >
            ×
          </button>

          <img
            src={selectedImage.url}
            alt={`Работа автора ${selectedImage.authorName}`}
            className={styles.lightboxImage}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </main>
  );
}
