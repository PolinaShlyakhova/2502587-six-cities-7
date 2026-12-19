import type { RootState } from './store';

export const selectUser = (state: RootState) => state.user.user;
export const selectAuthorizationStatus = (state: RootState) => state.user.authorizationStatus;
export const selectAuthorizationError = (state: RootState) => state.user.authorizationError;
