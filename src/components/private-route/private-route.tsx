import { Navigate } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks';
import Spinner from '../spinner/spinner';
import { AppRoute, AUTHORIZATION_STATUSES } from '../../const';

type PrivateRouteProps = {
  children: JSX.Element;
};

function PrivateRoute({ children }: PrivateRouteProps): JSX.Element {
  const { authorizationStatus } = useAppSelector((state) => state.user);

  if (authorizationStatus === AUTHORIZATION_STATUSES.unknown) {
    return <Spinner />;
  }

  return authorizationStatus === AUTHORIZATION_STATUSES.authorized ? children : <Navigate to={AppRoute.login} />;
}

export default PrivateRoute;
