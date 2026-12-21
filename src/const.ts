import type { Rating, City, SortType } from './types';

export const TOKEN_NAME = 'six-cities-token';
export const TOKEN_HEADER = 'X-Token';
export const RATING_PERCENT_PER_POINT = 20;

export enum ApiRoute {
  Login = '/login',
  Logout = '/logout',
  Offers = '/offers',
  Nearby = 'nearby',
  Favorites = '/favorite',
  Comments = '/comments',
}

export enum HttpStatus {
  Unauthorized = 401,
  NotFound = 404,
}

export enum FavoriteStatus {
  Remove = 0,
  Add = 1,
}

export const CityName = {
  Paris: 'Paris',
  Cologne: 'Cologne',
  Brussels: 'Brussels',
  Amsterdam: 'Amsterdam',
  Hamburg: 'Hamburg',
  Dusseldorf: 'Dusseldorf',
} as const;

export const MarkerGeometry = {
  Size: [27, 39],
  Anchor: [13.5, 39],
} as const;

export const CITIES: City[] = [
  { name: CityName.Paris, location: { latitude: 48.8566, longitude: 2.3522, zoom: 10 } },
  { name: CityName.Cologne, location: { latitude: 50.9375, longitude: 6.9603, zoom: 10 } },
  { name: CityName.Brussels, location: { latitude: 50.8503, longitude: 4.3517, zoom: 10 } },
  { name: CityName.Amsterdam, location: { latitude: 52.3909553943508, longitude: 4.85309666406198, zoom: 10 } },
  { name: CityName.Hamburg, location: { latitude: 53.5511, longitude: 9.9937, zoom: 10 } },
  { name: CityName.Dusseldorf, location: { latitude: 51.2277, longitude: 6.7735, zoom: 10 } },
];

export const PlaceCardVariant = {
  Cities: 'cities',
  Nearby: 'near-places',
  Favorites: 'favorites',
} as const;

export type PlaceCardVariant = typeof PlaceCardVariant[keyof typeof PlaceCardVariant];

export const RATING_OPTIONS: { value: Rating; title: string }[] = [
  { value: 5, title: 'perfect' },
  { value: 4, title: 'good' },
  { value: 3, title: 'not bad' },
  { value: 2, title: 'badly' },
  { value: 1, title: 'terribly' },
];

export enum AppRoute {
  Main = '/',
  Login = '/login',
  Favorites = '/favorites',
  Offer = '/offer/:id',
  NotFound = '/404',
}

export const getOfferUrl = (offerId: string): string => `/offer/${offerId}`;

export const SORT_TYPES = {
  'popular': 'Popular',
  'price-low': 'Price: low to high',
  'price-high': 'Price: high to low',
  'rating': 'Top rated first',
} as const satisfies Record<SortType, string>;

export const AuthorizationStatus = {
  Unknown: 'UNKNOWN',
  Authorized: 'AUTH',
  Unauthorized: 'NO_AUTH',
} as const;

export type AuthorizationStatus = typeof AuthorizationStatus[keyof typeof AuthorizationStatus];
