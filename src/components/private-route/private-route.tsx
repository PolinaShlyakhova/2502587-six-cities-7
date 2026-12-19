import { Navigate } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks';
import { selectAuthorizationStatus } from '../../store/user-selectors';
import Spinner from '../spinner/spinner';
import { AppRoute, AuthorizationStatus } from '../../const';

type PrivateRouteProps = {
  children: JSX.Element;
};

function PrivateRoute({ children }: PrivateRouteProps): JSX.Element {
  const authorizationStatus = useAppSelector(selectAuthorizationStatus);

  if (authorizationStatus === AuthorizationStatus.Unknown) {
    return <Spinner />;
  }

  return authorizationStatus === AuthorizationStatus.Authorized ? children : <Navigate to={AppRoute.Login} />;
}

export default PrivateRoute;
