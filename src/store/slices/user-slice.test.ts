import { describe, expect, it } from 'vitest';
import { AuthorizationStatus } from '../../const';
import { user } from '../../test-utils/fixtures';
import reducer, { checkAuth, login, logout, requireAuthorization } from './user-slice';

const initialState = reducer(undefined, { type: 'unknown' });
const requestId = 'request';
const credentials = { email: user.email, password: 'test123' };
const error = new Error('Ошибка запроса');

describe('Редьюсер пользователя', () => {
  it('Начинает с неизвестного статуса авторизации и пустых данных пользователя и ошибки', () => {
    expect(initialState).toEqual({
      authorizationStatus: AuthorizationStatus.Unknown, user: null, authError: null,
    });
  });

  it('Обновляет статус авторизации', () => {
    expect(reducer(initialState, requireAuthorization(AuthorizationStatus.NoAuth))).toEqual({
      ...initialState, authorizationStatus: AuthorizationStatus.NoAuth,
    });
  });

  it('Очищает данные пользователя и меняет статус авторизации при выходе', () => {
    const state = { ...initialState, authorizationStatus: AuthorizationStatus.Auth, user };
    expect(reducer(state, logout())).toEqual({
      ...initialState, authorizationStatus: AuthorizationStatus.NoAuth,
    });
  });

  it('Сбрасывает предыдущую ошибку при новой попытке входа', () => {
    const state = { ...initialState, authError: 'Предыдущая ошибка' };
    expect(reducer(state, login.pending(requestId, credentials))).toEqual(initialState);
  });

  it('Сохраняет данные пользователя после успешного входа или проверки авторизации', () => {
    const expected = { ...initialState, authorizationStatus: AuthorizationStatus.Auth, user };

    expect(reducer(initialState, login.fulfilled(user, requestId, credentials))).toEqual(expected);
    expect(reducer(initialState, checkAuth.fulfilled(user, requestId, undefined))).toEqual(expected);
  });

  it.each([
    ['Неверный логин или пароль', 'Неверный логин или пароль'],
    [undefined, 'Ошибка авторизации'],
  ])('Сохраняет ошибку входа при значении %s', (payload, expectedError) => {
    const state = { ...initialState, authorizationStatus: AuthorizationStatus.NoAuth };
    expect(reducer(state, login.rejected(error, requestId, credentials, payload))).toEqual({
      ...state, authError: expectedError,
    });
  });

  it('Устанавливает статус гостя при ошибке проверки авторизации', () => {
    expect(reducer(initialState, checkAuth.rejected(error, requestId, undefined))).toEqual({
      ...initialState, authorizationStatus: AuthorizationStatus.NoAuth,
    });
  });
});
