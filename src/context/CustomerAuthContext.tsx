import React, { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  buildCustomerLoginUrl,
  buildCustomerLogoutUrl,
  clearStoredPkceState,
  exchangeAuthorizationCode,
  fetchCustomerAccountOverview,
  getValidCustomerAccessToken,
  readStoredSession,
  writeStoredSession,
  type ShopifyCustomerOrder,
  type ShopifyCustomerProfile,
} from '../services/customerAccount';

interface CustomerAuthContextValue {
  isAuthenticated: boolean;
  isLoading: boolean;
  isExchangingCode: boolean;
  error: string | null;
  customer: ShopifyCustomerProfile | null;
  orders: ShopifyCustomerOrder[];
  login: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  clearError: () => void;
}

const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(null);

export const CustomerAuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [customer, setCustomer] = useState<ShopifyCustomerProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isExchangingCode, setIsExchangingCode] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadAccountFromToken = useCallback(async (token: string) => {
    const profile = await fetchCustomerAccountOverview(token);
    setCustomer(profile);
    setError(null);
  }, []);

  useEffect(() => {
    let active = true;

    const initAuth = async () => {
      try {
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const oauthError = params.get('error');
          const oauthErrorDesc = params.get('error_description');
          const code = params.get('code');
          const state = params.get('state');

          if (oauthError && window.location.pathname.startsWith('/account')) {
            clearStoredPkceState();
            window.history.replaceState(window.history.state, '', '/account');
            if (active) {
              setError(oauthErrorDesc || `Shopify sign-in was cancelled or denied (${oauthError}).`);
              setIsLoading(false);
            }
            return;
          }

          if (code && window.location.pathname.startsWith('/account')) {
            if (active) setIsExchangingCode(true);
            try {
              const session = await exchangeAuthorizationCode(code, state);
              window.history.replaceState(window.history.state, '', '/account');
              const profile = await fetchCustomerAccountOverview(session.accessToken);
              if (active) {
                setCustomer(profile);
                setError(null);
              }
            } catch (err: any) {
              window.history.replaceState(window.history.state, '', '/account');
              if (active) {
                setError(err?.message || 'Unable to sign in with Shopify right now.');
              }
            } finally {
              if (active) {
                setIsExchangingCode(false);
                setIsLoading(false);
              }
            }
            return;
          }
        }

        const token = await getValidCustomerAccessToken();
        if (token) {
          await loadAccountFromToken(token);
        }
      } catch (err: any) {
        if (err?.message === 'SESSION_EXPIRED') {
          writeStoredSession(null);
          if (active) setCustomer(null);
        } else if (active) {
          setError(err?.message || 'Unable to refresh your Shopify orders.');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void initAuth();
    return () => {
      active = false;
    };
  }, [loadAccountFromToken]);

  const login = useCallback(async () => {
    setError(null);
    const url = await buildCustomerLoginUrl();
    window.location.assign(url);
  }, []);

  const logout = useCallback(async () => {
    const existing = readStoredSession();
    writeStoredSession(null);
    clearStoredPkceState();
    setCustomer(null);
    setError(null);

    try {
      const logoutUrl = await buildCustomerLogoutUrl(existing);
      if (logoutUrl) {
        window.location.assign(logoutUrl);
      }
    } catch {
      // Local session is already cleared cleanly
    }
  }, []);

  const refreshAccount = useCallback(async () => {
    setIsLoading(true);
    try {
      const token = await getValidCustomerAccessToken();
      if (!token) {
        setCustomer(null);
        return;
      }
      await loadAccountFromToken(token);
    } catch (err: any) {
      if (err?.message === 'SESSION_EXPIRED') {
        writeStoredSession(null);
        setCustomer(null);
        setError('Your Shopify session expired. Please sign in again.');
      } else {
        setError(err?.message || 'Could not refresh your order list.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [loadAccountFromToken]);

  const orders = customer?.orders?.nodes || [];

  return (
    <CustomerAuthContext.Provider
      value={{
        isAuthenticated: Boolean(customer),
        isLoading,
        isExchangingCode,
        error,
        customer,
        orders,
        login,
        logout,
        refreshAccount,
        clearError: () => setError(null),
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
};

export function useCustomerAuth(): CustomerAuthContextValue {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) {
    throw new Error('useCustomerAuth must be used inside <CustomerAuthProvider>');
  }
  return ctx;
}

export function useOptionalCustomerAuth(): CustomerAuthContextValue | null {
  return useContext(CustomerAuthContext);
}
