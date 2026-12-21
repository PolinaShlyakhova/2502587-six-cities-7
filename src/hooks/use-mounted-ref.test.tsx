import { StrictMode } from 'react';
import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useMountedRef } from './use-mounted-ref';

it('Отслеживает размонтирование компонента в StrictMode', () => {
  const { result, unmount } = renderHook(useMountedRef, { wrapper: StrictMode });
  const mountedRef = result.current;

  expect(mountedRef.current).toBe(true);

  unmount();

  expect(mountedRef.current).toBe(false);
});
