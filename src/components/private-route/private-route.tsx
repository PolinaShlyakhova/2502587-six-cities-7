import { Navigate } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks';
import Spinner from '../spinner/spinner';
import { AppRoute, authStatuses } from '../../const';

type PrivateRouteProps = {
  children: JSX.Element;
};

function PrivateRoute({ children }: PrivateRouteProps): JSX.Element {
  const { authorizationStatus } = useAppSelector((state) => state.user);

  if (authorizationStatus === authStatuses.unknown) {
    return <Spinner />;
  }

  return authorizationStatus === authStatuses.auth ? children : <Navigate to={AppRoute.login} />;
}

export default PrivateRoute;
