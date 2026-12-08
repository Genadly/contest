
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getProfile, logout } from '../api/auth';
import { updateMyProfile, deleteMyAccount } from '../api/users';
import { fetchMyEntries } from '../api/contests';
import styles from './ProfilePage.module.css';

export default function ProfilePage() {
    const [user, setUser] = useState(null);
    const [myEntries, setMyEntries] = useState([]);
    const [entriesLoading, setEntriesLoading] = useState(true);
    const [entriesError, setEntriesError] = useState('');
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [nickname, setNickname] = useState('');
    const [email, setEmail] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [password, setPassword] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [passwordSuccess, setPasswordSuccess] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [deletePassword, setDeletePassword] = useState('');
    const [deleteError, setDeleteError] = useState('');
    const [deleting, setDeleting] = useState(false);
    const navigate = useNavigate();

  useEffect(() => {
    getProfile()
      .then((data) => setUser(data))
      .catch(() => navigate('/login'))
      .finally(() => setLoading(false));
  }, [navigate]);

  useEffect(() => {
    fetchMyEntries()
        .then((response) => {
        setMyEntries(response.data.items || []);
        })
        .catch((err) => {
        setEntriesError(
            err.response?.data?.error || 'Не удалось загрузить ваши работы'
        );
        })
        .finally(() => setEntriesLoading(false));
    }, []);

  if (loading) {
    return <div className={styles.page}>Загрузка...</div>;
  }

  if (!user) return null;

  const allEntries = myEntries.flatMap((contestGroup) =>
    contestGroup.entries.map((entry) => ({
        ...entry,
        contestId: contestGroup.contestId,
        contestTitle: contestGroup.contestTitle
    }))
    );

    const entriesPerPage = 5;
    const totalPages = Math.ceil(allEntries.length / entriesPerPage);

    const paginatedEntries = allEntries.slice(
    (currentPage - 1) * entriesPerPage,
    currentPage * entriesPerPage
    );

  const handleSave = async (e) => {
    e.preventDefault();

    setError('');
    setSuccess('');
    setSaving(true);

    try {
        const { data } = await updateMyProfile({
        nickname,
        email
        });

        setUser(data.user);
        setEditing(false);
        setSuccess('Данные успешно обновлены');
    } catch (err) {
        setError(
        err.response?.data?.error || 'Не удалось обновить данные'
        );
    } finally {
        setSaving(false);
    }
    };

  const handlePasswordChange = async (e) => {
    e.preventDefault();

    setPasswordError('');
    setPasswordSuccess('');

    if (password.length < 6) {
        setPasswordError('Пароль должен содержать минимум 6 символов');
        return;
    }

    if (password !== confirmPassword) {
        setPasswordError('Пароли не совпадают');
        return;
    }

    setSaving(true);

    try {
        await updateMyProfile({ currentPassword, password });
        setCurrentPassword('');
        setPassword('');
        setConfirmPassword('');
        setPasswordSuccess('Пароль успешно изменён');
    } catch (err) {
        setPasswordError(
        err.response?.data?.error || 'Не удалось изменить пароль'
        );
    } finally {
        setSaving(false);
    }
    };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();

    setDeleteError('');
    setDeleting(true);

    try {
        await deleteMyAccount(deletePassword);

        logout();
        navigate('/login', { replace: true });
    } catch (err) {
        setDeleteError(
        err.response?.data?.error || 'Не удалось удалить аккаунт'
        );
    } finally {
        setDeleting(false);
    }
    };

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <button
          className={styles.backButton}
          onClick={() => navigate('/')}
        >
          ← На главную
        </button>

        <h1 className={styles.title}>Мой аккаунт</h1>
        <div className={styles.profileLayout}>
            <div className={styles.profileSidebar}>

            <section className={styles.profileCard}>
            <h2>Личные данные</h2>

            {editing ? (
                <form onSubmit={handleSave}>
                <div className={styles.formGroup}>
                    <label>Никнейм</label>
                    <input
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    required
                    />
                </div>

                <div className={styles.formGroup}>
                    <label>Email</label>
                    <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    />
                </div>

                {error && <p className={styles.error}>{error}</p>}

                <div className={styles.actions}>
                    <button type="submit" disabled={saving}>
                    {saving ? 'Сохранение...' : 'Сохранить'}
                    </button>

                    <button
                    type="button"
                    onClick={() => {
                        setNickname(user.nickname);
                        setEmail(user.email);
                        setEditing(false);
                        setError('');
                    }}
                    >
                    Отмена
                    </button>
                </div>
                </form>
            ) : (
                <>
                <div className={styles.infoRow}>
                    <span>Никнейм</span>
                    <strong>{user.nickname}</strong>
                </div>

                <div className={styles.infoRow}>
                    <span>Email</span>
                    <strong>{user.email}</strong>
                </div>

                <div className={styles.infoRow}>
                    <span>Роль</span>
                    <strong>
                    {user.role === 'admin' ? 'Администратор' : 'Пользователь'}
                    </strong>
                </div>

                <div className={styles.infoRow}>
                    <span>Дата регистрации</span>
                    <strong>
                    {user.createdAt
                        ? new Date(user.createdAt).toLocaleDateString('ru-RU')
                        : '—'}
                    </strong>
                </div>

                <button
                    className={styles.editButton}
                    onClick={() => {
                    setNickname(user.nickname);
                    setEmail(user.email);
                    setEditing(true);
                    setSuccess('');
                    }}
                >
                    Изменить данные
                </button>
                </>
            )}

            {success && <p className={styles.success}>{success}</p>}
            </section>
            <section className={styles.profileCard}>
            <h2>Изменение пароля</h2>

            <form onSubmit={handlePasswordChange}>
                <div className={styles.formGroup}>
                <label>Текущий пароль</label>
                <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Введите текущий пароль"
                    required
                />
                </div>
                <div className={styles.formGroup}>
                <label>Новый пароль</label>
                <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Минимум 6 символов"
                    minLength={6}
                    required
                />
                </div>

                <div className={styles.formGroup}>
                <label>Повторите новый пароль</label>
                <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Повторите пароль"
                    required
                />
                </div>

                {passwordError && (
                <p className={styles.error}>{passwordError}</p>
                )}

                {passwordSuccess && (
                <p className={styles.success}>{passwordSuccess}</p>
                )}

                <button
                className={styles.editButton}
                type="submit"
                disabled={saving}
                >
                {saving ? 'Сохранение...' : 'Изменить пароль'}
                </button>
            </form>
            </section>
            <section className={`${styles.profileCard} ${styles.deleteAccountCard}`}>
            <h2>Удаление аккаунта</h2>

            <p>
                Вы можете удалить свой аккаунт. Ваши работы и голоса будут удалены безвозвратно.
            </p>

            <button
                type="button"
                className={styles.deleteAccountButton}
                onClick={() => {
                setDeletePassword('');
                setDeleteError('');
                setDeleteModalOpen(true);
                }}
            >
                Удалить аккаунт
            </button>
            </section>
        </div>
        <section className={`${styles.profileCard} ${styles.profileWorks}`}>

        {entriesLoading ? (
            <p>Загрузка работ...</p>
        ) : entriesError ? (
            <p className={styles.error}>{entriesError}</p>
        ) : myEntries.length === 0 ? (
            <p>Вы пока не отправляли работы на конкурсы.</p>
        ) : (
            <div className={styles.myEntries}>
            <div className={styles.worksHeader}>
                <div>
                <h2>Мои работы</h2>
                <p>Всего работ: {allEntries.length}</p>
                </div>

                <span className={styles.worksCount}>
                {allEntries.length}
                </span>
            </div>

            <div className={styles.worksList}>
                {paginatedEntries.map((entry) => (
                <article key={entry._id} className={styles.myEntry}>
                    <img
                    src={entry.photoUrl}
                    alt="Моя работа"
                    className={styles.myEntryImage}
                    />

                    <div className={styles.myEntryInfo}>
                    <h3>{entry.contestTitle}</h3>

                    <p className={styles.entryDescription}>
                        {entry.description || 'Без описания'}
                    </p>

                    <span className={`${styles.entryStatus} ${styles[`status_${entry.status}`]}`}>
                        {{
                        pending: 'Ожидает модерации',
                        approved: 'Одобрена',
                        rejected: 'Отклонена'
                        }[entry.status] || entry.status}
                    </span>

                    <div className={styles.entryMeta}>
                        <span>Голоса: {entry.voteCount || 0}</span>

                        <span>
                        {entry.submittedAt
                            ? new Date(entry.submittedAt).toLocaleDateString('ru-RU')
                            : '—'}
                        </span>
                    </div>

                    <button
                        type="button"
                        className={styles.openContestButton}
                        onClick={() => navigate(`/contest/${entry.contestId}`)}
                    >
                        Открыть конкурс →
                    </button>
                    </div>
                </article>
                ))}
            </div>

            {totalPages > 1 && (
                <div className={styles.pagination}>
                <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((page) => page - 1)}
                >
                    ← Назад
                </button>

                <span>
                    Страница {currentPage} из {totalPages}
                </span>

                <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((page) => page + 1)}
                >
                    Далее →
                </button>
                </div>
            )}

            {currentPage === totalPages && (
                <p className={styles.allWorksMessage}>
                Это все ваши работы
                </p>
            )}
            </div>
        )}
        </section>
        </div>
      </div>
      {deleteModalOpen && (
        <div className={styles.modalOverlay}>
            <div className={styles.deleteModal}>
            <h2>Удалить аккаунт?</h2>

            <p>
                Это действие необратимо. Ваш профиль, работы и голоса будут удалены без возможности восстановления.
            </p>

            <form onSubmit={handleDeleteAccount}>
                <div className={styles.formGroup}>
                <label>Введите текущий пароль</label>

                <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Текущий пароль"
                    required
                    autoComplete="current-password"
                />
                </div>

                {deleteError && (
                <p className={styles.error}>{deleteError}</p>
                )}

                <div className={styles.actions}>
                <button
                    type="submit"
                    className={styles.confirmDeleteButton}
                    disabled={deleting}
                >
                    {deleting ? 'Удаление...' : 'Да, удалить аккаунт'}
                </button>

                <button
                    type="button"
                    disabled={deleting}
                    onClick={() => {
                    setDeleteModalOpen(false);
                    setDeletePassword('');
                    setDeleteError('');
                    }}
                >
                    Отмена
                </button>
                </div>
            </form>
            </div>
        </div>
        )}
    </main>
  );
}
