import { useState, useCallback } from 'react';
import classNames from 'classnames';
import Header from '../header/header';
import OffersList from '../offers-list/offers-list';
import Map from '../map/map';
import CitiesList from '../cities-list/cities-list';
import SortingOptions from '../sorting-options/sorting-options';
import EmptyPlaces from '../empty-places/empty-places';
import LoadError from '../load-error/load-error';
import Spinner from '../spinner/spinner';
import { useAppSelector, useAppDispatch } from '../../store/hooks';
import {changeCity, fetchOffers, selectCity, selectIsOffersLoading, selectOffersError, selectSortedOffers,} from '../../store/slices/offers-slice';
import { CITIES } from '../../const';
import type { City } from '../../types';

function MainPage(): JSX.Element {
  const dispatch = useAppDispatch();
  const [activeOfferId, setActiveOfferId] = useState<string | null>(null);

  const city = useAppSelector(selectCity);
  const isOffersLoading = useAppSelector(selectIsOffersLoading);
  const offersError = useAppSelector(selectOffersError);
  const sortedOffers = useAppSelector(selectSortedOffers);
  const hasOffers = sortedOffers.length > 0;

  const handleCityClick = useCallback((newCity: City) => {
    dispatch(changeCity(newCity));
  }, [dispatch]);

  const handleRetryButtonClick = () => {
    dispatch(fetchOffers());
  };

  if (isOffersLoading || offersError) {
    return (
      <div className="page page--gray page--main">
        <Header />
        <main className="page__main page__main--index container">
          {offersError
            ? (
              <LoadError
                message={offersError}
                onRetry={handleRetryButtonClick}
              />
            )
            : <Spinner />}
        </main>
      </div>
    );
  }

  return (
    <div className="page page--gray page--main">
      <Header />
      <main className={classNames('page__main page__main--index', { 'page__main--index-empty': !hasOffers })}>
        <h1 className="visually-hidden">Cities</h1>
        <div className="tabs">
          <section className="locations container">
            <CitiesList
              cities={CITIES}
              currentCity={city}
              onCityClick={handleCityClick}
            />
          </section>
        </div>
        <div className="cities">
          {!hasOffers ? (
            <EmptyPlaces cityName={city.name} />
          ) : (
            <div className="cities__places-container container">
              <section className="cities__places places">
                <h2 className="visually-hidden">Places</h2>
                <b className="places__found">{sortedOffers.length} places to stay in {city.name}</b>
                <SortingOptions />
                <OffersList
                  offers={sortedOffers}
                  activeOfferId={activeOfferId}
                  onCardHover={setActiveOfferId}
                />
              </section>
              <div className="cities__right-section">
                <Map
                  offers={sortedOffers}
                  city={city}
                  selectedOfferId={activeOfferId}
                />
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default MainPage;
