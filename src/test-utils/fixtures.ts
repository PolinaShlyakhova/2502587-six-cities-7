import { CITIES } from '../const';
import type { FullOffer, Offer, ReviewData, UserData } from '../types';

export const offer: Offer = {
  id: 'paris-apartment',
  title: 'Квартира рядом с Сеной',
  type: 'apartment',
  price: 120,
  city: CITIES[0],
  location: CITIES[0].location,
  isFavorite: false,
  isPremium: true,
  rating: 4,
  previewImage: '/img/apartment-01.jpg',
};

export const otherOffer: Offer = {
  ...offer,
  id: 'paris-studio',
  title: 'Тихая студия',
  type: 'room',
  isPremium: false,
};

export const fullOffer: FullOffer = {
  ...offer,
  bedrooms: 2,
  maxAdults: 3,
  description: 'Квартира недалеко от реки.',
  goods: ['Wi-Fi'],
  host: { name: 'Камиль', avatarUrl: '/img/avatar-angelina.jpg', isPro: true },
  images: [offer.previewImage],
};

export const user: UserData = {
  email: 'guest@example.com',
  avatarUrl: '/img/avatar-max.jpg',
  isPro: false,
};

export const review: ReviewData = {
  id: 'first-review',
  date: '2024-03-15T12:00:00.000Z',
  user: { name: 'Макс', avatarUrl: user.avatarUrl, isPro: false },
  comment: 'Отличное место для отдыха.',
  rating: 4,
};

export const newerReview: ReviewData = {
  ...review,
  id: 'second-review',
  date: '2024-04-15T12:00:00.000Z',
  comment: 'В квартире было тихо и уютно.',
  rating: 5,
};
