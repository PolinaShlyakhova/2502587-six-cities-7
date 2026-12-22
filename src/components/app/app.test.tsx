import MockAdapter from 'axios-mock-adapter';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoute, CITIES, getOfferUrl } from '../../const';
import { fullOffer, offer, otherOffer, review, user } from '../../test-utils/fixtures';
import { makeTestStore } from '../../test-utils/test-store';
import { selectUser } from '../../store/user-selectors';
import { createAPI } from '../../api';
import App from './app';

const api = createAPI();
let apiMock: MockAdapter;
let previousToken: string | null;
const TOKEN_KEY = 'six-cities-token';
const cologneOffer = {
  ...otherOffer,
  id: 'cologne-room',
  title: 'Room in Cologne',
  city: CITIES[1],
  location: CITIES[1].location,
};

function CurrentLocation(): JSX.Element {
  const { pathname, search, hash } = useLocation();

  return <output data-testid="router-location">{pathname}{search}{hash}</output>;
}

function renderAt(path: string) {
  const store = makeTestStore(undefined, api);
  const { container } = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <CurrentLocation />
      </MemoryRouter>
    </Provider>
  );

  return { container, store };
}

beforeEach(() => {
  previousToken = localStorage.getItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  apiMock = new MockAdapter(api, { onNoMatch: 'throwException' });
  apiMock.onGet('/offers').reply(200, [offer]);
  apiMock.onGet('/login').reply(401);
});

afterEach(() => {
  vi.restoreAllMocks();
  apiMock.restore();
  if (previousToken === null) {
    localStorage.removeItem(TOKEN_KEY);
  } else {
    localStorage.setItem(TOKEN_KEY, previousToken);
  }
});

describe('Маршрутизация приложения', () => {
  it('Отображает шесть городов и выбирает Париж при запуске', async () => {
    renderAt(AppRoute.Main);

    expect(await screen.findByRole('heading', { name: 'Cities' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '6 cities logo' })).toHaveClass('header__logo-link--active');
    const [cityList] = within(screen.getByRole('main')).getAllByRole('list');
    const cityLinks = within(cityList).getAllByRole('link');
    expect(cityLinks.map((link) => link.textContent)).toEqual([
      'Paris', 'Cologne', 'Brussels', 'Amsterdam', 'Hamburg', 'Dusseldorf',
    ]);
    expect(cityLinks.filter((link) => link.classList.contains('tabs__item--active'))).toEqual([cityLinks[0]]);
    expect(screen.getByText('1 place to stay in Paris')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: offer.title })).toHaveAttribute('href', '/offer/paris-apartment');
  });

  it('Отображает страницу входа по адресу /login', async () => {
    renderAt('/login');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe('/login');
    expect(screen.getByRole('link', { name: '6 cities logo' })).not.toHaveClass('header__logo-link--active');
  });

  it('Ждёт проверки сеанса на /login и перенаправляет авторизованного пользователя на главную', async () => {
    let respondToAuthorization!: (response: [number, typeof user]) => void;
    const authorizationResponse = new Promise<[number, typeof user]>((resolve) => {
      respondToAuthorization = resolve;
    });
    apiMock.onGet('/login').reply(() => authorizationResponse);
    const { container } = renderAt(AppRoute.Login);

    expect(container.querySelector('.spinner')).toBeInTheDocument();
    expect(screen.getByTestId('router-location')).toHaveTextContent(AppRoute.Login);
    expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument();

    respondToAuthorization([200, user]);

    expect(await screen.findByRole('heading', { name: 'Cities' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Main);
    expect(screen.getByRole('link', { name: new RegExp(user.email) })).toHaveAttribute('href', AppRoute.Favorites);
  });

  it.each([
    [0, 'Paris'],
    [0.55, 'Amsterdam'],
    [0.99, 'Dusseldorf'],
  ])('При случайном значении %s открывает главную с городом %s', async (randomValue, cityName) => {
    const visitor = userEvent.setup();
    const city = CITIES.find(({ name }) => name === cityName) ?? CITIES[0];
    apiMock.onGet('/offers').reply(200, [{ ...offer, city }]);
    const random = vi.spyOn(Math, 'random').mockReturnValue(randomValue);
    renderAt(AppRoute.Login);

    const shortcut = await screen.findByRole('link', { name: cityName });
    expect(shortcut).toHaveAttribute('href', AppRoute.Main);

    random.mockReturnValue(randomValue === 0 ? 0.99 : 0);
    await visitor.type(screen.getByPlaceholderText('Email'), 'visitor@example.com');
    expect(screen.getByRole('link', { name: cityName })).toBe(shortcut);
    await visitor.click(shortcut);

    expect(await screen.findByText(`1 place to stay in ${cityName}`)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: cityName })).toHaveClass('tabs__item--active');
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Main);
  });

  it('Показывает сохранённые предложения на /favorites авторизованному пользователю', async () => {
    apiMock.onGet('/login').reply(200, user);
    apiMock.onGet('/favorite').reply(200, [{ ...offer, isFavorite: true }]);
    renderAt('/favorites');

    expect(await screen.findByRole('heading', { name: 'Saved listing' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: offer.title })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe('/favorites');
    expect(apiMock.history.get.filter(({ url }) => url === '/favorite')).toHaveLength(1);
  });

  it('Загружает счётчик на главной и запрашивает актуальный список при переходе в избранное', async () => {
    const visitor = userEvent.setup();
    const savedOffer = { ...offer, isFavorite: true };
    const anotherSavedOffer = { ...cologneOffer, isFavorite: true };
    apiMock.onGet('/login').reply(200, user);
    apiMock.onGet('/favorite').replyOnce(200, [savedOffer]);
    apiMock.onGet('/favorite').reply(200, [savedOffer, anotherSavedOffer]);
    renderAt(AppRoute.Main);

    const profile = await screen.findByRole('link', { name: new RegExp(user.email) });
    expect(await within(profile).findByText('1')).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Main);
    await visitor.click(profile);

    expect(await screen.findByRole('heading', { name: 'Saved listing' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: anotherSavedOffer.title })).toBeInTheDocument();
    expect(within(screen.getByRole('link', { name: new RegExp(user.email) })).getByText('2')).toBeInTheDocument();
    expect(apiMock.history.get.filter(({ url }) => url === '/favorite')).toHaveLength(2);
  });

  it('Открывает список предложений выбранного города по ссылке из избранного', async () => {
    const visitor = userEvent.setup();
    apiMock.onGet('/offers').reply(200, [offer, cologneOffer]);
    apiMock.onGet('/login').reply(200, user);
    apiMock.onGet('/favorite').reply(200, [{ ...cologneOffer, isFavorite: true }]);
    renderAt(AppRoute.Favorites);

    await visitor.click(await screen.findByRole('link', { name: 'Cologne' }));

    expect(await screen.findByText('1 place to stay in Cologne')).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Main);
  });

  it('Показывает индикатор загрузки на /favorites до завершения проверки авторизации', async () => {
    let respondToAuthorization!: (response: [number]) => void;
    const authorizationResponse = new Promise<[number]>((resolve) => {
      respondToAuthorization = resolve;
    });
    apiMock.onGet('/login').reply(() => authorizationResponse);
    const { container, store } = renderAt('/favorites');

    await waitFor(() => {
      expect(store.getState().offers.isOffersLoading).toBe(false);
      expect(container.querySelector('.spinner')).toBeInTheDocument();
    });
    expect(screen.getByTestId('router-location').textContent).toBe('/favorites');
    expect(screen.queryByRole('heading', { name: 'Saved listing' })).not.toBeInTheDocument();
    expect(apiMock.history.get.some(({ url }) => url === '/favorite')).toBe(false);

    respondToAuthorization([401]);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe('/login');
  });

  it('Перенаправляет гостя с /favorites на /login', async () => {
    renderAt('/favorites');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe('/login');
    expect(apiMock.history.get.some(({ url }) => url === '/favorite')).toBe(false);
  });

  it('Показывает предложение гостю и перенаправляет к форме входа при клике на закладку', async () => {
    const visitor = userEvent.setup();
    apiMock.onGet(`/offers/${offer.id}`).reply(200, fullOffer);
    apiMock.onGet(`/offers/${offer.id}/nearby`).reply(200, []);
    apiMock.onGet(`/comments/${offer.id}`).reply(200, []);
    renderAt('/offer/paris-apartment');

    expect(await screen.findByRole('heading', { name: fullOffer.title })).toBeInTheDocument();
    expect(screen.getByText(fullOffer.description)).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Your review' })).not.toBeInTheDocument();

    const bookmark = screen.getByRole('button', { name: 'To bookmarks' });
    await waitFor(() => expect(bookmark).toBeEnabled());
    await visitor.click(bookmark);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Login);
    expect(apiMock.history.post).toHaveLength(0);
  });

  it('Перенаправляет на /404, если предложение отсутствует', async () => {
    apiMock.onGet('/offers/missing').reply(404);
    apiMock.onGet('/offers/missing/nearby').reply(200, []);
    apiMock.onGet('/comments/missing').reply(200, []);
    renderAt('/offer/missing');

    expect(await screen.findByRole('heading', { name: '404 Not Found' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe('/404');
  });

  it.each(['/404', '/unknown/path'])('Отображает страницу ошибки 404 по адресу %s', async (path) => {
    const visitor = userEvent.setup();
    renderAt(path);

    expect(await screen.findByRole('heading', { name: '404 Not Found' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.NotFound);

    await visitor.click(screen.getByRole('link', { name: 'Вернуться на главную' }));

    expect(await screen.findByRole('heading', { name: 'Cities' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Main);
  });
});

describe('Взаимодействие со страницами приложения', () => {
  it.each([
    { rating: 3.1, starsWidth: '60%', bedrooms: 1, maxAdults: 1, isPro: false, imageCount: 2 },
    { rating: 4.5, starsWidth: '100%', bedrooms: 2, maxAdults: 3, isPro: true, imageCount: 8 },
  ])('Показывает детали предложения с рейтингом $rating', async ({ rating, starsWidth, bedrooms, maxAdults, isPro, imageCount }) => {
    const images = Array.from({ length: imageCount }, (_, index) => `/img/apartment-${index}.jpg`);
    const host = { ...fullOffer.host, isPro };
    apiMock.onGet(`/offers/${offer.id}`).reply(200, { ...fullOffer, host, images, rating, bedrooms, maxAdults });
    apiMock.onGet(`/offers/${offer.id}/nearby`).reply(200, []);
    apiMock.onGet(`/comments/${offer.id}`).reply(200, [review]);
    const { container } = renderAt(getOfferUrl(offer.id));

    expect(await screen.findByRole('heading', { name: fullOffer.title, level: 1 })).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: 'Photo studio' }).map((photo) => photo.getAttribute('src'))).toEqual(images.slice(0, 6));
    expect(screen.getByText('Apartment', { exact: true })).toBeInTheDocument();
    expect(screen.getByText(String(rating), { exact: true })).toBeInTheDocument();
    expect(container.querySelector('.offer__stars > span')).toHaveStyle({ width: starsWidth });
    expect(screen.getByText(bedrooms === 1 ? '1 Bedroom' : '2 Bedrooms')).toBeInTheDocument();
    expect(screen.getByText(maxAdults === 1 ? 'Max 1 adult' : 'Max 3 adults')).toBeInTheDocument();
    expect(screen.getByText('€120')).toBeInTheDocument();
    expect(screen.getByText('Premium')).toBeInTheDocument();
    expect(screen.getByText('Wi-Fi')).toBeInTheDocument();
    expect(screen.getByText(fullOffer.description)).toBeInTheDocument();
    expect(screen.getByText(host.name)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Host avatar' })).toHaveAttribute('src', host.avatarUrl);
    if (isPro) {
      expect(container.querySelector('.offer__avatar-wrapper--pro')).toBeInTheDocument();
      expect(screen.getByText('Pro')).toBeInTheDocument();
    } else {
      expect(container.querySelector('.offer__avatar-wrapper--pro')).not.toBeInTheDocument();
      expect(screen.queryByText('Pro')).not.toBeInTheDocument();
    }
    expect(await screen.findByRole('heading', { name: 'Reviews · 1' })).toBeInTheDocument();
  });

  it('Подсвечивает маркер при наведении на карточку только на главной', async () => {
    const visitor = userEvent.setup();
    const nearbyOffers = [otherOffer, ...[2, 3, 4].map((number) => ({
      ...otherOffer,
      id: `nearby-${number}`,
      title: `Nearby offer ${number}`,
    }))];
    apiMock.onGet('/offers').reply(200, [offer, otherOffer, cologneOffer]);
    apiMock.onGet(`/offers/${offer.id}`).reply(200, fullOffer);
    apiMock.onGet(`/offers/${offer.id}/nearby`).reply(200, nearbyOffers);
    apiMock.onGet(`/comments/${offer.id}`).reply(200, []);
    const { container } = renderAt(AppRoute.Main);

    await screen.findByText('2 places to stay in Paris');
    const markers = container.querySelectorAll('.leaflet-marker-icon');
    expect(markers).toHaveLength(2);
    const [firstMarker, secondMarker] = markers;
    expect(firstMarker).toHaveAttribute('src', '/img/pin.svg');
    expect(secondMarker).toHaveAttribute('src', '/img/pin.svg');

    const [, secondCard] = screen.getAllByRole('article');
    await visitor.hover(secondCard);
    expect(firstMarker).toHaveAttribute('src', '/img/pin.svg');
    expect(secondMarker).toHaveAttribute('src', '/img/pin-active.svg');

    await visitor.unhover(secondCard);
    expect(secondMarker).toHaveAttribute('src', '/img/pin.svg');

    await visitor.click(screen.getByRole('link', { name: offer.title }));
    expect(await screen.findByRole('heading', { name: offer.title, level: 1 })).toBeInTheDocument();
    await screen.findByRole('link', { name: otherOffer.title });
    const nearbyCards = screen.getAllByRole('article');
    expect(nearbyCards.map((card) => within(card).getByRole('heading').textContent)).toEqual(
      nearbyOffers.slice(0, 3).map((nearbyOffer) => nearbyOffer.title)
    );
    const offerMarkers = container.querySelectorAll('.leaflet-marker-icon');
    expect(offerMarkers).toHaveLength(4);
    expect(container.querySelectorAll('.leaflet-marker-icon[src="/img/pin.svg"]')).toHaveLength(3);
    expect(container.querySelectorAll('.leaflet-marker-icon[src="/img/pin-active.svg"]')).toHaveLength(1);

    const markerSources = [...offerMarkers].map((marker) => marker.getAttribute('src'));
    await visitor.hover(nearbyCards[0]);
    expect([...offerMarkers].map((marker) => marker.getAttribute('src'))).toEqual(markerSources);
  });

  it('Позволяет открыть страницу входа и повторить запрос, когда список предложений недоступен', async () => {
    const visitor = userEvent.setup();
    apiMock.onGet('/offers').networkError();
    renderAt(AppRoute.Main);

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить предложения');
    await visitor.click(screen.getByRole('link', { name: 'Sign in' }));
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();

    apiMock.onGet('/offers').reply(200, [offer]);
    await visitor.click(screen.getByRole('link', { name: '6 cities logo' }));
    await visitor.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(await screen.findByRole('link', { name: offer.title })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each(['timeout', 'server error'])('Позволяет повторить загрузку предложения после сбоя %s', async (failure) => {
    const visitor = userEvent.setup();
    const detailsUrl = `/offers/${offer.id}`;
    if (failure === 'timeout') {
      apiMock.onGet(detailsUrl).timeoutOnce();
    } else {
      apiMock.onGet(detailsUrl).replyOnce(500);
    }
    apiMock.onGet(detailsUrl).reply(200, fullOffer);
    apiMock.onGet(`${detailsUrl}/nearby`).reply(200, []);
    apiMock.onGet(`/comments/${offer.id}`).reply(200, []);
    const { container } = renderAt(getOfferUrl(offer.id));

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить предложение.');
    expect(container.querySelector('.spinner')).not.toBeInTheDocument();
    await visitor.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(await screen.findByRole('heading', { name: fullOffer.title })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    for (const url of [detailsUrl, `${detailsUrl}/nearby`, `/comments/${offer.id}`]) {
      expect(apiMock.history.get.filter((request) => request.url === url)).toHaveLength(2);
    }
  });

  it('После сбоя загрузки избранного позволяет повторить запрос', async () => {
    const visitor = userEvent.setup();
    apiMock.onGet('/login').reply(200, user);
    apiMock.onGet('/favorite').replyOnce(500);
    apiMock.onGet('/favorite').reply(200, [{ ...offer, isFavorite: true }]);
    renderAt(AppRoute.Favorites);

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить избранное.');
    await visitor.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(await screen.findByRole('link', { name: offer.title })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('При переходе на другое предложение убирает прежние отзывы и соседние предложения даже при сбое запросов', async () => {
    const visitor = userEvent.setup();
    apiMock.onGet(`/offers/${offer.id}`).reply(200, fullOffer);
    apiMock.onGet(`/offers/${offer.id}/nearby`).reply(200, [otherOffer, cologneOffer]);
    apiMock.onGet(`/comments/${offer.id}`).reply(200, [review]);
    apiMock.onGet(`/offers/${otherOffer.id}`).reply(200, { ...fullOffer, ...otherOffer });
    apiMock.onGet(`/offers/${otherOffer.id}/nearby`).reply(500);
    apiMock.onGet(`/comments/${otherOffer.id}`).reply(500);
    renderAt(getOfferUrl(offer.id));

    expect(await screen.findByText(review.comment)).toBeInTheDocument();
    await visitor.click(screen.getByRole('link', { name: otherOffer.title }));

    expect(await screen.findByRole('heading', { name: otherOffer.title, level: 1 })).toBeInTheDocument();
    expect(screen.queryByText(review.comment)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: cologneOffer.title })).not.toBeInTheDocument();
  });

  it('Отменяет незавершённую загрузку отзывов при переходе на другую карточку', async () => {
    const visitor = userEvent.setup();
    let respondWithReviews!: (response: [number, typeof review[]]) => void;
    const reviewsResponse = new Promise<[number, typeof review[]]>((resolve) => {
      respondWithReviews = resolve;
    });
    apiMock.onGet(`/offers/${offer.id}`).reply(200, fullOffer);
    apiMock.onGet(`/offers/${offer.id}/nearby`).reply(200, [otherOffer]);
    apiMock.onGet(`/comments/${offer.id}`).reply(() => reviewsResponse);
    apiMock.onGet(`/offers/${otherOffer.id}`).reply(200, { ...fullOffer, ...otherOffer });
    apiMock.onGet(`/offers/${otherOffer.id}/nearby`).reply(200, []);
    apiMock.onGet(`/comments/${otherOffer.id}`).reply(200, []);
    const { store } = renderAt(getOfferUrl(offer.id));

    await visitor.click(await screen.findByRole('link', { name: otherOffer.title }));
    expect(await screen.findByRole('heading', { name: otherOffer.title, level: 1 })).toBeInTheDocument();
    expect(apiMock.history.get.find(({ url }) => url === `/comments/${offer.id}`)?.signal?.aborted).toBe(true);

    respondWithReviews([200, [review]]);
    await reviewsResponse;
    expect(store.getState().reviews.reviews).toEqual([]);
  });

  it('Сортирует предложения, переключает город и показывает пустой список', async () => {
    const visitor = userEvent.setup();
    apiMock.onGet('/offers').reply(200, [offer, { ...otherOffer, price: 180 }, cologneOffer]);
    renderAt(AppRoute.Main);

    expect(await screen.findByText('2 places to stay in Paris')).toBeInTheDocument();
    expect(screen.getByRole('main')).not.toHaveClass('page__main--index-empty');
    expect(screen.getAllByRole('article')[0]).toHaveTextContent(offer.title);

    await visitor.click(screen.getByText('Popular', { selector: '.places__sorting-type' }));
    await visitor.click(screen.getByText('Price: high to low'));
    expect(screen.getAllByRole('article')[0]).toHaveTextContent(otherOffer.title);

    await visitor.click(screen.getByRole('link', { name: 'Cologne' }));
    expect(screen.getByText('1 place to stay in Cologne')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cologne' })).toHaveClass('tabs__item--active');
    expect(screen.getByRole('link', { name: 'Paris' })).not.toHaveClass('tabs__item--active');
    expect(screen.getByRole('article')).toHaveTextContent(cologneOffer.title);

    await visitor.click(screen.getByRole('link', { name: 'Brussels' }));
    expect(screen.getByText('No places to stay available')).toBeInTheDocument();
    expect(screen.getByText('We could not find any property available at the moment in Brussels')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveClass('page__main--index-empty');
    expect(screen.queryByRole('article')).not.toBeInTheDocument();

    await visitor.click(screen.getByRole('link', { name: 'Paris' }));
    expect(screen.getByRole('main')).not.toHaveClass('page__main--index-empty');
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('Переводит гостя к форме входа при клике на закладку в карточке', async () => {
    const visitor = userEvent.setup();
    renderAt(AppRoute.Main);

    const bookmark = await screen.findByRole('button', { name: 'To bookmarks' });
    await waitFor(() => expect(bookmark).toBeEnabled());
    await visitor.click(bookmark);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Login);
    expect(apiMock.history.post).toHaveLength(0);
  });

  it('Переключает закладку в карточке после проверки сеанса и обновляет счётчик в шапке', async () => {
    const visitor = userEvent.setup();
    let respondToAuthorization!: (response: [number, typeof user]) => void;
    const authorizationResponse = new Promise<[number, typeof user]>((resolve) => {
      respondToAuthorization = resolve;
    });
    apiMock.onGet('/login').reply(() => authorizationResponse);
    apiMock.onGet('/favorite').reply(200, []);
    const addUrl = `/favorite/${offer.id}/1`;
    const removeUrl = `/favorite/${offer.id}/0`;
    apiMock.onPost(addUrl).reply(200, { ...offer, isFavorite: true });
    apiMock.onPost(removeUrl).reply(200, { ...offer, isFavorite: false });
    renderAt(AppRoute.Main);

    const bookmark = await screen.findByRole('button', { name: 'To bookmarks' });
    expect(bookmark).toBeDisabled();
    await visitor.click(bookmark);
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Main);
    expect(apiMock.history.post).toHaveLength(0);

    respondToAuthorization([200, user]);

    const profile = await screen.findByRole('link', { name: new RegExp(user.email) });
    expect(bookmark).toBeEnabled();
    expect(within(profile).getByText('0')).toBeInTheDocument();

    await visitor.click(bookmark);
    expect(await screen.findByRole('button', { name: 'In bookmarks' })).toBe(bookmark);
    expect(bookmark).toHaveClass('place-card__bookmark-button--active');
    expect(within(profile).getByText('1')).toBeInTheDocument();

    await visitor.click(bookmark);
    expect(await screen.findByRole('button', { name: 'To bookmarks' })).toBe(bookmark);
    expect(bookmark).not.toHaveClass('place-card__bookmark-button--active');
    expect(within(profile).getByText('0')).toBeInTheDocument();
    expect(apiMock.history.post.map((request) => request.url)).toEqual([addUrl, removeUrl]);
  });

  it('Выполняет вход, открывает избранное через шапку и позволяет выйти', async () => {
    const visitor = userEvent.setup();
    const password = 'Password42';
    const token = 'test-token';
    apiMock.onPost('/login', { email: user.email, password }).reply(200, { ...user, token });
    apiMock.onGet('/favorite').reply(200, []);
    apiMock.onDelete('/logout').reply(204);
    renderAt(AppRoute.Main);

    await visitor.click(await screen.findByRole('link', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Login);
    await visitor.type(await screen.findByPlaceholderText('Email'), user.email);
    await visitor.type(screen.getByPlaceholderText('Password'), password);
    await visitor.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Cities' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Main);
    expect(localStorage.getItem(TOKEN_KEY)).toBe(token);
    expect(apiMock.history.post[0].baseURL).toBe('https://16.design.htmlacademy.pro/six-cities');
    expect(apiMock.history.post[0].headers?.['Content-Type']).toBe('application/json');
    expect(JSON.parse(apiMock.history.post[0].data as string)).toEqual({ email: user.email, password });

    await visitor.click(screen.getByRole('link', { name: new RegExp(user.email) }));
    expect(await screen.findByText('Nothing yet saved.')).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Favorites);
    expect(apiMock.history.get.find(({ url }) => url === '/favorite')?.headers?.['X-Token']).toBe(token);

    await visitor.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Login);
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(apiMock.history.delete).toHaveLength(1);
    expect(apiMock.history.delete[0].url).toBe('/logout');
    expect(apiMock.history.delete[0].headers?.['X-Token']).toBe(token);
  });

  it.each([
    { email: user.email, startsWithFavorite: true },
    { email: 'another@example.com', startsWithFavorite: false },
  ])('Загружает закладки аккаунта $email после выхода и повторного входа', async ({ email, startsWithFavorite }) => {
    const visitor = userEvent.setup();
    const password = 'Password42';
    const newToken = 'new-token';
    const savedOffer = { ...offer, isFavorite: true };
    const addUrl = `/favorite/${offer.id}/1`;
    const removeUrl = `/favorite/${offer.id}/0`;
    let originalAccountSaved = false;
    let finishLogout!: (response: [number]) => void;
    const logoutResponse = new Promise<[number]>((resolve) => {
      finishLogout = resolve;
    });
    localStorage.setItem(TOKEN_KEY, 'old-token');
    apiMock.onGet('/login').reply(200, user);
    apiMock.onGet('/favorite').reply((request) => {
      const isOriginalAccount = request.headers?.['X-Token'] === 'old-token' || startsWithFavorite;
      return [200, isOriginalAccount && originalAccountSaved ? [savedOffer] : []];
    });
    apiMock.onDelete('/logout').reply(() => logoutResponse);
    apiMock.onPost('/login', { email, password }).reply(200, { ...user, email, token: newToken });
    apiMock.onPost(addUrl).reply((request) => {
      if (request.headers?.['X-Token'] === 'old-token') {
        originalAccountSaved = true;
      }
      return [200, savedOffer];
    });
    apiMock.onPost(removeUrl).reply(200, offer);
    renderAt(AppRoute.Main);

    const originalBookmark = await screen.findByRole('button', { name: 'To bookmarks' });
    await waitFor(() => expect(originalBookmark).toBeEnabled());
    await visitor.click(originalBookmark);
    expect(await screen.findByRole('button', { name: 'In bookmarks' })).toBe(originalBookmark);
    await visitor.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(screen.getByRole('button', { name: 'To bookmarks' })).toBeEnabled();

    await visitor.click(screen.getByRole('link', { name: 'Sign in' }));
    await visitor.type(await screen.findByPlaceholderText('Email'), email);
    await visitor.type(screen.getByPlaceholderText('Password'), password);
    const signIn = screen.getByRole('button', { name: 'Sign in' });
    expect(signIn).toBeDisabled();
    await visitor.click(signIn);
    expect(apiMock.history.post.map(({ url }) => url)).toEqual([addUrl]);

    finishLogout([204]);
    await waitFor(() => expect(signIn).toBeEnabled());
    await visitor.click(signIn);

    const bookmark = await screen.findByRole('button', { name: startsWithFavorite ? 'In bookmarks' : 'To bookmarks' });
    await waitFor(() => expect(bookmark).toBeEnabled());
    await visitor.click(bookmark);
    await screen.findByRole('button', { name: startsWithFavorite ? 'To bookmarks' : 'In bookmarks' });
    expect(apiMock.history.post.at(-1)).toMatchObject({
      url: startsWithFavorite ? removeUrl : addUrl,
      headers: { 'X-Token': newToken },
    });
  });

  it('Сообщает о недоступности сервера при отправке формы входа', async () => {
    const visitor = userEvent.setup();
    apiMock.onPost('/login').networkError();
    renderAt(AppRoute.Login);

    await visitor.type(await screen.findByPlaceholderText('Email'), user.email);
    await visitor.type(screen.getByPlaceholderText('Password'), 'Password42');
    await visitor.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер недоступен');
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Login);
  });

  it('Завершает локальный сеанс и показывает сообщение, если сервер выхода недоступен', async () => {
    const visitor = userEvent.setup();
    localStorage.setItem(TOKEN_KEY, 'test-token');
    apiMock.onGet('/login').reply(200, user);
    apiMock.onGet('/favorite').reply(200, []);
    apiMock.onDelete('/logout').networkError();
    renderAt(AppRoute.Main);

    await visitor.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось завершить сеанс на сервере');
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('Остаётся на странице предложения, если вход завершается после ухода с формы', async () => {
    const visitor = userEvent.setup();
    const password = 'Password42';
    const token = 'test-token';
    let respondToLogin!: () => void;
    const loginResponse = new Promise<[number, typeof user & { token: string }]>((resolve) => {
      respondToLogin = () => resolve([200, { ...user, token }]);
    });
    apiMock.onPost('/login', { email: user.email, password }).reply(() => loginResponse);
    apiMock.onGet(`/offers/${offer.id}`).reply(200, fullOffer);
    apiMock.onGet(`/offers/${offer.id}/nearby`).reply(200, []);
    apiMock.onGet(`/comments/${offer.id}`).reply(200, []);
    const { store } = renderAt(AppRoute.Login);

    await visitor.type(await screen.findByPlaceholderText('Email'), user.email);
    await visitor.type(screen.getByPlaceholderText('Password'), password);
    await visitor.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(apiMock.history.post).toHaveLength(1);

    await visitor.click(screen.getByRole('link', { name: '6 cities logo' }));
    await visitor.click(await screen.findByRole('link', { name: offer.title }));
    expect(await screen.findByRole('heading', { name: offer.title })).toBeInTheDocument();

    await act(async () => {
      respondToLogin();
      await loginResponse;
    });

    expect(selectUser(store.getState())?.email).toBe(user.email);
    expect(screen.getByTestId('router-location')).toHaveTextContent(getOfferUrl(offer.id));
  });

  it('Показывает пустое избранное после удаления последнего предложения', async () => {
    const visitor = userEvent.setup();
    apiMock.onGet('/login').reply(200, user);
    apiMock.onGet('/favorite').reply(200, [{ ...offer, isFavorite: true }]);
    apiMock.onPost(`/favorite/${offer.id}/0`).reply(200, offer);
    renderAt(AppRoute.Favorites);

    await visitor.click(await screen.findByRole('button', { name: 'In bookmarks' }));

    expect(await screen.findByText('Nothing yet saved.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: offer.title })).not.toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Favorites);
  });

  it('Группирует избранное по городам и удаляет карточку при клике на закладку', async () => {
    const visitor = userEvent.setup();
    apiMock.onGet('/login').reply(200, user);
    apiMock.onGet('/favorite').reply(200, [
      { ...offer, isFavorite: true },
      { ...otherOffer, isFavorite: true },
      { ...cologneOffer, isFavorite: true },
    ]);
    const url = `/favorite/${offer.id}/0`;
    apiMock.onPost(url).reply(200, offer);
    renderAt(AppRoute.Favorites);

    const [paris, cologne] = within(await screen.findByRole('main')).getAllByRole('listitem');
    expect(within(paris).getByRole('link', { name: 'Paris' })).toBeInTheDocument();
    expect(within(cologne).getByRole('link', { name: 'Cologne' })).toBeInTheDocument();

    const parisCards = within(paris).getAllByRole('article');
    expect(parisCards).toHaveLength(2);
    expect(within(cologne).getByRole('link', { name: cologneOffer.title })).toBeInTheDocument();

    const [card] = parisCards;
    expect(within(card).getByRole('link', { name: offer.title })).toBeInTheDocument();

    await visitor.click(within(card).getByRole('button', { name: 'In bookmarks' }));

    await waitFor(() => expect(card).not.toBeInTheDocument());
    expect(apiMock.history.post.map((request) => request.url)).toEqual([url]);
    expect(within(paris).getByRole('link', { name: otherOffer.title })).toBeInTheDocument();
    expect(within(cologne).getByRole('link', { name: cologneOffer.title })).toBeInTheDocument();

    await visitor.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: '6 cities logo' }));

    expect(await screen.findByRole('heading', { name: 'Cities' })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(AppRoute.Main);
  });

  it('Открывает предложение по ссылке карточки и переключает закладку на странице предложения', async () => {
    const visitor = userEvent.setup();
    apiMock.onGet('/login').reply(200, user);
    apiMock.onGet('/favorite').reply(200, []);
    apiMock.onGet(`/offers/${offer.id}`).reply(200, fullOffer);
    apiMock.onGet(`/offers/${offer.id}/nearby`).reply(200, [otherOffer]);
    apiMock.onGet(`/comments/${offer.id}`).reply(200, [review]);
    const url = `/favorite/${offer.id}/1`;
    const removeUrl = `/favorite/${offer.id}/0`;
    apiMock.onPost(url).reply(200, { ...offer, isFavorite: true });
    apiMock.onPost(removeUrl).reply(200, { ...offer, isFavorite: false });
    renderAt(AppRoute.Main);

    await visitor.click(await screen.findByRole('link', { name: offer.title }));

    expect(await screen.findByRole('heading', { name: offer.title })).toBeInTheDocument();
    expect(screen.getByTestId('router-location').textContent).toBe(getOfferUrl(offer.id));
    expect(await screen.findByRole('textbox', { name: 'Your review' })).toBeInTheDocument();
    expect(await screen.findByText(review.comment)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: otherOffer.title })).toBeInTheDocument();

    const [bookmark] = screen.getAllByRole('button', { name: 'To bookmarks' });
    await visitor.click(bookmark);

    expect(await screen.findByRole('button', { name: 'In bookmarks' })).toBe(bookmark);
    await visitor.click(bookmark);

    await waitFor(() => expect(bookmark).toHaveAccessibleName('To bookmarks'));
    expect(apiMock.history.post.map((request) => request.url)).toEqual([url, removeUrl]);
  });
});
