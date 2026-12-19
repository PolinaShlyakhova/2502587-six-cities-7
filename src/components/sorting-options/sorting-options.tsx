import { useReducer, memo } from 'react';
import classNames from 'classnames';
import { useAppSelector, useAppDispatch } from '../../store/hooks';
import { changeSortType } from '../../store/slices/offers-slice';
import { SORT_TYPES } from '../../const';
import type { SortType } from '../../types';

function sortMenuReducer(isOpen: boolean, action: 'toggle' | 'close'): boolean {
  return action === 'toggle' && !isOpen;
}

function SortingOptions(): JSX.Element {
  const [isOpen, dispatchMenu] = useReducer(sortMenuReducer, false);
  const dispatch = useAppDispatch();
  const currentSort = useAppSelector((state) => state.offers.sortType) ;

  const handleSortMenuClick = () => {
    dispatchMenu('toggle');
  };

  return (
    <div className="places__sorting">
      <span className="places__sorting-caption">Sort by</span>
      <span
        className="places__sorting-type"
        tabIndex={0}
        onClick={handleSortMenuClick}
      >
        {SORT_TYPES[currentSort]}
        <svg className="places__sorting-arrow" width="7" height="4">
          <use href="#icon-arrow-select"></use>
        </svg>
      </span>

      <ul
        className={classNames('places__options places__options--custom', {
          'places__options--opened': isOpen,
        })}
      >
        {(Object.keys(SORT_TYPES) as SortType[]).map((type) => (
          <li
            key={type}
            className={classNames('places__option', {
              'places__option--active': type === currentSort,
            })}
            tabIndex={0}
            onClick={function handleSortOptionClick() {
              dispatch(changeSortType(type));
              dispatchMenu('close');
            }}
          >
            {SORT_TYPES[type]}
          </li>
        ))}
      </ul>
    </div>
  );
}

const MemoizedSortingOptions = memo(SortingOptions);
export default MemoizedSortingOptions;
