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

// Render motion elements as plain DOM nodes so step transitions are synchronous in tests.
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
    productCategory: 'Crochet Bouquet',
    quantity: 1,
    budgetRange: '₹500–₹1,000',
    requiredBy: 'Within 2 Weeks',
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

async function fillIdeaStepAndContinue() {
  fireEvent.click(screen.getByRole('button', { name: /Crochet Bouquet/i }));
  fireEvent.change(screen.getByLabelText(/What exactly would you like us to make/i), {
    target: { value: 'A bouquet of pastel crochet roses for my mother.' },
  });
  fireEvent.click(continueBtn());
}

async function fillDetailsStepAndContinue() {
  fireEvent.click(screen.getByRole('button', { name: 'Medium' }));
  fireEvent.click(screen.getByRole('button', { name: 'Minimal' }));
  fireEvent.click(screen.getByRole('button', { name: '₹500–₹1,000' }));
  fireEvent.click(screen.getByRole('button', { name: 'Within 2 Weeks' }));
  fireEvent.click(continueBtn());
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

async function advanceToContact() {
  fireEvent.click(continueBtn()); // step 0 → 1 (inspiration is optional)
  await screen.findByText(/Tell Us What You Have in Mind/i);
  await fillIdeaStepAndContinue();
  await screen.findByText(/Get the Little Details Right/i);
  await fillDetailsStepAndContinue();
  await screen.findByText(/Where Can We Reach You/i);
}

describe('CustomOrderForm — step navigation & validation', () => {
  it('opens on the inspiration step', () => {
    render(<CustomOrderForm onSubmitted={vi.fn()} />);
    expect(screen.getByText(/Show Us What You're Imagining/i)).toBeInTheDocument();
  });

  it('blocks advancing when required idea fields are empty', async () => {
    render(<CustomOrderForm onSubmitted={vi.fn()} />);
    fireEvent.click(continueBtn());
    await screen.findByText(/Tell Us What You Have in Mind/i);

    fireEvent.click(continueBtn());
    expect(await screen.findByText(/Please choose what you would like us to make/i)).toBeInTheDocument();
    expect(screen.getByText(/Please describe what exactly/i)).toBeInTheDocument();
    // Still on the idea step
    expect(screen.getByText(/Tell Us What You Have in Mind/i)).toBeInTheDocument();
  });

  it('advances only once the required idea fields are filled', async () => {
    render(<CustomOrderForm onSubmitted={vi.fn()} />);
    fireEvent.click(continueBtn());
    await screen.findByText(/Tell Us What You Have in Mind/i);

    await fillIdeaStepAndContinue();
    expect(await screen.findByText(/Get the Little Details Right/i)).toBeInTheDocument();
  });

  it('preserves entered data when navigating back and forward', async () => {
    render(<CustomOrderForm onSubmitted={vi.fn()} />);
    fireEvent.click(continueBtn());
    await screen.findByText(/Tell Us What You Have in Mind/i);

    await fillIdeaStepAndContinue();
    await screen.findByText(/Get the Little Details Right/i);

    fireEvent.click(backBtn());
    await screen.findByText(/Tell Us What You Have in Mind/i);
    expect(screen.getByLabelText(/What exactly would you like us to make/i)).toHaveValue(
      'A bouquet of pastel crochet roses for my mother.'
    );
  });
});

describe('CustomOrderForm — summary & submission', () => {
  it('builds an accurate pre-submission summary', async () => {
    render(<CustomOrderForm onSubmitted={vi.fn()} />);
    await advanceToContact();

    expect(screen.getByText(/Your request summary/i)).toBeInTheDocument();
    expect(screen.getByText('Crochet Bouquet')).toBeInTheDocument();
    expect(screen.getByText('Medium')).toBeInTheDocument();
    expect(screen.getByText('₹500–₹1,000')).toBeInTheDocument();
  });

  it('submits a valid form and reports the result', async () => {
    submitCustomOrder.mockResolvedValue(RESULT);
    const onSubmitted = vi.fn();
    render(<CustomOrderForm onSubmitted={onSubmitted} />);
    await advanceToContact();
    await fillContactStep();

    fireEvent.click(screen.getByRole('button', { name: /Submit Custom Order Request/i }));
    await waitFor(() => expect(onSubmitted).toHaveBeenCalledWith(RESULT));
    expect(submitCustomOrder).toHaveBeenCalledTimes(1);
  });

  it('shows a retryable error when the network call fails, then succeeds on retry', async () => {
    submitCustomOrder.mockRejectedValueOnce(new Error('We could not submit your request right now. Please try again.'));
    const onSubmitted = vi.fn();
    render(<CustomOrderForm onSubmitted={onSubmitted} />);
    await advanceToContact();
    await fillContactStep();

    const submitButton = screen.getByRole('button', { name: /Submit Custom Order Request/i });
    fireEvent.click(submitButton);

    expect(await screen.findByText(/could not submit your request right now/i)).toBeInTheDocument();
    expect(onSubmitted).not.toHaveBeenCalled();
    // The button is enabled again for a retry
    expect(submitButton).not.toBeDisabled();

    submitCustomOrder.mockResolvedValueOnce(RESULT);
    fireEvent.click(submitButton);
    await waitFor(() => expect(onSubmitted).toHaveBeenCalledWith(RESULT));
  });

  it('blocks submission until consent is given', async () => {
    submitCustomOrder.mockResolvedValue(RESULT);
    const onSubmitted = vi.fn();
    render(<CustomOrderForm onSubmitted={onSubmitted} />);
    await advanceToContact();

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Aarav Sharma' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'aarav@example.com' } });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText(/City/i), { target: { value: 'Pune' } });
    fireEvent.change(screen.getByLabelText(/State/i), { target: { value: 'Maharashtra' } });
    fireEvent.change(screen.getByLabelText(/PIN Code/i), { target: { value: '411001' } });

    fireEvent.click(screen.getByRole('button', { name: /Submit Custom Order Request/i }));
    expect(await screen.findByText(/agree that we may contact you/i)).toBeInTheDocument();
    expect(submitCustomOrder).not.toHaveBeenCalled();
    expect(onSubmitted).not.toHaveBeenCalled();
  });
});
