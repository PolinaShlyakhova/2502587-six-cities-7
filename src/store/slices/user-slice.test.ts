import { describe, expect, it } from 'vitest';
import { AUTHORIZATION_STATUSES } from '../../const';
import { user } from '../../test-utils/fixtures';
import reducer, { checkAuthorization, login, logout, requireAuthorization } from './user-slice';

const initialState = reducer(undefined, { type: 'unknown' });
const requestId = 'request';
const credentials = { email: user.email, password: 'test123' };
const error = new Error('Ошибка запроса');

describe('Редьюсер пользователя', () => {
  it('Начинает с неизвестного статуса авторизации и пустых данных пользователя и ошибки', () => {
    expect(initialState).toEqual({
      authorizationStatus: AUTHORIZATION_STATUSES.unknown, user: null, authorizationError: null,
    });
  });

  it('Обновляет статус авторизации', () => {
    expect(reducer(initialState, requireAuthorization(AUTHORIZATION_STATUSES.unauthorized))).toEqual({
      ...initialState, authorizationStatus: AUTHORIZATION_STATUSES.unauthorized,
    });
  });

  it('Очищает данные пользователя и меняет статус авторизации при выходе', () => {
    const state = { ...initialState, authorizationStatus: AUTHORIZATION_STATUSES.authorized, user };
    expect(reducer(state, logout())).toEqual({
      ...initialState, authorizationStatus: AUTHORIZATION_STATUSES.unauthorized,
    });
  });

  it('Сбрасывает предыдущую ошибку при новой попытке входа', () => {
    const state = { ...initialState, authorizationError: 'Предыдущая ошибка' };
    expect(reducer(state, login.pending(requestId, credentials))).toEqual(initialState);
  });

  it('Сохраняет данные пользователя после успешного входа или проверки авторизации', () => {
    const expected = { ...initialState, authorizationStatus: AUTHORIZATION_STATUSES.authorized, user };

    expect(reducer(initialState, login.fulfilled(user, requestId, credentials))).toEqual(expected);
    expect(reducer(initialState, checkAuthorization.fulfilled(user, requestId, undefined))).toEqual(expected);
  });

  it.each([
    ['Неверный логин или пароль', 'Неверный логин или пароль'],
    [undefined, 'Ошибка авторизации'],
  ])('Сохраняет ошибку входа при значении %s', (payload, expectedError) => {
    const state = { ...initialState, authorizationStatus: AUTHORIZATION_STATUSES.unauthorized };
    expect(reducer(state, login.rejected(error, requestId, credentials, payload))).toEqual({
      ...state, authorizationError: expectedError,
    });
  });

  it('Устанавливает статус гостя при ошибке проверки авторизации', () => {
    expect(reducer(initialState, checkAuthorization.rejected(error, requestId, undefined))).toEqual({
      ...initialState, authorizationStatus: AUTHORIZATION_STATUSES.unauthorized,
    });
  });
});
