import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ContestList from '../components/ContestList';
import { getProfile } from '../api/auth';
import styles from './HomePage.module.css'; // Создадим файл стилей

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // Добавили состояние загрузки
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return navigate('/login');
    
    getProfile()
      .then((data) => setUser(data))
      .catch(() => navigate('/login'))
      .finally(() => setLoading(false)); // Выключаем загрузку в любом случае
  }, [navigate]);

  // Красивый экран загрузки вместо белого фона
  if (loading) {
    return (
      <div className={styles.loaderContainer}>
        <div className={styles.spinner}></div>
        <p>Загрузка...</p>
      </div>
    );
  }

  if (!user) return null; // Если юзера нет (идет редирект), ничего не рендерим

  return (
    <ContestList 
      user={user} 
      isAdmin={user.role === 'admin'} 
      onSelectContest={(id) => navigate(`/contest/${id}`)}
    />
  );
}