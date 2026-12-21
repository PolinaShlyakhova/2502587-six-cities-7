import { memo, useCallback } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAppSelector, useAppDispatch } from '../../store/hooks';
import { endSession } from '../../store/slices/user-slice';
import { selectAuthorizationStatus, selectLogoutError, selectUser } from '../../store/user-selectors';
import { selectFavoriteCount } from '../../store/slices/offers-slice';
import { AppRoute, AuthorizationStatus } from '../../const';

function Header(): JSX.Element {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const authorizationStatus = useAppSelector(selectAuthorizationStatus);
  const user = useAppSelector(selectUser);
  const favoriteCount = useAppSelector(selectFavoriteCount);
  const logoutError = useAppSelector(selectLogoutError);

  const handleLogoutClick = useCallback(() => {
    dispatch(endSession());
    navigate(AppRoute.Main, { replace: true });
  }, [dispatch, navigate]);

  return (
    <header className="header">
      <div className="container">
        <div className="header__wrapper">
          <div className="header__left">
            <NavLink
              className={({ isActive }) => isActive ? 'header__logo-link header__logo-link--active' : 'header__logo-link'}
              to={AppRoute.Main}
              end
            >
              <img className="header__logo" src="/img/logo.svg" alt="6 cities logo" width="81" height="41"/>
            </NavLink>
          </div>
          <nav className="header__nav">
            <ul className="header__nav-list">
              {authorizationStatus === AuthorizationStatus.Authorized ? (
                <>
                  <li className="header__nav-item user">
                    <Link className="header__nav-link header__nav-link--profile" to={AppRoute.Favorites}>
                      <div className="header__avatar-wrapper user__avatar-wrapper">
                        {user?.avatarUrl && (
                          <img className="user__avatar" src={user.avatarUrl} alt="User avatar" width="20" height="20" />
                        )}
                      </div>
                      <span className="header__user-name user__name">{user?.email}</span>
                      <span className="header__favorite-count">{favoriteCount}</span>
                    </Link>
                  </li>
                  <li className="header__nav-item">
                    <button className="button header__nav-link" type="button" onClick={handleLogoutClick}>
                      <span className="header__signout">Log Out</span>
                    </button>
                  </li>
                </>
              ) : (
                <li className="header__nav-item user">
                  <Link className="header__nav-link header__nav-link--profile" to={AppRoute.Login}>
                    <div className="header__avatar-wrapper user__avatar-wrapper"></div>
                    <span className="header__login">Sign in</span>
                  </Link>
                </li>
              )}
            </ul>
          </nav>
        </div>
        {logoutError && <p role="alert">{logoutError}</p>}
      </div>
    </header>
  );
}

const MemoizedHeader = memo(Header);
export default MemoizedHeader;
