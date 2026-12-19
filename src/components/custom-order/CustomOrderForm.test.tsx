// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CustomOrderForm } from './CustomOrderForm';
import type { SubmitResult } from '../../lib/customOrdersApi';

const submitCustomOrder = vi.fn();

vi.mock('../../lib/customOrdersApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/customOrdersApi')>();
  return {
    ...actual,
    submitCustomOrder: (...args: unknown[]) => submitCustomOrder(...args),
    uploadReferenceImage: vi.fn(),
  };
});

vi.mock('motion/react', () => ({
  motion: {
    div: ({ initial, animate, exit, transition, children, ...rest }: any) => <div {...rest}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

const RESULT: SubmitResult = {
  success: true,
  referenceNumber: 'KCO-20260304-ABCDE',
  customRequestId: 'req-1',
  createdAt: '2026-03-04T10:00:00.000Z',
  summary: {
    referenceNumber: 'KCO-20260304-ABCDE',
    status: 'PENDING_REVIEW',
    createdAt: '2026-03-04T10:00:00.000Z',
    productCategory: '',
    quantity: 2,
    budgetRange: '₹500–₹1,000',
    requiredBy: '',
  },
  emailSent: true,
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  submitCustomOrder.mockReset();
  window.sessionStorage.clear();
});

const continueBtn = () => screen.getByRole('button', { name: 'Continue' });
const backBtn = () => screen.getByRole('button', { name: 'Back' });

async function fillSimplifiedIdeaStep() {
  fireEvent.change(screen.getByLabelText(/Preferred Colour/i), {
    target: { value: 'Pastel pink and lavender' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Medium' }));
  fireEvent.change(screen.getByLabelText(/Tell Us More About Your Idea/i), {
    target: { value: 'A soft crochet bouquet for my mom.' },
  });
  fireEvent.click(screen.getByRole('button', { name: '₹500–₹1,000' }));
  fireEvent.change(screen.getByLabelText(/Preferred Material/i), {
    target: { value: 'Cotton yarn' },
  });
  fireEvent.click(screen.getByRole('button', { name: /Increase quantity/i }));
  fireEvent.change(screen.getByLabelText(/Any Personal Touch/i), {
    target: { value: 'Add initial M on ribbon' },
  });
}

async function fillContactStep() {
  fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Aarav Sharma' } });
  fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'aarav@example.com' } });
  fireEvent.change(screen.getByLabelText(/Mobile Number/i), { target: { value: '9876543210' } });
  fireEvent.change(screen.getByLabelText(/City/i), { target: { value: 'Pune' } });
  fireEvent.change(screen.getByLabelText(/State/i), { target: { value: 'Maharashtra' } });
  fireEvent.change(screen.getByLabelText(/PIN Code/i), { target: { value: '411001' } });
  fireEvent.click(screen.getByRole('checkbox'));
}

describe('CustomOrderForm — simplified 9-field flow', () => {
  it('renders only the 9 requested fields with exact sizes and budget ranges', () => {
    render(<CustomOrderForm onSubmitted={vi.fn()} />);

    expect(screen.getByText('Share Your Inspiration')).toBeInTheDocument();
    expect(screen.getByLabelText(/Preferred Colour/i)).toBeInTheDocument();
    expect(screen.getByText(/What Size Would You Like\?/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Small' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Medium' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Big' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Tell Us More About Your Idea/i)).toBeInTheDocument();

    for (const range of ['₹0–₹500', '₹500–₹1,000', '₹1,000–₹1,500', '₹1,500–₹2,000', '₹2,000+']) {
      expect(screen.getByRole('button', { name: range })).toBeInTheDocument();
    }

    expect(screen.getByLabelText(/When Do You Need It\?/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Preferred Material/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/How Many Would You Like\?/i)).toHaveValue(1);
    expect(screen.getByLabelText(/Any Personal Touch\?/i)).toBeInTheDocument();
  });

  it('allows skipping optional idea fields to reach the preserved contact & review page', async () => {
    render(<CustomOrderForm onSubmitted={vi.fn()} />);
    fireEvent.click(continueBtn());
    expect(await screen.findByText(/Where Can We Reach You/i)).toBeInTheDocument();
  });

  it('preserves entered data when navigating back and forward', async () => {
    render(<CustomOrderForm onSubmitted={vi.fn()} />);
    await fillSimplifiedIdeaStep();
    fireEvent.click(continueBtn());
    expect(await screen.findByText(/Where Can We Reach You/i)).toBeInTheDocument();

    fireEvent.click(backBtn());
    expect(await screen.findByLabelText(/Preferred Colour/i)).toHaveValue('Pastel pink and lavender');
    expect(screen.getByLabelText(/Preferred Material/i)).toHaveValue('Cotton yarn');
    expect(screen.getByLabelText(/How Many Would You Like\?/i)).toHaveValue(2);
  });

  it('builds an accurate summary with the simplified fields and submits cleanly', async () => {
    submitCustomOrder.mockResolvedValue(RESULT);
    const onSubmitted = vi.fn();
    render(<CustomOrderForm onSubmitted={onSubmitted} />);

    await fillSimplifiedIdeaStep();
    fireEvent.click(continueBtn());
    await screen.findByText(/Where Can We Reach You/i);

    expect(screen.getByText(/Your request summary/i)).toBeInTheDocument();
    expect(screen.getByText('Pastel pink and lavender')).toBeInTheDocument();
    expect(screen.getByText('Medium')).toBeInTheDocument();
    expect(screen.getByText('₹500–₹1,000')).toBeInTheDocument();
    expect(screen.getByText('Cotton yarn')).toBeInTheDocument();
    expect(screen.getByText('Add initial M on ribbon')).toBeInTheDocument();

    await fillContactStep();
    fireEvent.click(screen.getByRole('button', { name: /Submit Custom Order Request/i }));
    await waitFor(() => expect(onSubmitted).toHaveBeenCalledWith(RESULT));
    expect(submitCustomOrder).toHaveBeenCalledTimes(1);
  });
});
