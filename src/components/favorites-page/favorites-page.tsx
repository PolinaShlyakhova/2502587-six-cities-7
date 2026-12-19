import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import PlaceCard from '../place-card/place-card';
import FavoritesEmptyPage from '../favorites-empty-page/favorites-empty-page';
import Header from '../header/header';
import LoadError from '../load-error/load-error';
import { useAppSelector, useAppDispatch } from '../../store/hooks';
import {changeCity, fetchFavorites, selectFavoriteCount, selectFavoriteOffersByCity, selectFavoritesError, selectIsFavoritesLoading,} from '../../store/slices/offers-slice';
import Spinner from '../spinner/spinner';
import { AppRoute, PlaceCardVariant } from '../../const';

function FavoritesPage() : JSX.Element {
  const dispatch = useAppDispatch();

  const favoriteCount = useAppSelector(selectFavoriteCount);
  const offersByCity = useAppSelector(selectFavoriteOffersByCity);
  const isFavoritesLoading = useAppSelector(selectIsFavoritesLoading);
  const favoritesError = useAppSelector(selectFavoritesError);

  useEffect(() => {
    dispatch(fetchFavorites());
  }, [dispatch]);

  const handleRetryButtonClick = () => {
    dispatch(fetchFavorites());
  };

  if (isFavoritesLoading || favoritesError) {
    return (
      <div className="page">
        <Header />
        <main className="page__main page__main--favorites container">
          {favoritesError
            ? (
              <LoadError
                message={favoritesError}
                onRetry={handleRetryButtonClick}
              />
            )
            : <Spinner />}
        </main>
      </div>
    );
  }

  if (favoriteCount === 0) {
    return <FavoritesEmptyPage />;
  }

  return (
    <div className="page">
      <Header />
      <main className="page__main page__main--favorites">
        <div className="page__favorites-container container">
          <section className="favorites">
            <h1 className="favorites__title">Saved listing</h1>
            <ul className="favorites__list">
              {Object.entries(offersByCity).map(([city, cityOffers]) => (
                <li className="favorites__locations-items" key={city}>
                  <div className="favorites__locations locations locations--current">
                    <div className="locations__item">
                      <Link
                        className="locations__item-link"
                        to={AppRoute.Main}
                        onClick={function handleCityLinkClick() {
                          dispatch(changeCity(cityOffers[0].city));
                        }}
                      >
                        <span>{city}</span>
                      </Link>
                    </div>
                  </div>
                  <div className="favorites__places">
                    {cityOffers.map((offer) => (
                      <PlaceCard key={offer.id} offer={offer} variant={PlaceCardVariant.Favorites}/>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
      <footer className="footer container">
        <Link className="footer__logo-link" to={AppRoute.Main}>
          <img className="footer__logo" src="/img/logo.svg" alt="6 cities logo" width="64" height="33"/>
        </Link>
      </footer>
    </div>
  );
}

export default FavoritesPage;
