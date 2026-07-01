import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface WalletIdentity {
  directAddress: string;
  nametag?: string;
  chainPubkey?: string;
}

interface WalletContextType {
  identity: WalletIdentity | null;
  isConnected: boolean;
  isConnecting: boolean;
  balance: string;
  connect: (identity: WalletIdentity) => void;
  disconnect: () => void;
  setBalance: (amount: string) => void;
  // sphere instance stored externally to avoid React serialization issues
  sphereRef: React.MutableRefObject<unknown>;
}

const WalletContext = createContext<WalletContextType | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState<WalletIdentity | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [balance, setBalance] = useState('0');
  const sphereRef = React.useRef<unknown>(null);

  const connect = useCallback((id: WalletIdentity) => {
    setIdentity(id);
    setIsConnecting(false);
  }, []);

  const disconnect = useCallback(() => {
    setIdentity(null);
    setBalance('0');
    sphereRef.current = null;
  }, []);

  return (
    <WalletContext.Provider
      value={{
        identity,
        isConnected: !!identity,
        isConnecting,
        balance,
        connect,
        disconnect,
        setBalance,
        sphereRef,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletContextType {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used inside WalletProvider');
  return ctx;
}
