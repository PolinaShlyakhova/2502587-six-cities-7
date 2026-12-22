import { describe, expect, it } from 'vitest';
import { AuthorizationStatus } from '../../const';
import { user } from '../../test-utils/fixtures';
import { makeTestStore } from '../../test-utils/test-store';
import { selectAuthorizationStatus, selectUser } from '../user-selectors';
import reducer, { checkAuthorization, login, logout } from './user-slice';

const initialState = reducer(undefined, { type: 'unknown' });
const requestId = 'request';
const credentials = { email: user.email, password: 'test123' };
const error = new Error('Ошибка запроса');

describe('Редьюсер пользователя', () => {
  it('Начинает с неизвестного статуса авторизации и пустых данных пользователя и ошибки', () => {
    expect(initialState).toEqual({
      user: AuthorizationStatus.Unknown, authorizationError: null, logoutError: null,
      isLoggingIn: false, isEndingSession: false, isCheckingAuthorization: false,
    });
  });

  it('Очищает данные пользователя и меняет статус авторизации при выходе', () => {
    const state = { ...initialState, user };
    expect(reducer(state, logout())).toEqual({
      ...initialState, user: null,
    });
  });

  it('Сбрасывает предыдущую ошибку при новой попытке входа', () => {
    const state = { ...initialState, authorizationError: 'Предыдущая ошибка' };
    expect(reducer(state, login.pending(requestId, credentials))).toEqual({ ...initialState, isLoggingIn: true });
  });

  it('Сохраняет данные пользователя после успешного входа или проверки авторизации', () => {
    const expected = { ...initialState, user };

    expect(reducer(initialState, login.fulfilled(user, requestId, credentials))).toEqual(expected);
    expect(reducer(initialState, checkAuthorization.fulfilled(user, requestId, undefined))).toEqual(expected);
  });

  it.each([
    ['Неверный логин или пароль', 'Неверный логин или пароль'],
    [undefined, 'Ошибка авторизации'],
  ])('Сохраняет ошибку входа при значении %s', (payload, expectedError) => {
    const state = { ...initialState, user: null };
    expect(reducer(state, login.rejected(error, requestId, credentials, payload))).toEqual({
      ...state, authorizationError: expectedError,
    });
  });

  it('Устанавливает статус гостя при ошибке проверки авторизации', () => {
    expect(reducer(initialState, checkAuthorization.rejected(error, requestId, undefined))).toEqual({
      ...initialState, user: null,
    });
  });

  it('Определяет статус авторизации и данные профиля по состоянию пользователя', () => {
    const store = makeTestStore();
    expect(selectAuthorizationStatus(store.getState())).toBe(AuthorizationStatus.Unknown);
    expect(selectUser(store.getState())).toBeNull();

    store.dispatch(login.fulfilled(user, requestId, credentials));
    expect(selectAuthorizationStatus(store.getState())).toBe(AuthorizationStatus.Authorized);
    expect(selectUser(store.getState())).toEqual(user);

    store.dispatch(logout());
    expect(selectAuthorizationStatus(store.getState())).toBe(AuthorizationStatus.Unauthorized);
    expect(selectUser(store.getState())).toBeNull();
  });
});
