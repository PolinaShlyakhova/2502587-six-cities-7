import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoute, AuthorizationStatus } from '../../const';
import type { RootState } from '../../store';
import { user } from '../../test-utils/fixtures';
import { makeTestStore } from '../../test-utils/test-store';
import PrivateRoute from './private-route';

function renderPrivateRoute(sessionUser: RootState['user']['user']) {
  const state = makeTestStore().getState();
  const store = makeTestStore({ user: { ...state.user, user: sessionUser } });

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[AppRoute.Favorites]}>
        <Routes>
          <Route path={AppRoute.Favorites} element={<PrivateRoute><h1>Saved listing</h1></PrivateRoute>} />
          <Route path={AppRoute.Login} element={<h1>Sign in</h1>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

describe('Приватный маршрут', () => {
  it('Показывает защищённую страницу авторизованному пользователю', () => {
    renderPrivateRoute(user);

    expect(screen.getByRole('heading', { name: 'Saved listing' })).toBeInTheDocument();
  });

  it('Перенаправляет гостя на страницу входа', async () => {
    renderPrivateRoute(null);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Saved listing' })).not.toBeInTheDocument();
  });

  it('Показывает индикатор до определения статуса авторизации', () => {
    const { container } = renderPrivateRoute(AuthorizationStatus.Unknown);

    expect(container.querySelector('.spinner')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
