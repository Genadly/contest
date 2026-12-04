import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { getProfile } from '../api/auth';
import ContestItem from '../components/ContestItem';
import styles from './ContestPage.module.css';

export default function ContestPage() {
  const { id } = useParams(); // Берем ID из URL
  const navigate = useNavigate();
  const [contest, setContest] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Загружаем и конкурс, и профиль юзера
    Promise.all([api.get(`/contests/${id}`), getProfile()])
      .then(([contestRes, userData]) => {
        setContest(contestRes.data);
        setUser(userData);
      })
      .catch(() => navigate('/'))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  if (loading) return <div className={styles.loader}>Загрузка...</div>;
  if (!contest) return null;

  return (
    <div className={styles.container}>
      <button className={styles.backBtn} onClick={() => navigate('/')}>
        ← Назад к конкурсам
      </button>
      
      <ContestItem
        contest={contest}
        canEdit={user?.role === 'admin'}
        currentUserId={user?.id}
        onDelete={() => { /* логика удаления */ }}
        onUpdate={() => { /* логика обновления */ }}
        onStatusChange={() => { /* логика смены статуса */ }}
      />
    </div>
  );
}