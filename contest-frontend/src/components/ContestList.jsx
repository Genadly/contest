import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom'; // ← Добавили для переходов
import { fetchContests, createContest } from '../api/contests';

import ContestForm from './ContestForm';
import { logout } from '../api/auth';           // ← Функция выхода
import ContestCard from './ContestCard';
import styles from './ContestList.module.css';

export default function ContestList({ user, isAdmin, onSelectContest }) {
  const [contests, setContests] = useState([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState(null);

  // Состояние для выпадающего меню
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const navigate = useNavigate();

  // Закрытие меню по клику вне его
  const menuRef = useRef();
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Дебаунс поиска
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 500);
    return () => clearTimeout(timer);
  }, [search]);

  const loadContests = useCallback(async (isNewSearch = false) => {
    if (loading || (!hasMore && !isNewSearch)) return;
    
    setLoading(true);
    setError(null);
    const currentOffset = isNewSearch ? 0 : offset;

    try {
      const { data } = await fetchContests({ 
        search: debouncedSearch, 
        limit: 4, 
        offset: currentOffset 
      });

      if (isNewSearch) {
        setContests(data.items);
        setOffset(4);
      } else {
        setContests(prev => [...prev, ...data.items]);
        setOffset(prev => prev + 4);
      }
      setHasMore(data.hasMore);
    } catch (err) {
      setError('Ошибка при загрузке конкурсов');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, offset, hasMore, loading]);

  useEffect(() => {
    setOffset(0);
    setHasMore(true);
    loadContests(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Бесконечный скролл
  const observer = useRef();
  const lastContestRef = useCallback(node => {
    if (loading) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        loadContests(false);
      }
    });
    if (node) observer.current.observe(node);
  }, [loading, hasMore, loadContests]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleCreateContest = async (contestData) => {
    await createContest(contestData);

    // Обновляем список конкурсов
    const { data } = await fetchContests({
      search: debouncedSearch,
      limit: 4,
      offset: 0
    });

    setContests(data.items);
    setOffset(4);
    setHasMore(data.hasMore);

    setIsCreateModalOpen(false);
  };

  return (
    <div className={styles.container}>
      {/* ХЭДЕР */}
      <header className={styles.header}>
        <div className={styles.leftSection}></div>

        <h1 className={styles.logo}>Momento</h1>

        <div className={styles.rightSection}>
          <div className={styles.profileWrap} ref={menuRef}>
            <button
              className={styles.profileBtn}
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {user?.nickname || 'Гость'}
              <span className={styles.arrow}>
                {isMenuOpen ? '▲' : '▼'}
              </span>
            </button>

            {isMenuOpen && (
              <div className={styles.dropdown}>
                {isAdmin ? (
                  <>
                    <button
                      className={styles.dropItem}
                      onClick={() => {
                        setIsMenuOpen(false);
                        setIsCreateModalOpen(true);
                      }}
                    >
                      ✨ Создать конкурс
                    </button>

                    <button
                      className={styles.dropItem}
                      onClick={() => {
                        setIsMenuOpen(false);
                        navigate('/admin/users');
                      }}
                    >
                      👥 Пользователи
                    </button>
                  </>
                ) : (
                  <button
                    className={styles.dropItem}
                    onClick={() => {
                      setIsMenuOpen(false);
                      navigate('/profile');
                    }}
                  >
                    👤 Мой аккаунт
                  </button>
                )}

                <div className={styles.divider}></div>

                <button
                  className={`${styles.dropItem} ${styles.logout}`}
                  onClick={handleLogout}
                >
                  🚪 Выйти
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {isCreateModalOpen && (
        <div
          className={styles.modalOverlay}
          onClick={() => setIsCreateModalOpen(false)}
        >
          <div
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
          >
            <ContestForm
              onAdd={handleCreateContest}
              onCancel={() => setIsCreateModalOpen(false)}
            />
          </div>
        </div>
      )}

      {/* ПОИСК ПО ЦЕНТРУ */}
      <div className={styles.searchSection}>
        <input 
          type="text" 
          placeholder="Найти свой идеальный конкурс..." 
          className={styles.searchInput}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <p className={styles.error}>{error}</p>}
      
      {/* СЕТКА КОНКУРСОВ (исправлен баг с зависанием) */}
      {contests.length === 0 && !loading ? (
        <div className={styles.emptyState}>
          <p>Ничего не найдено 🔍</p>
          <span>Попробуйте изменить запрос</span>
        </div>
      ) : (
        <div className={styles.grid}>
          {contests.map((contest, index) => {
            if (contests.length === index + 1) {
              return (
                <div ref={lastContestRef} key={contest._id}>
                  <ContestCard contest={contest} onClick={() => onSelectContest(contest._id)} />
                </div>
              );
            }
            return (
              <ContestCard 
                key={contest._id} 
                contest={contest} 
                onClick={() => onSelectContest(contest._id)} 
              />
            );
          })}
        </div>
      )}

      {loading && <p className={styles.loading}>Загрузка...</p>}
      {!hasMore && contests.length > 0 && <p className={styles.endText}>Вы посмотрели все конкурсы</p>}
    </div>
  );
}