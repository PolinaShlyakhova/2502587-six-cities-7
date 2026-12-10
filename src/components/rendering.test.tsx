import type { ReactElement } from 'react';
import { render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoute, AuthorizationStatus, CITIES } from '../const';
import type { RootState } from '../store';
import { newerReview, offer, otherOffer, review, user } from '../test-utils/fixtures';
import { makeTestStore } from '../test-utils/test-store';
import CitiesList from './cities-list/cities-list';
import EmptyPlaces from './empty-places/empty-places';
import FavoritesEmptyPage from './favorites-empty-page/favorites-empty-page';
import Header from './header/header';
import LoginPage from './login-page/login-page';
import NotFoundPage from './not-found-page/not-found-page';
import OfferNotLoggedPage from './offer-not-logged-page/offer-not-logged-page';
import OffersList from './offers-list/offers-list';
import PlaceCard from './place-card/place-card';
import ReviewForm from './review-form/review-form';
import Review from './review/review';
import ReviewsList from './reviews-list/reviews-list';
import SortingOptions from './sorting-options/sorting-options';
import Spinner from './spinner/spinner';

function renderWithProviders(component: ReactElement, state?: Partial<RootState>) {
  return render(
    <Provider store={makeTestStore(state)}>
      <MemoryRouter>{component}</MemoryRouter>
    </Provider>
  );
}

describe('Список городов', () => {
  it('Показывает ссылки на все города и выделяет текущий город', () => {
    const cities = CITIES.slice(0, 2);
    renderWithProviders(<CitiesList cities={cities} currentCity={cities[1]} onCityClick={vi.fn()} />);

    expect(screen.getAllByRole('link')).toHaveLength(cities.length);
    expect(screen.getByRole('link', { name: 'Paris' })).toHaveAttribute('href', AppRoute.Main);
    expect(screen.getByRole('link', { name: 'Cologne' })).toHaveClass('tabs__item--active');
    expect(screen.getByRole('link', { name: 'Paris' })).not.toHaveClass('tabs__item--active');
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
  });
});

describe('Шапка сайта', () => {
  it('Показывает гостю логотип и ссылку для входа', () => {
    renderWithProviders(<Header />);

    expect(screen.getByRole('link', { name: '6 cities logo' })).toHaveAttribute('href', AppRoute.Main);
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', AppRoute.Login);
  });

  it('Показывает данные пользователя, число избранных предложений и ссылку для выхода', () => {
    const state = makeTestStore().getState();
    renderWithProviders(<Header />, {
      user: { ...state.user, authorizationStatus: AuthorizationStatus.Auth, user },
      offers: { ...state.offers, favoriteOffers: [{ ...offer, isFavorite: true }] },
    });

    const profile = screen.getByRole('link', { name: /guest@example\.com/ });
    expect(profile).toHaveAttribute('href', AppRoute.Favorites);
    expect(within(profile).getByText('1')).toBeInTheDocument();
    expect(within(profile).getByRole('img', { name: 'User avatar' })).toHaveAttribute('src', user.avatarUrl);
    expect(screen.getByRole('link', { name: 'Sign out' })).toBeInTheDocument();
  });
});

describe('Страница входа', () => {
  it('Показывает форму входа и ошибку авторизации из хранилища', () => {
    const state = makeTestStore().getState();
    renderWithProviders(<LoginPage />, { user: { ...state.user, authError: 'Неверный логин или пароль' } });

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

    expect(screen.getByRole('heading', { name: '404 Not Found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Вернуться на главную' })).toHaveAttribute('href', AppRoute.Main);
  });
});

describe('Страница предложения для гостя', () => {
  it('Показывает заголовок предложения, галерею и ссылку для входа', () => {
    renderWithProviders(<OfferNotLoggedPage />);

    expect(screen.getByRole('heading', { name: 'Beautiful & luxurious studio at great location' })).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: 'Photo studio' })).toHaveLength(6);
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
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
});

describe('Отзыв', () => {
  it('Показывает автора, аватар, текст и отформатированную дату отзыва', () => {
    render(<ul><Review review={review} /></ul>);

    expect(screen.getByText(review.user.name)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Reviews avatar' })).toHaveAttribute('src', review.user.avatarUrl);
    expect(screen.getByText(review.comment)).toBeInTheDocument();
    expect(screen.getByText('March 2024')).toHaveAttribute('datetime', review.date);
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
});

describe('Форма отзыва', () => {
  it('Показывает пустое поле отзыва, пять вариантов оценки и неактивную кнопку отправки', () => {
    renderWithProviders(<ReviewForm offerId={offer.id} />);

    expect(screen.getByRole('textbox', { name: 'Your review' })).toHaveValue('');
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual(['5', '4', '3', '2', '1']);
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });

  it('Показывает ошибку отправки отзыва из хранилища', () => {
    const state = makeTestStore().getState();
    renderWithProviders(<ReviewForm offerId={offer.id} />, {
      reviews: { ...state.reviews, reviewError: 'Не удалось отправить отзыв' },
    });

    expect(screen.getByText('Не удалось отправить отзыв')).toBeInTheDocument();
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
});

describe('Индикатор загрузки', () => {
  it('Показывает индикатор загрузки', () => {
    const { container } = render(<Spinner />);

    expect(container.querySelector('.spinner .spinner__circle')).toBeInTheDocument();
  });
});
