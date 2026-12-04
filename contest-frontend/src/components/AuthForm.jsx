import { useState } from 'react';
import { login, register } from '../api/auth';
import styles from './AuthForm.module.css';

export default function AuthForm({ onAuth }) {
  const [isLogin, setIsLogin] = useState(true);
  const [nickname, setNickname] = useState(''); // ← ДОБАВЛЕНО
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
      } else {
        // Передаем никнейм при регистрации
        await register(nickname, email, password); 
        await login(email, password);
      }
      onAuth();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка авторизации');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2 className={styles.title}>
        {isLogin ? 'Вход' : 'Регистрация'}
      </h2>

      {/* Поле никнейма только для регистрации */}
      {!isLogin && (
        <input
          className={styles.input}
          type="text"
          placeholder="Никнейм"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          required
        />
      )}

      <input
        className={styles.input}
        type="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />

      <input
        className={styles.input}
        type="password"
        placeholder="Пароль"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />

      {error && <p className={styles.error}>{error}</p>}

      <button className={styles.button} type="submit" disabled={loading}>
        {loading ? 'Загрузка…' : isLogin ? 'Войти' : 'Зарегистрироваться'}
      </button>

      <button
        className={styles.switch}
        type="button"
        onClick={() => {
          setIsLogin(!isLogin);
          setError(null);
        }}
      >
        {isLogin ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
      </button>
    </form>
  );
}