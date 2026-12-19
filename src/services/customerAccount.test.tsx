// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import {
  SHOPIFY_CUSTOMER_CLIENT_ID,
  buildCustomerLoginUrl,
  exchangeAuthorizationCode,
  fetchCustomerAccountOverview,
  clearStoredPkceState,
  writeStoredSession,
  type ShopifyCustomerProfile,
} from './customerAccount';
import { CustomerAuthProvider } from '../context/CustomerAuthContext';
import { AccountPage } from '../components/AccountPage';

const originalFetch = globalThis.fetch;

beforeEach(() => {
  clearStoredPkceState();
  writeStoredSession(null);
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('Shopify Customer Account PKCE OAuth client', () => {
  it('builds a PKCE authorize URL with S256 challenge and configured client ID', async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/.well-known/openid-configuration')) {
        return new Response(
          JSON.stringify({
            authorization_endpoint: 'https://shopify.com/authentication/68898291775/oauth/authorize',
            token_endpoint: 'https://shopify.com/authentication/68898291775/oauth/token',
            end_session_endpoint: 'https://shopify.com/authentication/68898291775/logout',
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/.well-known/customer-account-api')) {
        return new Response(
          JSON.stringify({
            graphql_api: 'https://shopify.com/68898291775/account/customer/api/2026-10/graphql',
          }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected fetch ${url}`);
    }) as typeof fetch;

    const urlStr = await buildCustomerLoginUrl('https://www.knotsnco.com/account');
    const url = new URL(urlStr);
    expect(url.origin + url.pathname).toBe('https://shopify.com/authentication/68898291775/oauth/authorize');
    expect(url.searchParams.get('client_id')).toBe(SHOPIFY_CUSTOMER_CLIENT_ID);
    expect(url.searchParams.get('redirect_uri')).toBe('https://www.knotsnco.com/account');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('code_challenge')).toBeTruthy();
    expect(url.searchParams.get('scope')).toContain('customer-account-api:full');
  });

  it('rejects OAuth callback when state does not match stored PKCE state', async () => {
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({}), { status: 200 })) as typeof fetch;
    await buildCustomerLoginUrl('https://www.knotsnco.com/account');
    await expect(exchangeAuthorizationCode('auth_code_123', 'tampered_state')).rejects.toThrow(/state mismatch/i);
  });

  it('sends raw shcat_ token without Bearer prefix when querying orders', async () => {
    let capturedAuthHeader = '';
    const sampleProfile: ShopifyCustomerProfile = {
      id: 'gid://shopify/Customer/1',
      firstName: 'Ananya',
      lastName: 'Sharma',
      displayName: 'Ananya Sharma',
      emailAddress: { emailAddress: 'ananya@example.com' },
      orders: {
        nodes: [
          {
            id: 'gid://shopify/Order/101',
            number: 1001,
            name: '#1001',
            processedAt: '2026-12-10T10:00:00Z',
            financialStatus: 'PAID',
            fulfillmentStatus: 'FULFILLED',
            statusPageUrl: 'https://shopify.com/orders/1001',
            totalPrice: { amount: '1299.00', currencyCode: 'INR' },
            lineItems: {
              nodes: [
                {
                  id: 'gid://shopify/LineItem/1',
                  title: 'Sunflower Bouquet',
                  variantTitle: '5 Stems',
                  quantity: 1,
                  totalPrice: { amount: '1299.00', currencyCode: 'INR' },
                },
              ],
            },
            fulfillments: {
              nodes: [
                {
                  id: 'gid://shopify/Fulfillment/1',
                  status: 'SUCCESS',
                  trackingInformation: [
                    {
                      company: 'Delhivery',
                      number: 'DLV123456',
                      url: 'https://track.example.com/DLV123456',
                    },
                  ],
                },
              ],
            },
          },
        ],
      },
    };

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/account/customer/api/')) {
        capturedAuthHeader = String((init?.headers as Record<string, string>)?.Authorization || '');
        return new Response(JSON.stringify({ data: { customer: sampleProfile } }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    }) as typeof fetch;

    const result = await fetchCustomerAccountOverview('shcat_raw_token_abc');
    expect(capturedAuthHeader).toBe('shcat_raw_token_abc');
    expect(result.orders.nodes).toHaveLength(1);
    expect(result.orders.nodes[0].name).toBe('#1001');
  });
});

describe('AccountPage — Shopify Sign In & My Orders view', () => {
  it('renders Knotsnco-branded Continue with Email button when unauthenticated', async () => {
    render(
      <CustomerAuthProvider>
        <AccountPage
          onNavigateHome={vi.fn()}
          onNavigateShop={vi.fn()}
          onNavigateOrder={vi.fn()}
        />
      </CustomerAuthProvider>
    );

    expect(
      await screen.findByRole('button', { name: /Continue with Email/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/shopify/i)).not.toBeInTheDocument();
  });

  it('renders customer My Orders, items, total paid, and tracking link when signed in', async () => {
    writeStoredSession({
      accessToken: 'shcat_active_session',
      expiresAt: Date.now() + 3600_000,
    });

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/account/customer/api/')) {
        return new Response(
          JSON.stringify({
            data: {
              customer: {
                id: 'gid://shopify/Customer/9',
                firstName: 'Meera',
                lastName: 'Patel',
                displayName: 'Meera Patel',
                emailAddress: { emailAddress: 'meera@example.com' },
                orders: {
                  nodes: [
                    {
                      id: 'gid://shopify/Order/500',
                      number: 1042,
                      name: '#1042',
                      processedAt: '2026-12-15T12:00:00Z',
                      financialStatus: 'PAID',
                      fulfillmentStatus: 'FULFILLED',
                      totalPrice: { amount: '899.00', currencyCode: 'INR' },
                      lineItems: {
                        nodes: [
                          {
                            id: 'li-1',
                            title: 'Snoopy Plushie Bouquet',
                            variantTitle: 'Gift Wrap',
                            quantity: 1,
                            totalPrice: { amount: '899.00', currencyCode: 'INR' },
                          },
                        ],
                      },
                      fulfillments: {
                        nodes: [
                          {
                            id: 'ful-1',
                            status: 'SUCCESS',
                            trackingInformation: [
                              {
                                company: 'BlueDart',
                                number: 'BD998877',
                                url: 'https://bluedart.example/BD998877',
                              },
                            ],
                          },
                        ],
                      },
                    },
                  ],
                },
              },
            },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    }) as typeof fetch;

    render(
      <CustomerAuthProvider>
        <AccountPage
          onNavigateHome={vi.fn()}
          onNavigateShop={vi.fn()}
          onNavigateOrder={vi.fn()}
        />
      </CustomerAuthProvider>
    );

    await waitFor(() => expect(screen.getByText(/Hi, Meera Patel!/i)).toBeInTheDocument());
    expect(screen.getByText(/My Orders \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Order #1042/i)).toBeInTheDocument();
    expect(screen.getByText('Snoopy Plushie Bouquet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Track \(BlueDart\) #BD998877/i })).toHaveAttribute(
      'href',
      'https://bluedart.example/BD998877'
    );
  });
});
