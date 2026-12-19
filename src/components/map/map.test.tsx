import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CITIES } from '../../const';
import { offer, otherOffer } from '../../test-utils/fixtures';
import Map from './map';

describe('Карта', () => {
  it('Выделяет маркер выбранного предложения и сбрасывает выделение', () => {
    const offers = [offer, otherOffer];
    const { container, rerender } = render(<Map offers={offers} city={offer.city} selectedOfferId={null} />);
    const [firstMarker, secondMarker] = container.querySelectorAll('.leaflet-marker-icon');

    expect(container.querySelectorAll('.leaflet-marker-icon')).toHaveLength(2);
    expect(firstMarker).toHaveAttribute('src', '/img/pin.svg');
    expect(secondMarker).toHaveAttribute('src', '/img/pin.svg');

    rerender(<Map offers={offers} city={offer.city} selectedOfferId={otherOffer.id} />);

    expect(firstMarker).toHaveAttribute('src', '/img/pin.svg');
    expect(secondMarker).toHaveAttribute('src', '/img/pin-active.svg');

    rerender(<Map offers={offers} city={offer.city} selectedOfferId={null} />);

    expect(secondMarker).toHaveAttribute('src', '/img/pin.svg');
  });

  it('Заменяет маркеры при смене города и удаляет карту при размонтировании', () => {
    const { container, rerender, unmount } = render(
      <Map offers={[offer]} city={offer.city} selectedOfferId={null} />,
      { wrapper: StrictMode }
    );
    expect(container.querySelectorAll('.leaflet-map-pane')).toHaveLength(1);
    const oldMarker = container.querySelector('.leaflet-marker-icon');
    const city = CITIES[1];
    const cityOffer = { ...otherOffer, city, location: city.location };

    rerender(<Map offers={[cityOffer]} city={city} selectedOfferId={cityOffer.id} />);

    expect(oldMarker).not.toBeInTheDocument();
    expect(container.querySelectorAll('.leaflet-marker-icon')).toHaveLength(1);
    expect(container.querySelector('.leaflet-marker-icon')).toHaveAttribute('src', '/img/pin-active.svg');

    const map = container.querySelector('.leaflet-container');
    expect(map?.querySelector('.leaflet-map-pane')).toBeInTheDocument();

    unmount();

    expect(map?.querySelector('.leaflet-map-pane')).toBeNull();
  });
});
