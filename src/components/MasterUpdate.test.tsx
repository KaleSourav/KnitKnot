// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { isFlowerFillerOrStick } from '../data/categories';
import { ProductCard } from './ProductCard';
import { TitleOverlay } from './knotty-dash/components/GameOverlays';
import { createInitialRecords } from './knotty-dash/game/storage';
import { AccountPage } from './AccountPage';
import { BouquetSummary } from './bouquet-bar/components/BouquetSummary';
import type { ShopProduct } from '../data/allProductsData';

vi.mock('./bouquet-bar/components/BouquetCanvas', () => ({
  BouquetCanvas: () => <div data-testid="mock-bouquet-canvas" />,
}));

vi.mock('../context/CustomerAuthContext', () => ({
  useCustomerAuth: () => ({
    isAuthenticated: false,
    isLoading: false,
    isExchangingCode: false,
    error: null,
    customer: null,
    orders: [],
    login: vi.fn(),
    logout: vi.fn(),
    refreshAccount: vi.fn(),
    clearError: vi.fn(),
  }),
  useOptionalCustomerAuth: () => null,
}));

beforeEach(() => {
  window.localStorage.clear();
});

describe('Flowers collection split helper', () => {
  it('places main crochet flowers in Section A', () => {
    const mainFlowers = [
      'Regular Rose',
      'XL Rose (Red)',
      'Shaded Rose',
      'XL Sunflower - Double Layered',
      'Regular Sunflower',
      'Regular Tulip',
      'Heart Tulip',
      'Rapunzel Lily',
      'Tiger Lily',
      'Shaded Lily',
      'Daisy',
    ];
    for (const name of mainFlowers) {
      expect(isFlowerFillerOrStick({ name })).toBe(false);
    }
  });

  it('places leaves, fillers, and sticks in Section B', () => {
    const sticksAndFillers = [
      'Regular Leaf',
      'Round Leaf',
      'Sage Leaf',
      'Baby Breath',
      'Heart Stick (Red)',
      'Lavender Heart Stick',
      'Dancing Lady',
      'Character - Hello Kitty',
      'Character - Honey Bee',
      'Birthday Hat Bear',
      'Rabbit Stick',
      'Graduation Chick Stick',
      'Duck Stick',
      'Penguin Stick',
      'Spidey Web Charm',
      'Crochet Batman Stick',
    ];
    for (const name of sticksAndFillers) {
      expect(isFlowerFillerOrStick({ name })).toBe(true);
    }
  });
});

describe('ProductCard colour variant swatches', () => {
  it('displays real Shopify colour swatches and sends the selected variant to Quick Add', async () => {
    const onAddToCart = vi.fn().mockResolvedValue(undefined);
    const product: ShopProduct = {
      id: 'prod-rose',
      variantId: 'var-pink',
      name: 'Regular Rose',
      subtitle: 'HANDMADE CROCHET FLOWERS',
      category: 'Flowers',
      price: 200,
      originalPrice: 250,
      image: 'https://cdn.shopify.com/rose-pink.jpg',
      color: 'Pink',
      colorSwatches: ['#F29AB3', '#C92A2A'],
      occasions: ['Birthdays'],
      inStock: true,
      variants: [
        {
          id: 'var-pink',
          title: 'Pink',
          price: 200,
          originalPrice: 250,
          image: 'https://cdn.shopify.com/rose-pink.jpg',
          availableForSale: true,
          selectedOptions: [{ name: 'Color', value: 'Pink' }],
        },
        {
          id: 'var-red',
          title: 'Red',
          price: 230,
          originalPrice: 280,
          image: 'https://cdn.shopify.com/rose-red.jpg',
          availableForSale: true,
          selectedOptions: [{ name: 'Color', value: 'Red' }],
        },
      ],
    };

    render(<ProductCard product={product} onAddToCart={onAddToCart} />);

    // Swatch buttons rendered directly on the card
    const redSwatch = screen.getByRole('radio', { name: 'Red' });
    fireEvent.click(redSwatch);

    expect(redSwatch).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('₹230')).toBeInTheDocument();

    const addButtons = screen.getAllByRole('button', { name: /Quick add Regular Rose/i });
    expect(addButtons.length).toBeGreaterThan(0);
    // Use the visible mobile/desktop quick-add button
    fireEvent.click(addButtons[addButtons.length - 1]);

    await waitFor(() =>
      expect(onAddToCart).toHaveBeenCalledWith(
        expect.objectContaining({
          variantId: 'var-red',
          price: 230,
          image: 'https://cdn.shopify.com/rose-red.jpg',
          color: 'Red',
        })
      )
    );
  });
});

describe('Knotty Dash pre-game player name flow', () => {
  it('progresses Intro -> Name Entry -> Game Menu and blocks invalid names', () => {
    const records = createInitialRecords();
    const onSavePlayerName = vi.fn();
    const onStart = vi.fn();

    render(
      <TitleOverlay
        records={records}
        isMuted={false}
        onStart={onStart}
        onSavePlayerName={onSavePlayerName}
        onOpenMissions={vi.fn()}
        onOpenLeaderboard={vi.fn()}
        onOpenCustomize={vi.fn()}
        onOpenHowToPlay={vi.fn()}
        onToggleMute={vi.fn()}
        onBackToKnotsnco={vi.fn()}
      />
    );

    // Screen 1: Intro
    expect(screen.getByTestId('knotty-dash-intro-screen')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('knotty-dash-intro-continue'));

    // Screen 2: Name Entry
    expect(screen.getByText(/Who's running today\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('knotty-dash-name-continue'));
    expect(screen.getByText(/at least 2 characters/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Your name...'), {
      target: { value: 'Aarav' },
    });
    fireEvent.click(screen.getByTestId('knotty-dash-name-continue'));

    expect(onSavePlayerName).toHaveBeenCalledWith('Aarav');
    // Screen 3: Menu
    expect(screen.getByTestId('knotty-dash-menu-screen')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Play Now/i })).toBeInTheDocument();
  });
});

describe('AccountPage Knotsnco branding', () => {
  it('displays Knotsnco wording and hides visible Shopify branding', () => {
    render(
      <AccountPage
        onNavigateHome={vi.fn()}
        onNavigateShop={vi.fn()}
        onNavigateOrder={vi.fn()}
      />
    );

    expect(screen.getByText('KNOTSNCO ACCOUNT')).toBeInTheDocument();
    expect(screen.getByText(/My Account & Orders/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue with Email/i })).toBeInTheDocument();
    expect(screen.getByText(/We'll send you a secure verification code/i)).toBeInTheDocument();
    expect(screen.queryByText(/shopify/i)).not.toBeInTheDocument();
  });
});

describe('BouquetSummary official logo', () => {
  it('renders the official Knotsnco logo image in the checkout summary header', () => {
    render(
      <BouquetSummary
        stems={[]}
        wrapping={{ id: 'butter_yellow', name: 'Butter Yellow Wrap' } as any}
        ribbon={{ id: 'burgundy_ribbon', name: 'Burgundy Ribbon' } as any}
        note={{ message: '', from: '' } as any}
        receipt={{
          totalStems: 1,
          uniqueFlowers: 1,
          flowerLines: [],
          stemSubtotal: 350,
          wrappingPrice: 0,
          ribbonPrice: 0,
          grandTotal: 350,
          wrappingLabel: 'Butter Yellow Wrap',
          ribbonLabel: 'Burgundy Ribbon',
        } as any}
        isAdding={false}
        addedEntry={null}
        priceMismatches={[]}
        errorMessage={null}
        onAddToCart={vi.fn()}
        onEditBouquet={vi.fn()}
        onStartAgain={vi.fn()}
        onOpenCart={vi.fn()}
        onContinueShopping={vi.fn()}
      />
    );

    const logo = screen.getByRole('img', { name: 'Knotsnco' });
    expect(logo).toHaveAttribute('src', '/logo-knotsnco.png');
  });
});
