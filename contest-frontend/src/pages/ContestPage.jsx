import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { socket } from '../api/socket';
import { getProfile } from '../api/auth';
import { uploadImage } from '../api/upload';
import { addContestEntry, updateContestEntry, deleteContestEntry, deleteContest, voteForEntry, removeVote, moderateContestEntry, updateContest } from '../api/contests';
import styles from './ContestPage.module.css';

export default function ContestPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [contest, setContest] = useState(null);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [voteLoading, setVoteLoading] = useState(false);
  const [voteError, setVoteError] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);

  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [entryDescription, setEntryDescription] = useState('');
  const [entryLoading, setEntryLoading] = useState(false);
  const [entryError, setEntryError] = useState('');

    // Редактирование собственной работы
  const [editingEntry, setEditingEntry] = useState(null);
  const [editSelectedFile, setEditSelectedFile] = useState(null);
  const [editPreviewUrl, setEditPreviewUrl] = useState(null);
  const [editDescription, setEditDescription] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');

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

    // Подключение к комнате конкурса и получение обновлений голосов
  useEffect(() => {
    const joinContest = () => {
      socket.emit('join_contest', id);
    };

    // Если Socket.IO уже подключён — сразу входим в комнату
    if (socket.connected) {
      joinContest();
    } else {
      socket.on('connect', joinContest);
    }

    // Получаем обновлённые счётчики голосов
    const handleVoteUpdated = (data) => {
      if (String(data.contestId) !== String(id)) return;

      setContest((prevContest) => {
        if (!prevContest) return prevContest;

        return {
          ...prevContest,
          votesCount: data.votesCount,
          entries: (prevContest.entries || []).map((entry) => ({
            ...entry,
            voteCount: data.voteCounts[String(entry._id)] || 0
          }))
        };
      });
    };

    socket.on('vote_updated', handleVoteUpdated);

    return () => {
      socket.off('connect', joinContest);
      socket.off('vote_updated', handleVoteUpdated);

      if (socket.connected) {
        socket.emit('leave_contest', id);
      }
    };
  }, [id]);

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

    useEffect(() => {
    return () => {
      if (editPreviewUrl) {
        URL.revokeObjectURL(editPreviewUrl);
      }
    };
  }, [editPreviewUrl]);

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

  const handleOpenEditModal = (entry) => {
    setEditingEntry(entry);
    setEditSelectedFile(null);
    setEditPreviewUrl(null);
    setEditDescription(entry.description || '');
    setEditError('');
  };

  const handleCloseEditModal = () => {
    if (editLoading) return;

    setEditingEntry(null);
    setEditSelectedFile(null);
    setEditPreviewUrl(null);
    setEditDescription('');
    setEditError('');
  };

  const handleEditFileChange = (e) => {
    const file = e.target.files[0];

    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {
      setEditError('Разрешены только JPG, PNG и WebP');
      e.target.value = '';
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setEditError('Размер фотографии не должен превышать 10 МБ');
      e.target.value = '';
      return;
    }

    setEditError('');
    setEditSelectedFile(file);
    setEditPreviewUrl(URL.createObjectURL(file));
  };

  const handleUpdateEntry = async (e) => {
    e.preventDefault();

    if (!editingEntry) return;

    try {
      setEditLoading(true);
      setEditError('');

      const updateData = {
        description: editDescription
      };

      // Загружаем новую фотографию, только если пользователь её выбрал
      if (editSelectedFile) {
        const uploadResponse = await uploadImage(editSelectedFile);
        updateData.photoUrl = uploadResponse.data.url;
      }

      // Отправляем изменения на сервер
      const response = await updateContestEntry(
        id,
        editingEntry._id,
        updateData
      );

      // Обновляем данные конкурса
      setContest(response.data);

      // Закрываем окно редактирования
      setEditingEntry(null);
      setEditSelectedFile(null);
      setEditPreviewUrl(null);
      setEditDescription('');
      setEditError('');

    } catch (error) {
      console.error('Ошибка редактирования работы:', error);

      setEditError(
        error.response?.data?.error ||
        'Не удалось сохранить изменения. Попробуйте ещё раз.'
      );
    } finally {
      setEditLoading(false);
    }
  };

  const handleVote = async (entryId) => {
    if (voteLoading) return;

    setVoteLoading(true);
    setVoteError('');

    try {
      const response = await voteForEntry(id, entryId);
      setContest(response.data);
    } catch (error) {
      console.error('Ошибка голосования:', error.response?.data || error);

      setVoteError(
        error.response?.data?.error ||
        error.response?.data?.message ||
        'Не удалось проголосовать'
      );
    } finally {
      setVoteLoading(false);
    }
  };

  const handleRemoveVote = async () => {
    if (voteLoading) return;

    setVoteLoading(true);
    setVoteError('');

    try {
      const response = await removeVote(id);
      setContest(response.data);
    } catch (error) {
      console.error('Ошибка отмены голоса:', error.response?.data || error);

      setVoteError(
        error.response?.data?.error ||
        error.response?.data?.message ||
        'Не удалось отменить голос'
      );
    } finally {
      setVoteLoading(false);
    }
  };

  // Одобрение или отклонение работы администратором
  const handleModerateEntry = async (entryId, status) => {
    try {
      const response = await moderateContestEntry(id, entryId, status);

      setContest(response.data);
    } catch (error) {
      console.error('Ошибка модерации работы:', error);

      alert(
        error.response?.data?.error ||
        'Не удалось изменить статус работы'
      );
    }
  };

  const handleChangeContestStatus = async (status) => {
    if (statusLoading) return;

    if (status === 'finished') {
      const confirmed = window.confirm(
        'Вы действительно хотите завершить конкурс? После завершения голосование будет недоступно.'
      );

      if (!confirmed) {
        setShowStatusMenu(false);
        return;
      }
    }

  try {
    setStatusLoading(true);

    const response = await updateContest(id, { status });

    setContest(response.data);
    setShowStatusMenu(false);
  } catch (error) {
    console.error('Ошибка изменения статуса конкурса:', error);

    alert(
      error.response?.data?.error ||
      'Не удалось изменить статус конкурса'
    );
  } finally {
    setStatusLoading(false);
  }
};

  const handleDeleteContest = async () => {
    const confirmed = window.confirm(
      `Вы действительно хотите удалить конкурс «${contest.title}»? Все работы и голоса этого конкурса также будут удалены. Это действие нельзя отменить.`
    );

    if (!confirmed) return;

    try {
      await deleteContest(id);
      navigate('/');
    } catch (error) {
      console.error('Ошибка удаления конкурса:', error);

      alert(
        error.response?.data?.error ||
        'Не удалось удалить конкурс'
      );
    }
  };

  const handleDeleteEntry = async (entryId) => {
    const confirmed = window.confirm(
      'Вы действительно хотите удалить эту работу? Это действие нельзя отменить.'
    );

    if (!confirmed) return;

    try {
      const response = await deleteContestEntry(id, entryId);

      // Обновляем конкурс после удаления
      setContest(response.data);

    } catch (error) {
      console.error('Ошибка удаления работы:', error);

      alert(
        error.response?.data?.error ||
        'Не удалось удалить работу'
      );
    }
  };

  if (loading) {
    return <div className={styles.loader}>Загрузка конкурса...</div>;
  }

  if (!contest || !user) return null;

  const isAdmin = user.role === 'admin';
  const entries = contest.entries || [];

  const now = Date.now();
  const startTime = new Date(contest.startDate).getTime();
  const endTime = new Date(contest.endDate).getTime();

  const canEditEntries =
    contest.status === 'active' &&
    Number.isFinite(startTime) &&
    Number.isFinite(endTime) &&
    now >= startTime &&
    now <= endTime;

  const approvedEntries = entries.filter(
    (entry) => entry.status === 'approved'
  );

  const maxVotes = Math.max(
    0,
    ...approvedEntries.map((entry) => entry.voteCount || 0)
  );

  const winningEntries = approvedEntries.filter(
    (entry) => maxVotes > 0 && (entry.voteCount || 0) === maxVotes
  );

  const isTie = winningEntries.length > 1;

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

          {contest.tags?.length > 0 && (
            <div className={styles.tags}>
              {contest.tags.map((tag, index) => (
                <span key={`${tag}-${index}`} className={styles.tag}>
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <div className={styles.metaRow}>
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

            {isAdmin && (
              <div className={styles.finishContestWrapper}>
                <div className={styles.statusControl}>
                  <button
                    type="button"
                    className={styles.rejectEntryBtn}
                    onClick={() => setShowStatusMenu((prev) => !prev)}
                    disabled={statusLoading}
                  >
                    {statusLoading ? 'Сохранение...' : 'Выбрать статус'}
                  </button>

                  {showStatusMenu && (
                    <div className={styles.statusMenu}>
                      <button
                        type="button"
                        onClick={() => handleChangeContestStatus('draft')}
                        disabled={statusLoading || contest.status === 'draft'}
                      >
                        Черновик
                      </button>

                      <button
                        type="button"
                        onClick={() => handleChangeContestStatus('active')}
                        disabled={statusLoading || contest.status === 'active'}
                      >
                        Активный
                      </button>

                      <button
                        type="button"
                        onClick={() => handleChangeContestStatus('finished')}
                        disabled={statusLoading || contest.status === 'finished'}
                      >
                        Завершить
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className={styles.deleteContestBtn}
                  onClick={handleDeleteContest}
                >
                  Удалить конкурс
                </button>
              </div>
            )}
          </div>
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

        {voteError && (
          <p className={styles.formError}>
            {voteError}
          </p>
        )}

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
                className={`${styles.entryCard} ${
                  contest.status === 'finished' &&
                  winningEntries.some(
                    (winner) => String(winner._id) === String(entry._id)
                  )
                    ? isTie
                      ? styles.tieEntryCard
                      : styles.winnerEntryCard
                    : ''
                }`}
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

                    <div className={styles.entryActions}>
                      {/* Кнопки модерации для администратора */}
                      {isAdmin && entry.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            className={styles.approveEntryBtn}
                            onClick={() => handleModerateEntry(entry._id, 'approved')}
                          >
                            Одобрить
                          </button>

                          <button
                            type="button"
                            className={styles.rejectEntryBtn}
                            onClick={() => handleModerateEntry(entry._id, 'rejected')}
                          >
                            Отклонить
                          </button>
                        </>
                      )}
                      {/* Возврат одобренной работы на модерацию */}
                      {isAdmin && entry.status === 'approved' && (
                        <button
                          type="button"
                          className={styles.rejectEntryBtn}
                          onClick={() => handleModerateEntry(entry._id, 'pending')}
                        >
                          Вернуть на модерацию
                        </button>
                      )}
                      {!isAdmin && String(entry.authorId) !== String(user?.id) &&
                        entry.status === 'approved' &&
                        contest.status === 'active' && (
                          <button
                            type="button"
                            className={entry.hasVoted ? styles.votedEntryBtn : styles.voteEntryBtn}
                            onClick={() =>
                              entry.hasVoted
                                ? handleRemoveVote()
                                : handleVote(entry._id)
                            }
                            disabled={voteLoading}
                          >
                            {voteLoading
                              ? '...'
                              : entry.hasVoted
                                ? 'Отменить голос'
                                : 'Голосовать'}
                          </button>
                        )}
                      {String(entry.authorId) === String(user?.id) && canEditEntries && (
                        <button
                          type="button"
                          className={styles.editEntryBtn}
                          onClick={() => handleOpenEditModal(entry)}
                        >
                          Редактировать
                        </button>
                      )}

                      {(isAdmin || String(entry.authorId) === String(user?.id)) && (
                        <button
                          type="button"
                          className={styles.deleteEntryBtn}
                          onClick={() => handleDeleteEntry(entry._id)}
                        >
                          Удалить
                        </button>
                      )}
                    </div>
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

      {/* ФОРМА РЕДАКТИРОВАНИЯ РАБОТЫ */}
      {editingEntry && (
        <div
          className={styles.modalOverlay}
          onClick={handleCloseEditModal}
        >
          <div
            className={styles.entryModal}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2>Редактировать работу</h2>

              <button
                type="button"
                className={styles.modalClose}
                onClick={handleCloseEditModal}
                disabled={editLoading}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleUpdateEntry}>
              <label className={styles.uploadLabel}>
                Новая фотография (необязательно)

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleEditFileChange}
                  disabled={editLoading}
                />
              </label>

              <div className={styles.previewWrapper}>
                <img
                  src={editPreviewUrl || editingEntry.photoUrl}
                  alt="Предпросмотр работы"
                  className={styles.previewImage}
                />
              </div>

              <label className={styles.descriptionLabel}>
                Описание работы

                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Расскажите о своей фотографии..."
                  rows={4}
                  maxLength={1000}
                  disabled={editLoading}
                />
              </label>

              {editError && (
                <p className={styles.formError}>
                  {editError}
                </p>
              )}

              <button
                type="submit"
                className={styles.submitEntryBtn}
                disabled={editLoading}
              >
                {editLoading
                  ? 'Сохранение...'
                  : 'Сохранить изменения'}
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



