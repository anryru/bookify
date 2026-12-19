import { createContext, useContext, type ReactNode } from 'react';
import type { LoadingAnimation } from '../../shared/settings';

const LoadingAnimationContext = createContext<LoadingAnimation>('shuffle');

export function useLoadingAnimation(): LoadingAnimation {
  return useContext(LoadingAnimationContext);
}

export function LoadingAnimationProvider({
  value,
  children,
}: {
  value: LoadingAnimation;
  children: ReactNode;
}) {
  return (
    <LoadingAnimationContext.Provider value={value}>
      {children}
    </LoadingAnimationContext.Provider>
  );
}
