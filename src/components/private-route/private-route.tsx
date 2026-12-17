import { Navigate } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks';
import Spinner from '../spinner/spinner';
import { AppRoute, authorizationStatuses } from '../../const';

type PrivateRouteProps = {
  children: JSX.Element;
};

function PrivateRoute({ children }: PrivateRouteProps): JSX.Element {
  const { authorizationStatus } = useAppSelector((state) => state.user);

  if (authorizationStatus === authorizationStatuses.unknown) {
    return <Spinner />;
  }

  return authorizationStatus === authorizationStatuses.authorized ? children : <Navigate to={AppRoute.login} />;
}

export default PrivateRoute;
