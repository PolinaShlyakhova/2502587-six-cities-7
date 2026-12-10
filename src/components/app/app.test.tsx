import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fullOffer, offer, user } from '../../test-utils/fixtures';
import { makeTestStore } from '../../test-utils/test-store';
import App from './app';

vi.mock('../map/map', () => ({ default: () => null }));

const api = axios.create();
let apiMock: MockAdapter;
let previousUrl: string;

function renderAt(path: string) {
  window.history.replaceState(null, '', path);
  const store = makeTestStore(undefined, api);
  const { container } = render(
    <Provider store={store}>
      <App />
    </Provider>
  );

  return { container, store };
}

beforeEach(() => {
  previousUrl = window.location.href;
  apiMock = new MockAdapter(api, { onNoMatch: 'throwException' });
  apiMock.onGet('/offers').reply(200, [offer]);
  apiMock.onGet('/login').reply(401);
});

afterEach(() => {
  apiMock.restore();
  window.history.replaceState(null, '', previousUrl);
});

describe('Маршрутизация приложения', () => {
  it('Отображает главную страницу по адресу /', async () => {
    renderAt('/');

    expect(await screen.findByRole('heading', { name: 'Cities' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: offer.title })).toHaveAttribute('href', '/offer/paris-apartment');
  });

  it('Отображает страницу входа по адресу /login', async () => {
    renderAt('/login');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
  });

  it('Показывает сохранённые предложения на /favorites авторизованному пользователю', async () => {
    apiMock.onGet('/login').reply(200, user);
    apiMock.onGet('/favorite').reply(200, [{ ...offer, isFavorite: true }]);
    renderAt('/favorites');

    expect(await screen.findByRole('heading', { name: 'Saved listing' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: offer.title })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/favorites');
  });

  it('Показывает индикатор загрузки на /favorites до завершения проверки авторизации', async () => {
    let respondToAuth!: (response: [number]) => void;
    const authResponse = new Promise<[number]>((resolve) => {
      respondToAuth = resolve;
    });
    apiMock.onGet('/login').reply(() => authResponse);
    const { container, store } = renderAt('/favorites');

    await waitFor(() => {
      expect(store.getState().offers.isOffersLoading).toBe(false);
      expect(container.querySelector('.spinner')).toBeInTheDocument();
    });
    expect(window.location.pathname).toBe('/favorites');
    expect(screen.queryByRole('heading', { name: 'Saved listing' })).not.toBeInTheDocument();
    expect(apiMock.history.get.some(({ url }) => url === '/favorite')).toBe(false);

    respondToAuth([401]);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
  });

  it('Перенаправляет гостя с /favorites на /login', async () => {
    renderAt('/favorites');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
    expect(apiMock.history.get.some(({ url }) => url === '/favorite')).toBe(false);
  });

  it('Показывает предложение с идентификатором из адреса', async () => {
    apiMock.onGet(`/offers/${offer.id}`).reply(200, fullOffer);
    apiMock.onGet(`/offers/${offer.id}/nearby`).reply(200, []);
    apiMock.onGet(`/comments/${offer.id}`).reply(200, []);
    renderAt('/offer/paris-apartment');

    expect(await screen.findByRole('heading', { name: fullOffer.title })).toBeInTheDocument();
    expect(screen.getByText(fullOffer.description)).toBeInTheDocument();
  });

  it('Перенаправляет на /404, если предложение отсутствует', async () => {
    apiMock.onGet('/offers/missing').reply(404);
    apiMock.onGet('/offers/missing/nearby').reply(200, []);
    apiMock.onGet('/comments/missing').reply(200, []);
    renderAt('/offer/missing');

    expect(await screen.findByRole('heading', { name: '404 Not Found' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/404');
  });

  it.each(['/404', '/unknown/path'])('Отображает страницу ошибки 404 по адресу %s', async (path) => {
    renderAt(path);

    expect(await screen.findByRole('heading', { name: '404 Not Found' })).toBeInTheDocument();
    expect(window.location.pathname).toBe(path);
  });
});
