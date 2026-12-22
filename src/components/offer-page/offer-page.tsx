import { useEffect, useReducer, type MouseEvent } from 'react';
import { useParams, Navigate, useNavigate } from 'react-router-dom';
import classNames from 'classnames';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {fetchOfferDetails, fetchNearbyOffers, toggleFavorite, selectCurrentOfferId, selectIsFavoriteToggleDisabled, selectIsOfferLoading, selectIsOfferNotFound, selectLimitedNearbyOffers, selectOfferDetails,} from '../../store/slices/offers-slice';
import { fetchReviews } from '../../store/slices/reviews-slice';
import { selectReviews } from '../../store/review-selectors';
import { selectAuthorizationStatus } from '../../store/user-selectors';
import { AppRoute, AuthorizationStatus, PlaceCardVariant, RATING_PERCENT_PER_POINT } from '../../const';
import Header from '../header/header';
import ReviewForm from '../review-form/review-form';
import ReviewsList from '../reviews-list/reviews-list';
import OffersList from '../offers-list/offers-list';
import Map from '../map/map';
import LoadError from '../load-error/load-error';
import Spinner from '../spinner/spinner';

type OfferRouteParams = { id: string };

const OFFER_IMAGES_LIMIT = 6;

function loadAttemptReducer(attempt: number): number {
  return attempt + 1;
}

function OfferPage() : JSX.Element {
  const { id: offerId } = useParams<OfferRouteParams>();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const [loadAttempt, retryLoad] = useReducer(loadAttemptReducer, 0);

  const offerDetails = useAppSelector(selectOfferDetails);
  const nearbyOffers = useAppSelector(selectLimitedNearbyOffers);
  const isOfferLoading = useAppSelector(selectIsOfferLoading);
  const isOfferNotFound = useAppSelector(selectIsOfferNotFound);
  const currentOfferId = useAppSelector(selectCurrentOfferId);
  const reviews = useAppSelector(selectReviews);
  const authorizationStatus = useAppSelector(selectAuthorizationStatus);
  const isFavoriteToggleDisabled = useAppSelector((state) => !offerId || selectIsFavoriteToggleDisabled(state, offerId));

  useEffect(() => {
    if (!offerId) {
      return;
    }

    let active = true;
    const requests: { abort: () => void }[] = [];

    // Let an immediate effect cleanup cancel the load before sending any requests.
    queueMicrotask(() => {
      if (active) {
        requests.push(
          dispatch(fetchOfferDetails(offerId)),
          dispatch(fetchNearbyOffers(offerId)),
          dispatch(fetchReviews(offerId)),
        );
      }
    });

    return () => {
      active = false;
      requests.forEach((request) => request.abort());
    };
  }, [offerId, dispatch, loadAttempt]);

  const handleFavoriteClick = (evt: MouseEvent<HTMLButtonElement>) => {
    evt.preventDefault();
    if (!offerDetails) {
      return;
    }

    if (authorizationStatus !== AuthorizationStatus.Authorized) {
      navigate(AppRoute.Login);
      return;
    }

    dispatch(toggleFavorite({ offerId: offerDetails.id, isFavorite: offerDetails.isFavorite }));
  };

  if (!offerId || (offerId === currentOfferId && isOfferNotFound)) {
    return <Navigate to={AppRoute.NotFound} replace />;
  }

  if (offerId !== currentOfferId || isOfferLoading) {
    return <Spinner />;
  }

  if (!offerDetails) {
    return (
      <div className="page">
        <Header />
        <main className="page__main container">
          <LoadError
            message="Не удалось загрузить предложение."
            onRetry={retryLoad}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="page">
      <Header />
      <main className="page__main page__main--offer">
        <section className="offer">
          <div className="offer__gallery-container container">
            <div className="offer__gallery">
              {offerDetails.images.slice(0, OFFER_IMAGES_LIMIT).map((image) => (
                <div className="offer__image-wrapper" key={image}>
                  <img className="offer__image" src={image} alt="Photo studio"/>
                </div>
              ))}
            </div>
          </div>
          <div className="offer__container container">
            <div className="offer__wrapper">
              {offerDetails.isPremium && (
                <div className="offer__mark">
                  <span>Premium</span>
                </div>
              )}
              <div className="offer__name-wrapper">
                <h1 className="offer__name">
                  {offerDetails.title}
                </h1>
                <button
                  className={classNames('offer__bookmark-button button', {
                    'offer__bookmark-button--active': offerDetails.isFavorite,
                  })}
                  type="button"
                  disabled={authorizationStatus === AuthorizationStatus.Unknown ||
                    (authorizationStatus === AuthorizationStatus.Authorized && isFavoriteToggleDisabled)}
                  onClick={handleFavoriteClick}
                >
                  <svg className="offer__bookmark-icon" width="31" height="33">
                    <use xlinkHref="#icon-bookmark"></use>
                  </svg>
                  <span className="visually-hidden">{offerDetails.isFavorite ? 'In bookmarks' : 'To bookmarks'}</span>
                </button>
              </div>
              <div className="offer__rating rating">
                <div className="offer__stars rating__stars">
                  <span style={{ width: `${Math.round(offerDetails.rating) * RATING_PERCENT_PER_POINT}%` }}></span>
                  <span className="visually-hidden">Rating</span>
                </div>
                <span className="offer__rating-value rating__value">{offerDetails.rating}</span>
              </div>
              <ul className="offer__features">
                <li className="offer__feature offer__feature--entire">
                  {offerDetails.type.charAt(0).toUpperCase() + offerDetails.type.slice(1)}
                </li>
                <li className="offer__feature offer__feature--bedrooms">
                  {offerDetails.bedrooms} {offerDetails.bedrooms === 1 ? 'Bedroom' : 'Bedrooms'}
                </li>
                <li className="offer__feature offer__feature--adults">
                  Max {offerDetails.maxAdults} {offerDetails.maxAdults === 1 ? 'adult' : 'adults'}
                </li>
              </ul>
              <div className="offer__price">
                <b className="offer__price-value">&euro;{offerDetails.price}</b>
                <span className="offer__price-text">&nbsp;night</span>
              </div>
              <div className="offer__inside">
                <h2 className="offer__inside-title">What&apos;s inside</h2>
                <ul className="offer__inside-list">
                  {offerDetails.goods.map((good: string) => (
                    <li className="offer__inside-item" key={good}>
                      {good}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="offer__host">
                <h2 className="offer__host-title">Meet the host</h2>
                <div className="offer__host-user user">
                  <div className={classNames('offer__avatar-wrapper user__avatar-wrapper', {
                    'offer__avatar-wrapper--pro': offerDetails.host.isPro,
                  })}
                  >
                    <img className="offer__avatar user__avatar" src={offerDetails.host.avatarUrl} width="74" height="74"
                      alt="Host avatar"
                    />
                  </div>
                  <span className="offer__user-name">
                    {offerDetails.host.name}
                  </span>
                  {offerDetails.host.isPro && (
                    <span className="offer__user-status">Pro</span>
                  )}
                </div>
                <div className="offer__description">
                  <p className="offer__text">
                    {offerDetails.description}
                  </p>
                </div>
              </div>
              <section className="offer__reviews reviews">
                <ReviewsList reviews={reviews} />
                {authorizationStatus === AuthorizationStatus.Authorized && <ReviewForm offerId={offerDetails.id} />}
              </section>
            </div>
          </div>
          <section className="offer__map map">
            <Map
              offers={[...nearbyOffers, offerDetails]}
              city={offerDetails.city}
              selectedOfferId={offerDetails.id}
            />
          </section>
        </section>
        <div className="container">
          <section className="near-places places">
            <h2 className="near-places__title">Other places in the neighbourhood</h2>

            <OffersList
              offers={nearbyOffers}
              variant={PlaceCardVariant.Nearby}
              className="near-places__list places__list"
            />

          </section>
        </div>
      </main>
    </div>
  );
}

export default OfferPage;
