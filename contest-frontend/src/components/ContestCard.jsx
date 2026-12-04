import styles from './ContestCard.module.css';

export default function ContestCard({ contest, onClick }) {
  // Считаем количество работ (только одобренные, если это не админ)
  const entriesCount = contest.entries ? contest.entries.length : 0;

  // Цвет бейджа статуса
  const statusColors = {
    draft: '#f59e0b',    // оранжевый
    active: '#10b981',   // зеленый
    finished: '#ef4444'  // красный
  };

  return (
    <div className={styles.card} onClick={onClick}>
      <h2 className={styles.title}>{contest.title}</h2>
      <p className={styles.description}>{contest.description}</p>
      
      <div className={styles.infoRow}>
        <div className={styles.infoBlock}>
          <span className={styles.infoLabel}>Работ:</span>
          <span>{entriesCount}</span>
        </div>
        <div className={styles.infoBlock}>
          <span 
            className={styles.statusBadge} 
            style={{ backgroundColor: statusColors[contest.status] || '#888' }}
          >
            {contest.status === 'draft' ? 'Черновик' : contest.status === 'active' ? 'Активный' : 'Завершён'}
          </span>
        </div>
      </div>
    </div>
  );
}