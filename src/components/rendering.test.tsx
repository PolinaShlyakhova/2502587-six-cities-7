import type { ReactElement } from 'react';
import axios, { type AxiosInstance } from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoute, CITIES } from '../const';
import type { RootState } from '../store';
import { newerReview, offer, otherOffer, review, user } from '../test-utils/fixtures';
import { makeTestStore } from '../test-utils/test-store';
import CitiesList from './cities-list/cities-list';
import EmptyPlaces from './empty-places/empty-places';
import FavoritesEmptyPage from './favorites-empty-page/favorites-empty-page';
import Header from './header/header';
import LoadError from './load-error/load-error';
import LoginPage from './login-page/login-page';
import NotFoundPage from './not-found-page/not-found-page';
import OffersList from './offers-list/offers-list';
import PlaceCard from './place-card/place-card';
import ReviewForm from './review-form/review-form';
import Review from './review/review';
import ReviewsList from './reviews-list/reviews-list';
import SortingOptions from './sorting-options/sorting-options';
import Spinner from './spinner/spinner';

function renderWithProviders(component: ReactElement, state?: Partial<RootState>, api?: AxiosInstance) {
  const store = makeTestStore(state, api);
  return render(
    <Provider store={store}>
      <MemoryRouter>{component}</MemoryRouter>
    </Provider>
  );
}

describe('Список городов', () => {
  it('Выделяет текущий город и передаёт выбранный город при клике', async () => {
    const visitor = userEvent.setup();
    const cities = CITIES.slice(0, 2);
    const onCityClick = vi.fn();
    renderWithProviders(<CitiesList cities={cities} currentCity={cities[1]} onCityClick={onCityClick} />);

    expect(screen.getAllByRole('link')).toHaveLength(cities.length);
    const paris = screen.getByRole('link', { name: 'Paris' });
    expect(paris).toHaveAttribute('href', AppRoute.Main);
    expect(screen.getByRole('link', { name: 'Cologne' })).toHaveClass('tabs__item--active');
    expect(paris).not.toHaveClass('tabs__item--active');

    await visitor.click(paris);

    expect(onCityClick.mock.calls).toEqual([[cities[0]]]);
  });
});

describe('Пустой список предложений', () => {
  it('Показывает сообщение об отсутствии предложений в выбранном городе', () => {
    render(<EmptyPlaces cityName="Amsterdam" />);

    expect(screen.getByText('No places to stay available')).toBeInTheDocument();
    expect(screen.getByText('We could not find any property available at the moment in Amsterdam')).toBeInTheDocument();
  });
});

describe('Страница пустого избранного', () => {
  it('Показывает сообщение о пустом избранном и ссылки на главную', () => {
    renderWithProviders(<FavoritesEmptyPage />);

    expect(screen.getByRole('heading', { name: 'Favorites (empty)' })).toBeInTheDocument();
    expect(screen.getByText('Nothing yet saved.')).toBeInTheDocument();
    const logoLinks = screen.getAllByRole('link', { name: '6 cities logo' });
    expect(logoLinks).toHaveLength(2);
    logoLinks.forEach((link) => expect(link).toHaveAttribute('href', AppRoute.Main));
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', AppRoute.Login);
  });
});

describe('Шапка сайта', () => {
  it('Показывает гостю логотип и ссылку для входа', () => {
    renderWithProviders(<Header />);

    expect(screen.getByRole('link', { name: '6 cities logo' })).toHaveAttribute('href', AppRoute.Main);
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', AppRoute.Login);
  });

  it('Показывает данные пользователя, число избранных предложений и кнопку выхода', () => {
    const state = makeTestStore().getState();
    renderWithProviders(<Header />, {
      user: { ...state.user, user },
      offers: { ...state.offers, favoriteOffers: [{ ...offer, isFavorite: true }] },
    });

    const profile = screen.getByRole('link', { name: /guest@example\.com/ });
    expect(profile).toHaveAttribute('href', AppRoute.Favorites);
    expect(within(profile).getByText('1')).toBeInTheDocument();
    expect(within(profile).getByRole('img', { name: 'User avatar' })).toHaveAttribute('src', user.avatarUrl);
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });
});

describe('Страница входа', () => {
  it('Показывает форму входа и ошибку авторизации из хранилища', () => {
    const state = makeTestStore().getState();
    renderWithProviders(<LoginPage />, {user: { ...state.user, user: null, authorizationError: 'Неверный логин или пароль' },});

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByPlaceholderText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    expect(screen.getByText('Неверный логин или пароль')).toBeInTheDocument();
  });
});

describe('Страница ошибки 404', () => {
  it('Показывает заголовок ошибки 404 и ссылку на главную', () => {
    renderWithProviders(<NotFoundPage />);

    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '404 Not Found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Вернуться на главную' })).toHaveAttribute('href', AppRoute.Main);
  });
});

describe('Список предложений', () => {
  it('Показывает карточку для каждого предложения и выделяет активную', () => {
    renderWithProviders(<OffersList offers={[offer, otherOffer]} activeOfferId={otherOffer.id} />);

    const [firstCard, secondCard] = screen.getAllByRole('article');
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(within(firstCard).getByRole('heading', { name: offer.title })).toBeInTheDocument();
    expect(firstCard).not.toHaveClass('place-card--active');
    expect(within(secondCard).getByRole('heading', { name: otherOffer.title })).toBeInTheDocument();
    expect(secondCard).toHaveClass('place-card--active');
  });

  it('Передаёт идентификатор карточки при наведении и сбрасывает его при уходе курсора', async () => {
    const visitor = userEvent.setup();
    const onCardHover = vi.fn();
    renderWithProviders(<OffersList offers={[offer]} onCardHover={onCardHover} />);
    const card = screen.getByRole('article');

    await visitor.hover(card);
    await visitor.unhover(card);

    expect(onCardHover.mock.calls).toEqual([[offer.id], [null]]);
  });
});

describe('Карточка предложения', () => {
  it('Показывает ссылку, цену, фотографию, тип жилья и отметку премиум', () => {
    renderWithProviders(<PlaceCard offer={offer} />);

    expect(screen.getByRole('link', { name: offer.title })).toHaveAttribute('href', '/offer/paris-apartment');
    expect(screen.getByRole('img', { name: 'Place image' })).toHaveAttribute('src', offer.previewImage);
    expect(screen.getByText('€120')).toBeInTheDocument();
    expect(screen.getByText('apartment')).toBeInTheDocument();
    expect(screen.getByText('Premium')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'To bookmarks' })).toBeInTheDocument();
  });

  it('Показывает активную закладку для избранного предложения', () => {
    renderWithProviders(<PlaceCard offer={{ ...otherOffer, isFavorite: true }} variant="favorites" />);

    expect(screen.getByRole('button', { name: 'In bookmarks' })).toBeInTheDocument();
    expect(screen.queryByText('Premium')).not.toBeInTheDocument();
  });

  it.each([[3.1, '60%'], [4.5, '100%']])('Округляет рейтинг %s до целого числа звёзд', (rating, width) => {
    const { container } = renderWithProviders(<PlaceCard offer={{ ...offer, rating }} />);

    expect(container.querySelector('.place-card__stars > span')).toHaveStyle({ width });
  });
});

describe('Отзыв', () => {
  it('Показывает автора, аватар, текст и отформатированную дату отзыва', () => {
    const { container } = render(<ul><Review review={review} /></ul>);

    expect(screen.getByText(review.user.name)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Reviews avatar' })).toHaveAttribute('src', review.user.avatarUrl);
    expect(screen.getByText(review.comment)).toBeInTheDocument();
    expect(screen.getByText('March 2024')).toHaveAttribute('datetime', review.date);
    expect(container.querySelector('.reviews__stars > span')).toHaveStyle({ width: '80%' });
  });
});

describe('Список отзывов', () => {
  it('Показывает количество и тексты отзывов', () => {
    render(<ReviewsList reviews={[newerReview, review]} />);

    expect(screen.getByRole('heading', { name: 'Reviews · 2' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText(newerReview.comment)).toBeInTheDocument();
    expect(screen.getByText(review.comment)).toBeInTheDocument();
  });

  it('Показывает десять самых новых отзывов и сохраняет общий счётчик при обновлении списка', () => {
    const reviews = Array.from({ length: 12 }, (_, index) => ({
      ...review,
      id: `review-${index}`,
      date: new Date(Date.UTC(2024, 2, index + 1, 12)).toISOString(),
      comment: `Отзыв ${index + 1}`,
    }));
    const { rerender } = render(<ReviewsList reviews={reviews} />);
    const readComments = () => screen.getAllByRole('listitem').map((item) => item.querySelector('.reviews__text')?.textContent);

    expect(screen.getByRole('heading', { name: 'Reviews · 12' })).toBeInTheDocument();
    expect(readComments()).toEqual(reviews.slice(2).reverse().map(({ comment }) => comment));

    rerender(<ReviewsList reviews={[...reviews, newerReview]} />);

    expect(screen.getByRole('heading', { name: 'Reviews · 13' })).toBeInTheDocument();
    expect(readComments()).toEqual([newerReview.comment, ...reviews.slice(3).reverse().map(({ comment }) => comment)]);
  });
});

describe('Форма отзыва', () => {
  it('Показывает пустое поле отзыва, пять вариантов оценки и неактивную кнопку отправки', () => {
    renderWithProviders(<ReviewForm offerId={offer.id} />);

    expect(screen.getByRole('textbox', { name: 'Your review' })).toHaveValue('');
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual(['5', '4', '3', '2', '1']);
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });

  it('Блокирует форму при отправке и восстанавливает черновик после ошибки', async () => {
    const visitor = userEvent.setup();
    const api = axios.create();
    const apiMock = new MockAdapter(api, { onNoMatch: 'throwException' });
    let respondWithError!: (response: [number]) => void;
    const response = new Promise<[number]>((resolve) => {
      respondWithError = resolve;
    });
    apiMock.onPost(`/comments/${offer.id}`).replyOnce(() => response);
    renderWithProviders(<ReviewForm offerId={offer.id} />, undefined, api);
    const textbox = screen.getByRole('textbox', { name: 'Your review' });
    const rating = screen.getAllByRole('radio')[0];
    const submit = screen.getByRole('button', { name: 'Submit' });
    const comment = 'A quiet apartment within walking distance of the city centre.';

    await visitor.click(rating);
    await visitor.click(textbox);
    await visitor.paste(comment);
    await visitor.click(submit);

    expect(textbox).toBeDisabled();
    screen.getAllByRole('radio').forEach((option) => expect(option).toBeDisabled());
    expect(submit).toBeDisabled();
    await visitor.click(submit);
    expect(apiMock.history.post).toHaveLength(1);

    respondWithError([500]);

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось отправить отзыв');
    expect(textbox).toBeEnabled();
    expect(rating).toBeEnabled();
    expect(textbox).toHaveValue(comment);
    expect(rating).toBeChecked();
    expect(submit).toBeEnabled();

    apiMock.onPost(`/comments/${offer.id}`, { comment, rating: 5 }).reply(201, review);
    await visitor.click(submit);

    await waitFor(() => {
      expect(textbox).toHaveValue('');
      expect(rating).not.toBeChecked();
    });
    expect(textbox).toBeEnabled();
    expect(rating).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(2);
  });

  it('Проверяет длину текста и оценку и позволяет отправлять отзывы подряд', async () => {
    const visitor = userEvent.setup();
    const api = axios.create();
    const apiMock = new MockAdapter(api, { onNoMatch: 'throwException' });
    const url = `/comments/${offer.id}`;
    const comment = 'a'.repeat(50);
    const secondComment = 'b'.repeat(300);
    apiMock.onPost(url, { comment, rating: 5 }).reply(200, { ...review, comment, rating: 5 });
    apiMock.onPost(url, { comment: secondComment, rating: 1 }).reply(200, { ...newerReview, comment: secondComment, rating: 1 });
    renderWithProviders(<ReviewForm offerId={offer.id} />, undefined, api);
    const textbox = screen.getByRole('textbox', { name: 'Your review' });
    const radio = screen.getAllByRole('radio')[0];
    const submit = screen.getByRole('button', { name: 'Submit' });

    await visitor.click(textbox);
    await visitor.paste(comment);
    expect(submit).toBeDisabled();

    await visitor.clear(textbox);
    await visitor.paste('a'.repeat(49));
    await visitor.click(radio);

    expect(radio).toBeChecked();
    expect(submit).toBeDisabled();
    expect(apiMock.history.post).toHaveLength(0);

    await visitor.clear(textbox);
    await visitor.paste(`  ${'a'.repeat(301)}  `);
    expect(submit).toBeDisabled();

    await visitor.clear(textbox);
    await visitor.paste(`  ${comment}  `);
    expect(submit).toBeEnabled();

    await visitor.click(submit);

    await waitFor(() => {
      expect(textbox).toHaveValue('');
      expect(radio).not.toBeChecked();
    });
    expect(submit).toBeDisabled();

    const oneStar = screen.getAllByRole('radio')[4];
    await visitor.click(oneStar);
    await visitor.click(textbox);
    await visitor.paste(secondComment);
    expect(submit).toBeEnabled();
    await visitor.click(submit);

    await waitFor(() => {
      expect(textbox).toHaveValue('');
      expect(oneStar).not.toBeChecked();
    });
    expect(apiMock.history.post.map((request) => request.url)).toEqual([url, url]);
    expect(submit).toBeDisabled();
  });
});

describe('Варианты сортировки', () => {
  it('Показывает варианты сортировки и выделяет выбранный', () => {
    const state = makeTestStore().getState();
    renderWithProviders(<SortingOptions />, { offers: { ...state.offers, sortType: 'rating' } });

    expect(screen.getByText('Sort by')).toBeInTheDocument();
    const options = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(options.map((option) => option.textContent)).toEqual([
      'Popular', 'Price: low to high', 'Price: high to low', 'Top rated first',
    ]);
    expect(options[3]).toHaveClass('places__option--active');
  });

  it('Открывает меню, применяет выбранный вариант и закрывает меню', async () => {
    const visitor = userEvent.setup();
    renderWithProviders(<SortingOptions />);
    const options = screen.getByRole('list');
    const menu = screen.getByText('Popular', { selector: '.places__sorting-type' });
    expect(options).not.toHaveClass('places__options--opened');
    await visitor.click(menu);
    expect(options).toHaveClass('places__options--opened');
    await visitor.click(menu);
    expect(options).not.toHaveClass('places__options--opened');
    await visitor.click(menu);
    expect(options).toHaveClass('places__options--opened');

    const option = within(options).getByText('Price: high to low');
    await visitor.click(option);
    expect(option).toHaveClass('places__option--active');
    expect(options).not.toHaveClass('places__options--opened');
    expect(screen.getByText('Price: high to low', { selector: '.places__sorting-type' })).toBeInTheDocument();
  });
});

describe('Индикатор загрузки', () => {
  it('Показывает индикатор загрузки', () => {
    const { container } = render(<Spinner />);

    expect(container.querySelector('.spinner .spinner__circle')).toBeInTheDocument();
  });
});

describe('Ошибка загрузки', () => {
  it('Показывает сообщение и повторяет загрузку по нажатию кнопки', async () => {
    const visitor = userEvent.setup();
    const onRetry = vi.fn();
    const message = 'Не удалось загрузить предложения.';
    render(<LoadError message={message} onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent(message);
    await visitor.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
