import { AuthorizationStatus } from '../const';
import type { RootState } from './store';

export const selectUser = ({ user }: RootState) =>
  user.user === AuthorizationStatus.Unknown ? null : user.user;

export const selectAuthorizationStatus = ({ user }: RootState): AuthorizationStatus => {
  if (user.user === AuthorizationStatus.Unknown) {
    return AuthorizationStatus.Unknown;
  }

  return user.user === null ? AuthorizationStatus.Unauthorized : AuthorizationStatus.Authorized;
};

export const selectAuthorizationError = (state: RootState) => state.user.authorizationError;
export const selectLogoutError = (state: RootState) => state.user.logoutError;
