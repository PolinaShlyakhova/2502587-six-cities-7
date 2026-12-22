import { memo, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import classNames from 'classnames';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectIsFavoriteToggleDisabled, toggleFavorite } from '../../store/slices/offers-slice';
import { selectAuthorizationStatus } from '../../store/user-selectors';
import { getOfferUrl, AppRoute, AuthorizationStatus, PlaceCardVariant, RATING_PERCENT_PER_POINT } from '../../const';
import type { Offer } from '../../types';

const CardImageSize = {
  Standard: { width: 260, height: 200 },
  Favorites: { width: 150, height: 110 },
} as const;

type PlaceCardProps = {
  offer: Offer;
  variant?: PlaceCardVariant;
  isActive?: boolean;
  onMouseEnter?: (offerId: string) => void;
  onMouseLeave?: () => void;
};

function PlaceCard({offer, variant = PlaceCardVariant.Cities, isActive = false, onMouseEnter, onMouseLeave,}: PlaceCardProps) : JSX.Element {
  const {id: offerId, title, type, price, isPremium, isFavorite, rating, previewImage} = offer;
  const offerUrl = getOfferUrl(offerId);

  const cardClass = `${variant}__card place-card`;
  const imageWrapperClass = `${variant}__image-wrapper place-card__image-wrapper`;
  const { width: imageWidth, height: imageHeight } = variant === PlaceCardVariant.Favorites ? CardImageSize.Favorites : CardImageSize.Standard;

  const authorizationStatus = useAppSelector(selectAuthorizationStatus);
  const isFavoriteToggleDisabled = useAppSelector((state) => selectIsFavoriteToggleDisabled(state, offerId));
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const handleFavoriteClick = (evt: MouseEvent<HTMLButtonElement>) => {
    evt.preventDefault();

    if (authorizationStatus !== AuthorizationStatus.Authorized) {
      navigate(AppRoute.Login);
      return;
    }

    dispatch(toggleFavorite({ offerId, isFavorite }));
  };

  const handleCardMouseEnter = () => {
    onMouseEnter?.(offerId);
  };

  return (
    <article
      className={classNames(cardClass, { 'place-card--active': isActive })}
      onMouseEnter={handleCardMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {isPremium && (
        <div className="place-card__mark">
          <span>Premium</span>
        </div>
      )}
      <div className={imageWrapperClass}>
        <Link to={offerUrl}>
          <img className="place-card__image" src={previewImage} width={imageWidth} height={imageHeight}
            alt="Place image"
          />
        </Link>
      </div>
      <div className="place-card__info">
        <div className="place-card__price-wrapper">
          <div className="place-card__price">
            <b className="place-card__price-value">&euro;{price}</b>
            <span className="place-card__price-text">&#47;&nbsp;night</span>
          </div>
          <button
            className={classNames('place-card__bookmark-button button', {
              'place-card__bookmark-button--active': isFavorite,
            })}
            type="button"
            disabled={authorizationStatus === AuthorizationStatus.Unknown ||
              (authorizationStatus === AuthorizationStatus.Authorized && isFavoriteToggleDisabled)}
            onClick={handleFavoriteClick}
          >
            <svg className="place-card__bookmark-icon" width="18" height="19">
              <use xlinkHref="#icon-bookmark"></use>
            </svg>
            <span className="visually-hidden">{isFavorite ? 'In bookmarks' : 'To bookmarks'}</span>
          </button>
        </div>
        <div className="place-card__rating rating">
          <div className="place-card__stars rating__stars">
            <span style={{ width: `${Math.round(rating) * RATING_PERCENT_PER_POINT}%` }}></span>
            <span className="visually-hidden">Rating</span>
          </div>
        </div>
        <h2 className="place-card__name">
          <Link to={offerUrl}>{title}</Link>
        </h2>
        <p className="place-card__type">{type}</p>
      </div>
    </article>
  );
}

const MemoizedPlaceCard = memo(PlaceCard);
export default MemoizedPlaceCard;
