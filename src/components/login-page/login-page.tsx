import { useState, type FormEvent, type ChangeEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Header from '../header/header';
import Spinner from '../spinner/spinner';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { login, selectIsLoginPending } from '../../store/slices/user-slice';
import { selectAuthorizationError, selectAuthorizationStatus } from '../../store/user-selectors';
import { changeCity } from '../../store/slices/offers-slice';
import { AppRoute, AuthorizationStatus, CITIES } from '../../const';
import './login-page.css';

const PASSWORD_PATTERN = '^(?=.*[a-zA-Z])(?=.*\\d).+$';

function LoginPage() : JSX.Element {
  const dispatch = useAppDispatch();
  const authorizationStatus = useAppSelector(selectAuthorizationStatus);
  const authorizationError = useAppSelector(selectAuthorizationError);
  const isLoginPending = useAppSelector(selectIsLoginPending);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shortcutCity] = useState(() => CITIES[Math.floor(Math.random() * CITIES.length)]);

  const handleEmailChange = (evt: ChangeEvent<HTMLInputElement>) => {
    setEmail(evt.target.value);
  };

  const handlePasswordChange = (evt: ChangeEvent<HTMLInputElement>) => {
    setPassword(evt.target.value);
  };

  const handleCityClick = () => {
    dispatch(changeCity(shortcutCity));
  };

  const handleLoginFormSubmit = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();
    if (trimmedEmail && trimmedPassword) {
      dispatch(login({ email: trimmedEmail, password: trimmedPassword }));
    }
  };

  if (authorizationStatus === AuthorizationStatus.Unknown) {
    return <Spinner />;
  }

  if (authorizationStatus === AuthorizationStatus.Authorized) {
    return <Navigate to={AppRoute.Main} replace />;
  }

  return (
    <div className="page page--gray page--login">
      <Header />
      <main className="page__main page__main--login">
        <div className="page__login-container container">
          <section className="login">
            <h1 className="login__title">Sign in</h1>
            {authorizationError && <p className="login__error" role="alert">{authorizationError}</p>}
            <form className="login__form form" onSubmit={handleLoginFormSubmit}>
              <div className="login__input-wrapper form__input-wrapper">
                <label className="visually-hidden">E-mail</label>
                <input
                  className="login__input form__input"
                  type="email"
                  name="email"
                  placeholder="Email"
                  required
                  value={email}
                  onChange={handleEmailChange}
                />
              </div>
              <div className="login__input-wrapper form__input-wrapper">
                <label className="visually-hidden">Password</label>
                <input
                  className="login__input form__input"
                  type="password"
                  name="password"
                  placeholder="Password"
                  required
                  pattern={PASSWORD_PATTERN}
                  title="Пароль должен содержать хотя бы одну букву и одну цифру"
                  value={password}
                  onChange={handlePasswordChange}
                />
              </div>
              <button className="login__submit form__submit button" type="submit" disabled={isLoginPending}>Sign in</button>
            </form>
          </section>
          <section className="locations locations--login locations--current">
            <div className="locations__item">
              <Link className="locations__item-link" to={AppRoute.Main} onClick={handleCityClick}>
                <span>{shortcutCity.name}</span>
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default LoginPage;
