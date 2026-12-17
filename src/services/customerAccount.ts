/**
 * Shopify New Customer Account API client (OAuth 2.0 + PKCE for Public Web App).
 *
 * Uses dynamic discovery on the shop domain with verified fallback endpoints for
 * Knotsnco (04wv6h-ut.myshopify.com / Shop ID 68898291775).
 * Tokens are persisted in browser localStorage; Customer Account GraphQL calls
 * pass the raw `shcat_...` access token directly in `Authorization` (no Bearer).
 */

export const SHOPIFY_SHOP_ID = '68898291775';
export const SHOPIFY_STORE_DOMAIN =
  import.meta.env.VITE_SHOPIFY_STORE_DOMAIN || '04wv6h-ut.myshopify.com';
export const SHOPIFY_CUSTOMER_CLIENT_ID =
  import.meta.env.VITE_SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID ||
  'aa47bfa5-80a4-4ccd-aa30-0f85dc231835';
export const SHOPIFY_CUSTOMER_API_VERSION =
  import.meta.env.VITE_SHOPIFY_API_VERSION || '2026-10';

const DEFAULT_ENDPOINTS = {
  authorizationEndpoint: `https://shopify.com/authentication/${SHOPIFY_SHOP_ID}/oauth/authorize`,
  tokenEndpoint: `https://shopify.com/authentication/${SHOPIFY_SHOP_ID}/oauth/token`,
  endSessionEndpoint: `https://shopify.com/authentication/${SHOPIFY_SHOP_ID}/logout`,
  graphqlEndpoint: `https://shopify.com/${SHOPIFY_SHOP_ID}/account/customer/api/${SHOPIFY_CUSTOMER_API_VERSION}/graphql`,
};

const PKCE_STORAGE_KEY = 'knotsnco_customer_pkce_v1';
const SESSION_STORAGE_KEY = 'knotsnco_customer_session_v1';

export interface CustomerAccountEndpoints {
  authorizationEndpoint: string;
  tokenEndpoint: string;
  endSessionEndpoint: string;
  graphqlEndpoint: string;
}

export interface StoredPkceState {
  codeVerifier: string;
  state: string;
  nonce: string;
  redirectUri: string;
  createdAt: number;
}

export interface ShopifyCustomerSession {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresAt: number;
}

export interface ShopifyCustomerAddress {
  id?: string;
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
  zoneCode?: string | null;
  zip?: string | null;
  country?: string | null;
  territoryCode?: string | null;
  phoneNumber?: string | null;
}

export interface ShopifyMoney {
  amount: string;
  currencyCode: string;
}

export interface ShopifyOrderLineItem {
  id: string;
  title: string;
  variantTitle?: string | null;
  quantity: number;
  image?: {
    url: string;
    altText?: string | null;
  } | null;
  price?: ShopifyMoney | null;
  totalPrice?: ShopifyMoney | null;
}

export interface ShopifyFulfillmentTracking {
  company?: string | null;
  number?: string | null;
  url?: string | null;
}

export interface ShopifyOrderFulfillment {
  id: string;
  status?: string | null;
  latestShipmentStatus?: string | null;
  estimatedDeliveryAt?: string | null;
  trackingInformation?: ShopifyFulfillmentTracking[];
}

export interface ShopifyCustomerOrder {
  id: string;
  number?: number | null;
  name: string;
  processedAt: string;
  financialStatus?: string | null;
  fulfillmentStatus?: string | null;
  statusPageUrl?: string | null;
  totalPrice?: ShopifyMoney | null;
  subtotal?: ShopifyMoney | null;
  totalShipping?: ShopifyMoney | null;
  lineItems: {
    nodes: ShopifyOrderLineItem[];
  };
  fulfillments?: {
    nodes: ShopifyOrderFulfillment[];
  };
  shippingAddress?: ShopifyCustomerAddress | null;
}

export interface ShopifyCustomerProfile {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
  emailAddress?: {
    emailAddress?: string | null;
  } | null;
  phoneNumber?: {
    phoneNumber?: string | null;
  } | null;
  defaultAddress?: ShopifyCustomerAddress | null;
  orders: {
    nodes: ShopifyCustomerOrder[];
  };
}

let cachedEndpoints: CustomerAccountEndpoints | null = null;

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function generateRandomString(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

export async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return base64UrlEncode(new Uint8Array(digest));
}

export async function discoverCustomerAccountEndpoints(): Promise<CustomerAccountEndpoints> {
  if (cachedEndpoints) return cachedEndpoints;
  try {
    const [oidcRes, apiRes] = await Promise.all([
      fetch(`https://${SHOPIFY_STORE_DOMAIN}/.well-known/openid-configuration`),
      fetch(`https://${SHOPIFY_STORE_DOMAIN}/.well-known/customer-account-api`),
    ]);
    const oidc = oidcRes.ok ? await oidcRes.json() : {};
    const api = apiRes.ok ? await apiRes.json() : {};

    cachedEndpoints = {
      authorizationEndpoint: oidc.authorization_endpoint || DEFAULT_ENDPOINTS.authorizationEndpoint,
      tokenEndpoint: oidc.token_endpoint || DEFAULT_ENDPOINTS.tokenEndpoint,
      endSessionEndpoint: oidc.end_session_endpoint || DEFAULT_ENDPOINTS.endSessionEndpoint,
      graphqlEndpoint: api.graphql_api || DEFAULT_ENDPOINTS.graphqlEndpoint,
    };
    return cachedEndpoints;
  } catch {
    return DEFAULT_ENDPOINTS;
  }
}

export function getAccountRedirectUri(): string {
  if (typeof window === 'undefined') return 'https://www.knotsnco.com/account';
  return `${window.location.origin}/account`;
}

export function readStoredSession(): ShopifyCustomerSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ShopifyCustomerSession;
    if (!parsed?.accessToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: ShopifyCustomerSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage failures in private browsing
  }
}

export function readStoredPkceState(): StoredPkceState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PKCE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredPkceState) : null;
  } catch {
    return null;
  }
}

export function clearStoredPkceState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PKCE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function buildCustomerLoginUrl(
  redirectUri = getAccountRedirectUri()
): Promise<string> {
  const endpoints = await discoverCustomerAccountEndpoints();
  const codeVerifier = generateRandomString(48);
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  const state = generateRandomString(24);
  const nonce = generateRandomString(24);

  const pkce: StoredPkceState = {
    codeVerifier,
    state,
    nonce,
    redirectUri,
    createdAt: Date.now(),
  };

  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(PKCE_STORAGE_KEY, JSON.stringify(pkce));
  }

  const authUrl = new URL(endpoints.authorizationEndpoint);
  authUrl.searchParams.set('scope', 'openid email customer-account-api:full');
  authUrl.searchParams.set('client_id', SHOPIFY_CUSTOMER_CLIENT_ID);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('nonce', nonce);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  return authUrl.toString();
}

export async function exchangeAuthorizationCode(
  code: string,
  returnedState: string | null
): Promise<ShopifyCustomerSession> {
  const pkce = readStoredPkceState();
  if (!pkce) {
    throw new Error('Your login session timed out before completing verification. Please try signing in again.');
  }
  if (!returnedState || returnedState !== pkce.state) {
    clearStoredPkceState();
    throw new Error('Security check failed (state mismatch). Please try signing in again.');
  }

  const endpoints = await discoverCustomerAccountEndpoints();
  const res = await fetch(endpoints.tokenEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: SHOPIFY_CUSTOMER_CLIENT_ID,
      redirect_uri: pkce.redirectUri,
      code,
      code_verifier: pkce.codeVerifier,
    }),
  });

  clearStoredPkceState();

  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    id_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description ||
        data.error ||
        'Could not complete Shopify sign-in. Make sure Callback URI & JavaScript origin match in Shopify Admin.'
    );
  }

  const expiresInSec = typeof data.expires_in === 'number' ? data.expires_in : 3600;
  const session: ShopifyCustomerSession = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    idToken: data.id_token,
    expiresAt: Date.now() + expiresInSec * 1000,
  };
  writeStoredSession(session);
  return session;
}

export async function refreshCustomerSession(
  current: ShopifyCustomerSession
): Promise<ShopifyCustomerSession | null> {
  if (!current.refreshToken) return null;
  const endpoints = await discoverCustomerAccountEndpoints();
  const res = await fetch(endpoints.tokenEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: SHOPIFY_CUSTOMER_CLIENT_ID,
      refresh_token: current.refreshToken,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    id_token?: string;
    expires_in?: number;
  };

  if (!res.ok || !data.access_token) {
    return null;
  }

  const expiresInSec = typeof data.expires_in === 'number' ? data.expires_in : 3600;
  const next: ShopifyCustomerSession = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || current.refreshToken,
    idToken: data.id_token || current.idToken,
    expiresAt: Date.now() + expiresInSec * 1000,
  };
  writeStoredSession(next);
  return next;
}

export async function getValidCustomerAccessToken(): Promise<string | null> {
  const session = readStoredSession();
  if (!session) return null;
  if (session.expiresAt - 60_000 > Date.now()) {
    return session.accessToken;
  }
  const refreshed = await refreshCustomerSession(session);
  if (refreshed) return refreshed.accessToken;
  writeStoredSession(null);
  return null;
}

export async function buildCustomerLogoutUrl(
  session: ShopifyCustomerSession | null,
  postLogoutUri?: string
): Promise<string | null> {
  if (!session?.idToken) return null;
  const endpoints = await discoverCustomerAccountEndpoints();
  const origin =
    postLogoutUri || (typeof window !== 'undefined' ? window.location.origin : 'https://www.knotsnco.com');
  const url = new URL(endpoints.endSessionEndpoint);
  url.searchParams.set('id_token_hint', session.idToken);
  url.searchParams.set('post_logout_redirect_uri', origin);
  return url.toString();
}

const CUSTOMER_ORDERS_QUERY = `
  query KnotsncoCustomerOrders {
    customer {
      id
      firstName
      lastName
      displayName
      emailAddress {
        emailAddress
      }
      phoneNumber {
        phoneNumber
      }
      defaultAddress {
        id
        firstName
        lastName
        address1
        address2
        city
        zoneCode
        zip
        country
        territoryCode
        phoneNumber
      }
      orders(first: 25, sortKey: PROCESSED_AT, reverse: true) {
        nodes {
          id
          number
          name
          processedAt
          financialStatus
          fulfillmentStatus
          statusPageUrl
          totalPrice {
            amount
            currencyCode
          }
          subtotal {
            amount
            currencyCode
          }
          totalShipping {
            amount
            currencyCode
          }
          lineItems(first: 30) {
            nodes {
              id
              title
              variantTitle
              quantity
              image {
                url
                altText
              }
              price {
                amount
                currencyCode
              }
              totalPrice {
                amount
                currencyCode
              }
            }
          }
          fulfillments(first: 10) {
            nodes {
              id
              status
              latestShipmentStatus
              estimatedDeliveryAt
              trackingInformation {
                company
                number
                url
              }
            }
          }
          shippingAddress {
            name
            address1
            address2
            city
            zoneCode
            zip
            country
            phoneNumber
          }
        }
      }
    }
  }
`;

export async function fetchCustomerAccountOverview(
  accessToken: string
): Promise<ShopifyCustomerProfile> {
  const endpoints = await discoverCustomerAccountEndpoints();
  const res = await fetch(endpoints.graphqlEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // Shopify Customer Account API strictly expects the raw shcat_ token without "Bearer "
      Authorization: accessToken,
    },
    body: JSON.stringify({
      query: CUSTOMER_ORDERS_QUERY,
    }),
  });

  if (res.status === 401) {
    writeStoredSession(null);
    throw new Error('SESSION_EXPIRED');
  }

  const json = (await res.json().catch(() => ({}))) as {
    data?: { customer?: ShopifyCustomerProfile | null };
    errors?: Array<{ message: string }>;
  };

  if (!res.ok || json.errors?.length || !json.data?.customer) {
    const firstMsg = json.errors?.[0]?.message || 'Could not load your Shopify account orders.';
    throw new Error(firstMsg);
  }

  return json.data.customer;
}
