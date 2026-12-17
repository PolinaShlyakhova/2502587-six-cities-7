import { useCallback, memo } from 'react';
import PlaceCard from '../place-card/place-card';
import type { Offer } from '../../types';
import { PlaceCardVariant } from '../../const';

type OffersListProps = {
  offers: Offer[];
  variant?: PlaceCardVariant;
  className?: string;
  activeOfferId?: string | null;
  onCardHover?: (offerId: string | null) => void;
};

function OffersList({
  offers,
  variant = PlaceCardVariant.Cities,
  className = 'cities__places-list places__list tabs__content',
  activeOfferId,
  onCardHover
}: OffersListProps): JSX.Element {
  const handleCardMouseEnter = useCallback((offerId: string) => {
    if (onCardHover) {
      onCardHover(offerId);
    }
  }, [onCardHover]);

  const handleCardMouseLeave = useCallback(() => {
    if (onCardHover) {
      onCardHover(null);
    }
  }, [onCardHover]);

  return (
    <div className={className}>
      {offers.map((offer) => (
        <PlaceCard
          key={offer.id}
          offer={offer}
          variant={variant}
          isActive={offer.id === activeOfferId}
          onMouseEnter={handleCardMouseEnter}
          onMouseLeave={handleCardMouseLeave}
        />
      ))}
    </div>
  );
}

const MemoizedOffersList = memo(OffersList);
export default MemoizedOffersList;
