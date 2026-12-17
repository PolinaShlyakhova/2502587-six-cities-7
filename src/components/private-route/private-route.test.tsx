import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoute, AUTHORIZATION_STATUSES } from '../../const';
import { makeTestStore } from '../../test-utils/test-store';
import type { AuthorizationStatus } from '../../types';
import PrivateRoute from './private-route';

function renderPrivateRoute(authorizationStatus: AuthorizationStatus) {
  const state = makeTestStore().getState();
  const store = makeTestStore({ user: { ...state.user, authorizationStatus } });

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[AppRoute.favorites]}>
        <Routes>
          <Route path={AppRoute.favorites} element={<PrivateRoute><h1>Saved listing</h1></PrivateRoute>} />
          <Route path={AppRoute.login} element={<h1>Sign in</h1>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

describe('Приватный маршрут', () => {
  it('Показывает защищённую страницу авторизованному пользователю', () => {
    renderPrivateRoute(AUTHORIZATION_STATUSES.authorized);

    expect(screen.getByRole('heading', { name: 'Saved listing' })).toBeInTheDocument();
  });

  it('Перенаправляет гостя на страницу входа', async () => {
    renderPrivateRoute(AUTHORIZATION_STATUSES.unauthorized);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Saved listing' })).not.toBeInTheDocument();
  });

  it('Показывает индикатор до определения статуса авторизации', () => {
    const { container } = renderPrivateRoute(AUTHORIZATION_STATUSES.unknown);

    expect(container.querySelector('.spinner')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
