
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getProfile, logout } from '../api/auth';
import {
  fetchUsers,
  updateUserRole,
  deleteUser
} from '../api/users';
import styles from './AdminUsersPage.module.css';

export default function AdminUsersPage() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState('');

  // Проверяем текущего пользователя
  useEffect(() => {
    getProfile()
      .then((data) => {
        if (data.role !== 'admin') {
          navigate('/', { replace: true });
          return;
        }

        setUser(data);
      })
      .catch(() => navigate('/login', { replace: true }));
  }, [navigate]);

  // Задержка поиска
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  // Загрузка пользователей
  const loadUsers = useCallback(async () => {
    if (!user || user.role !== 'admin') return;

    setLoading(true);
    setError('');

    try {
      const { data } = await fetchUsers({
        search: debouncedSearch,
        page
      });

      setUsers(data.items);
      setTotal(data.total);
      setTotalPages(Math.max(1, data.totalPages));
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Не удалось загрузить пользователей'
      );
    } finally {
      setLoading(false);
    }
  }, [user, debouncedSearch, page]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Изменение роли
  const handleRoleChange = async (targetUser, newRole) => {
    if (targetUser.id === user.id) return;
    if (targetUser.role === newRole) return;

    setActionId(targetUser.id);
    setError('');

    try {
      const { data } = await updateUserRole(
        targetUser.id,
        newRole
      );

      setUsers((prev) =>
        prev.map((item) =>
          item.id === targetUser.id
            ? { ...item, role: data.user.role }
            : item
        )
      );
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Не удалось изменить роль'
      );
    } finally {
      setActionId(null);
    }
  };

  // Удаление пользователя
  const handleDelete = async (targetUser) => {
    if (targetUser.id === user.id) return;

    const confirmed = window.confirm(
      `Удалить пользователя ${targetUser.nickname}?`
    );

    if (!confirmed) return;

    setActionId(targetUser.id);
    setError('');

    try {
      await deleteUser(targetUser.id);

      const remaining = users.filter(
        (item) => item.id !== targetUser.id
      );

      setUsers(remaining);
      setTotal((prev) => Math.max(0, prev - 1));

      // Если удалили последнего пользователя на странице,
      // переходим на предыдущую страницу
      if (remaining.length === 0 && page > 1) {
        setPage((prev) => prev - 1);
      }
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Не удалось удалить пользователя'
      );
    } finally {
      setActionId(null);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) {
    return (
      <div className={styles.loader}>
        Проверка доступа...
      </div>
    );
  }

  return (
    <main className={styles.container}>
      <header className={styles.header}>
        <button
          className={styles.backButton}
          onClick={() => navigate('/')}
        >
          ← На главную
        </button>

        <h1 className={styles.logo}>Momento</h1>

        <button
          className={styles.logoutButton}
          onClick={handleLogout}
        >
          Выйти
        </button>
      </header>

      <section className={styles.content}>
        <div className={styles.heading}>
          <div>
            <p className={styles.overline}>
              ПАНЕЛЬ АДМИНИСТРАТОРА
            </p>
            <h2>Пользователи</h2>
            <p className={styles.subtitle}>
              Управление аккаунтами и правами доступа
            </p>
          </div>

          <div className={styles.total}>
            <span>Всего пользователей</span>
            <strong>{total}</strong>
          </div>
        </div>

        <input
          className={styles.search}
          type="text"
          placeholder="Поиск по никнейму или email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {error && (
          <div className={styles.error}>
            {error}
          </div>
        )}

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Пользователь</th>
                <th>Email</th>
                <th>Дата регистрации</th>
                <th>Роль</th>
                <th>Действия</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className={styles.message}>
                    Загрузка пользователей...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="6" className={styles.message}>
                    Пользователи не найдены
                  </td>
                </tr>
              ) : (
                users.map((item) => {
                  const isSelf = item.id === user.id;
                  const isBusy = actionId === item.id;

                  return (
                    <tr key={item.id}>
                      <td className={styles.id}>
                        #{item.id}
                      </td>

                      <td className={styles.nickname}>
                        {item.nickname}
                        {isSelf && (
                          <span className={styles.you}>
                            Вы
                          </span>
                        )}
                      </td>

                      <td>{item.email}</td>

                      <td>
                        {new Date(item.createdAt).toLocaleDateString(
                          'ru-RU'
                        )}
                      </td>

                      <td>
                        <select
                          className={styles.roleSelect}
                          value={item.role}
                          disabled={isSelf || isBusy}
                          onChange={(e) =>
                            handleRoleChange(item, e.target.value)
                          }
                        >
                          <option value="user">Пользователь</option>
                          <option value="admin">Администратор</option>
                        </select>
                      </td>

                      <td>
                        <button
                          className={styles.deleteButton}
                          disabled={isSelf || isBusy}
                          onClick={() => handleDelete(item)}
                        >
                          {isBusy ? '...' : 'Удалить'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <footer className={styles.pagination}>
          <span>
            Страница {page} из {totalPages}
          </span>

          <div>
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((prev) => prev - 1)}
            >
              Назад
            </button>

            <button
              disabled={page >= totalPages || loading}
              onClick={() => setPage((prev) => prev + 1)}
            >
              Далее
            </button>
          </div>
        </footer>
      </section>
    </main>
  );
}
