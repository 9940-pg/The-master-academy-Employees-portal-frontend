import { createContext, useContext } from 'react';

interface OverlayContextValue {
  popoverZIndex: number;
}

const OverlayContext = createContext<OverlayContextValue>({ popoverZIndex: 50 });

export function OverlayProvider({
  popoverZIndex,
  children,
}: {
  popoverZIndex: number;
  children: React.ReactNode;
}) {
  return (
    <OverlayContext.Provider value={{ popoverZIndex }}>
      {children}
    </OverlayContext.Provider>
  );
}

export function useOverlayZIndex(): number {
  return useContext(OverlayContext).popoverZIndex;
}
