
import { useState } from 'react';
import { login, register } from '../api/auth';
import styles from './AuthForm.module.css';

export default function AuthForm({ onAuth }) {
  const [isLogin, setIsLogin] = useState(true);

  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const errors = {};

    if (!email.trim()) {
      errors.email = 'Введите email';
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      errors.email = 'Введите корректный email';
    }

    if (!password) {
      errors.password = 'Введите пароль';
    } else if (!isLogin && password.length < 6) {
      errors.password = 'Минимальная длина пароля — 6 символов';
    }

    if (!isLogin) {
      if (!nickname.trim()) {
        errors.nickname = 'Введите никнейм';
      }

      if (!confirmPassword) {
        errors.confirmPassword = 'Повторите пароль';
      } else if (password !== confirmPassword) {
        errors.confirmPassword = 'Пароли не совпадают';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError('');
    setFieldErrors({});

    if (!validate()) return;

    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (isLogin) {
        await login(normalizedEmail, password);
      } else {
        await register(
          nickname.trim(),
          normalizedEmail,
          password
        );

        await login(normalizedEmail, password);
      }

      onAuth();
    } catch (err) {
      setError(
        err.response?.data?.error || 'Произошла ошибка. Попробуйте ещё раз.'
      );
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setIsLogin(!isLogin);
    setError('');
    setFieldErrors({});
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  return (
    <form
      className={styles.form}
      onSubmit={handleSubmit}
      autoComplete="on"
      noValidate
    >
      <div className={styles.header}>
        <h1 className={styles.logo}>MOMENTO</h1>

        <p className={styles.subtitle}>
          {isLogin
            ? 'Рады видеть вас снова'
            : 'Создайте аккаунт и участвуйте в конкурсах'}
        </p>
      </div>

      {!isLogin && (
        <div className={styles.field}>
          <label htmlFor="nickname" className={styles.label}>
            Никнейм
          </label>

          <input
            id="nickname"
            className={`${styles.input} ${fieldErrors.nickname ? styles.inputError : ''}`}
            type="text"
            placeholder="Придумайте никнейм"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            autoComplete="username"
            disabled={loading}
          />

          {fieldErrors.nickname && (
            <span className={styles.fieldError}>
              {fieldErrors.nickname}
            </span>
          )}
        </div>
      )}

      <div className={styles.field}>
        <label htmlFor="email" className={styles.label}>
          Email
        </label>

        <input
          id="email"
          name="username"
          className={`${styles.input} ${fieldErrors.email ? styles.inputError : ''}`}
          type="email"
          placeholder="example@mail.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete={isLogin ? 'username' : 'email'}
          disabled={loading}
        />

        {fieldErrors.email && (
          <span className={styles.fieldError}>
            {fieldErrors.email}
          </span>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor="password" className={styles.label}>
          Пароль
        </label>

        <div className={`${styles.passwordWrap} ${fieldErrors.password ? styles.inputError : ''}`}>
          <input
            id="password"
            className={styles.passwordInput}
            type={showPassword ? 'text' : 'password'}
            placeholder="Введите пароль"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            disabled={loading}
          />

          <button
            type="button"
            className={styles.passwordToggle}
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
          >
            {showPassword ? 'Скрыть' : 'Показать'}
          </button>
        </div>

        {fieldErrors.password && (
          <span className={styles.fieldError}>
            {fieldErrors.password}
          </span>
        )}
      </div>

      {!isLogin && (
        <div className={styles.field}>
          <label htmlFor="confirmPassword" className={styles.label}>
            Повторите пароль
          </label>

          <div className={`${styles.passwordWrap} ${fieldErrors.confirmPassword ? styles.inputError : ''}`}>
            <input
              id="confirmPassword"
              className={styles.passwordInput}
              type={showConfirmPassword ? 'text' : 'password'}
              placeholder="Повторите пароль"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              disabled={loading}
            />

            <button
              type="button"
              className={styles.passwordToggle}
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              aria-label={showConfirmPassword ? 'Скрыть пароль' : 'Показать пароль'}
            >
              {showConfirmPassword ? 'Скрыть' : 'Показать'}
            </button>
          </div>

          {fieldErrors.confirmPassword && (
            <span className={styles.fieldError}>
              {fieldErrors.confirmPassword}
            </span>
          )}
        </div>
      )}

      {error && (
        <div className={styles.error}>
          {error}
        </div>
      )}

      <button
        className={styles.submitButton}
        type="submit"
        disabled={loading}
      >
        {loading
          ? 'Подождите...'
          : isLogin
            ? 'Войти в аккаунт'
            : 'Создать аккаунт'}
      </button>

      <div className={styles.footer}>
        {isLogin ? 'Ещё нет аккаунта?' : 'Уже есть аккаунт?'}

        <button
          type="button"
          className={styles.switch}
          onClick={switchMode}
          disabled={loading}
        >
          {isLogin ? 'Зарегистрироваться' : 'Войти'}
        </button>
      </div>
    </form>
  );
}
