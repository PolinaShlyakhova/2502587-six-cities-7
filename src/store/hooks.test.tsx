import type { PropsWithChildren } from 'react';
import { act, renderHook } from '@testing-library/react-hooks/native';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import { CITIES } from '../const';
import { makeTestStore } from '../test-utils/test-store';
import { useAppDispatch, useAppSelector } from './hooks';
import { changeCity, changeSortType } from './slices/offers-slice';

function createHookContext() {
  const store = makeTestStore();

  function Wrapper({ children }: PropsWithChildren) {
    return <Provider store={store}>{children}</Provider>;
  }

  return { store, wrapper: Wrapper };
}

describe('Redux hooks', () => {
  it('useAppDispatch отправляет действие в хранилище из Provider', () => {
    const { store, wrapper } = createHookContext();
    const { result } = renderHook(useAppDispatch, { wrapper });

    act(() => {
      result.current(changeCity(CITIES[1]));
    });

    expect(store.getState().offers.city).toEqual(CITIES[1]);
  });

  it('useAppSelector возвращает новое значение после обновления хранилища', () => {
    const { store, wrapper } = createHookContext();
    const { result } = renderHook(() => useAppSelector((state) => state.offers.sortType), { wrapper });

    expect(result.current).toBe('popular');

    act(() => {
      store.dispatch(changeSortType('rating'));
    });

    expect(result.current).toBe('rating');
  });
});
