import { useEffect } from 'react';
import { Navigate, Routes, Route } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchFavorites, fetchOffers } from '../../store/slices/offers-slice';
import { checkAuthorization } from '../../store/slices/user-slice';
import { selectUser } from '../../store/user-selectors';
import MainPage from '../main-page/main-page';
import NotFoundPage from '../not-found-page/not-found-page';
import LoginPage from '../login-page/login-page';
import FavoritesPage from '../favorites-page/favorites-page';
import OfferPage from '../offer-page/offer-page';
import PrivateRoute from '../private-route/private-route';
import { AppRoute } from '../../const';

function App(): JSX.Element {
  const dispatch = useAppDispatch();
  const userEmail = useAppSelector(selectUser)?.email;

  useEffect(() => {
    dispatch(fetchOffers());
    dispatch(checkAuthorization());
  }, [dispatch]);

  useEffect(() => {
    if (userEmail) {
      dispatch(fetchFavorites());
    }
  }, [dispatch, userEmail]);

  return (
    <Routes>
      <Route path={AppRoute.Main} element={<MainPage />}/>
      <Route path={AppRoute.Login} element={<LoginPage />} />
      <Route
        path={AppRoute.Favorites}
        element={
          <PrivateRoute>
            <FavoritesPage />
          </PrivateRoute>
        }
      />
      <Route path={AppRoute.Offer} element={<OfferPage />}/>
      <Route path={AppRoute.NotFound} element={<NotFoundPage />} />
      <Route path="*" element={<Navigate to={AppRoute.NotFound} replace />} />
    </Routes>
  );
}

export default App;
