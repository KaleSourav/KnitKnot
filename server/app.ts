import { verifyBouquetItems } from './services/bouquetCheckout';
import express, { Request, Response, NextFunction } from 'express';
import { db } from './db';
import {
  createRazorpayOrder,
  createRazorpayPaymentLink,
  verifyStandardCheckoutSignature,
  verifyPaymentLinkSignature,
  verifyWebhookSignature,
  fetchRazorpayPayment,
  getRazorpayConfig,
} from './services/razorpay';
import { createShopifyAdminOrder, shopifyCustomerHasPriorOrders } from './services/shopifyAdmin';
import {
  getLiveShopifyCollectionByHandle,
  getLiveShopifyCollectionMembership,
} from './services/shopifyCollections';
import { InternalOrder, OrderItem, AddressDetails } from './types';
import { calculateCartRewards, isFirstOrderPromoCode } from '../shared/rewardTiers';
import { registerKnottyDashRoutes } from './routes/knottyDash';
import { registerCustomOrdersRoutes } from './routes/customOrders';

// Extended Express Request type to include rawBody captured for webhook verification
export interface ExtendedRequest extends Request {
  rawBody?: Buffer;
}

export const app = express();
export const apiRouter = express.Router();

// Explicit origin allowlist for Knotsnco main storefront, Knotsnclub Yarn subdomain & local dev
const ALLOWED_CORS_ORIGINS = new Set([
  'https://www.knotsnco.com',
  'https://knotsnco.com',
  'https://knotsnclub.knotsnco.com',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://knotsnclub.localhost:3000',
]);

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (typeof origin === 'string' && ALLOWED_CORS_ORIGINS.has(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Vary', 'Origin');
  }
  res.header(
    'Access-Control-Allow-Headers',
    'Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Razorpay-Signature, x-razorpay-event-id, x-file-name, x-admin-token'
  );
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
    return;
  }
  next();
});

// Capture raw body buffer for Razorpay webhook HMAC-SHA256 signature verification
app.use(
  express.json({
    limit: '6mb',
    verify: (req: ExtendedRequest, _res: Response, buf: Buffer) => {
      req.rawBody = buf;
    },
  })
);

app.use(express.urlencoded({ extended: true }));

// ─── 1. Health Endpoint ───────────────────────────────────────────────────────

apiRouter.get('/health', async (_req: Request, res: Response) => {
  const redisHealth = await db.checkHealth();
  const redisConfigured = db.isConfigured();

  res.json({
    status: 'ok',
    store: 'Knotsnco Headless Storefront',
    timestamp: new Date().toISOString(),
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
    redis: {
      status: redisHealth.ok ? 'connected' : redisConfigured ? 'error' : 'unconfigured',
      provider: 'Upstash Redis',
      region: 'ap-south-1 (Mumbai)',
      latencyMs: redisHealth.latencyMs,
      error: redisHealth.error,
    },
  });
});

// ─── Helpers: First-Time Customer Promo Eligibility ─────────────────────────

async function checkIsReturningCustomer(email?: string, phone?: string): Promise<boolean> {
  if (await db.hasCustomerOrderedBefore(email, phone)) {
    return true;
  }
  return shopifyCustomerHasPriorOrders(email, phone);
}

// ─── 1B. Live Promo Code Pre-Validation (First-Time Customer Check) ──────────

apiRouter.post('/checkout/validate-promo', async (req: Request, res: Response): Promise<void> => {
  try {
    const { promoCode, email, phone, subtotal = 0 } = req.body || {};
    const normalizedCode = String(promoCode || '').trim().toUpperCase();
    const firstOrderCode = isFirstOrderPromoCode(normalizedCode);
    const isReturning = firstOrderCode ? await checkIsReturningCustomer(email, phone) : false;

    const summary = calculateCartRewards(Number(subtotal) || 0, normalizedCode, {
      isReturningCustomer: isReturning,
    });
    const eligible = !firstOrderCode || !isReturning;

    res.json({
      eligible,
      isReturningCustomer: isReturning,
      summary,
      reason: !eligible ? summary.promoFeedback?.message : undefined,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to validate promo code' });
  }
});

// ─── 1C. First-Order 10% Popup Email Signup ───────────────────────────────────

apiRouter.post('/newsletter/subscribe', async (req: Request, res: Response): Promise<void> => {
  try {
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const isReturning = await checkIsReturningCustomer(rawEmail);
    const result = await db.saveNewsletterSubscriber(rawEmail, 'first-order-10-popup');
    res.json({
      ok: true,
      email: result.email,
      alreadySubscribed: result.alreadySubscribed,
      eligible: !isReturning,
      isReturningCustomer: isReturning,
      promoCode: isReturning ? null : 'WELCOME10',
      discountPercent: isReturning ? 0 : 10,
      reason: isReturning
        ? 'Shopify shows a prior order under this email — the 10% first-order discount is valid once for new customers only.'
        : undefined,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to save signup email' });
  }
});

// ─── 1D. Authoritative Shopify Collection Membership Endpoints ────────────────

apiRouter.get('/shopify/collections', async (req: Request, res: Response): Promise<void> => {
  try {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const snapshot = await getLiveShopifyCollectionMembership({ forceRefresh });
    res.setHeader(
      'Cache-Control',
      forceRefresh || snapshot.source !== 'live-shopify'
        ? 'no-store'
        : 'public, max-age=60, s-maxage=300, stale-while-revalidate=600'
    );
    res.json(snapshot);
  } catch (err: any) {
    res.status(502).json({
      error: err?.message || 'Failed to load Shopify collections',
    });
  }
});

apiRouter.get('/shopify/collections/:handle', async (req: Request, res: Response): Promise<void> => {
  try {
    const handle = String(req.params.handle || '').trim().toLowerCase();
    if (!/^[a-z0-9-]+$/i.test(handle)) {
      res.status(400).json({ error: 'Invalid collection handle' });
      return;
    }
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const collection = await getLiveShopifyCollectionByHandle(handle, { forceRefresh });
    if (!collection) {
      res.status(404).json({ error: `Collection "${handle}" not found` });
      return;
    }
    res.setHeader(
      'Cache-Control',
      forceRefresh ? 'no-store' : 'public, max-age=60, s-maxage=300, stale-while-revalidate=600'
    );
    res.json(collection);
  } catch (err: any) {
    res.status(502).json({
      error: err?.message || 'Failed to load Shopify collection',
    });
  }
});

// ─── 2. Create Pending Order Before Payment ───────────────────────────────────

apiRouter.post('/checkout/create-order', async (req: Request, res: Response): Promise<void> => {
  try {
    const { items, customer, shippingAddress, billingAddress, mode = 'standard', promoCode } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Order must contain at least one item.' });
      return;
    }

    if (!customer || !customer.email || !customer.name || !customer.phone) {
      res.status(400).json({ error: 'Customer name, email, and phone are required.' });
      return;
    }

    if (!shippingAddress || !shippingAddress.address1 || !shippingAddress.city || !shippingAddress.zip) {
      res.status(400).json({ error: 'Complete shipping address (address1, city, zip) is required.' });
      return;
    }

    // Generate unique internal order reference: e.g. KNOTS-1732456789-A1B2
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const orderReference = `KNOTS-${Date.now()}-${randomSuffix}`;

    // Calculate totals cleanly, falling back to Shopify Storefront variant price if client sent <= 0
    const bouquets = await verifyBouquetItems(items, req.body.bouquetDrawings).catch(() => null);
    if (!bouquets) {
      res.status(400).json({ error: 'Unable to verify your bouquet. Refresh the bag and check your selections before paying.' });
      return;
    }
    let subtotal = 0;
    const sanitizedItems: OrderItem[] = await Promise.all(
      items.map(async (it: any) => {
        const bouquet = bouquets.get(it);
        if (bouquet) {
          subtotal += bouquet.lineTotal;
          return bouquet;
        }
        let unitPrice = Math.max(0, Number(it.unitPrice ?? it.price ?? 0));
        const quantity = Math.max(1, Math.floor(Number(it.quantity || 1)));
        const variantId = String(it.variantId || '');

        if ((!Number.isFinite(unitPrice) || unitPrice <= 0) && variantId.startsWith('gid://shopify/ProductVariant/')) {
          try {
            const storeDomain =
              process.env.SHOPIFY_STORE_DOMAIN ||
              process.env.VITE_SHOPIFY_STORE_DOMAIN ||
              '04wv6h-ut.myshopify.com';
            const sfToken =
              process.env.VITE_SHOPIFY_STOREFRONT_TOKEN ||
              '0c626353bdea1d2a4c8f32890eb14565';
            const sfVersion = process.env.VITE_SHOPIFY_API_VERSION || '2026-10';
            const sfRes = await fetch(`https://${storeDomain}/api/${sfVersion}/graphql.json`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Shopify-Storefront-Access-Token': sfToken,
              },
              body: JSON.stringify({
                query: `query($id: ID!) @inContext(country: IN) { node(id: $id) { ... on ProductVariant { price { amount } } } }`,
                variables: { id: variantId },
              }),
            });
            const sfJson = (await sfRes.json()) as { data?: { node?: { price?: { amount?: string } } } };
            const resolved = parseFloat(sfJson?.data?.node?.price?.amount || '0');
            if (Number.isFinite(resolved) && resolved > 0) {
              unitPrice = resolved;
            }
          } catch {
            // Keep existing unitPrice; zero-price guard below rejects invalid orders
          }
        }

        const lineTotal = unitPrice * quantity;
        subtotal += lineTotal;

        return {
          productId: String(it.productId || ''),
          variantId,
          title: String(it.title || 'Handcrafted Crochet Item'),
          subtitle: it.subtitle ? String(it.subtitle) : undefined,
          image: String(it.image || ''),
          unitPrice,
          quantity,
          lineTotal,
        };
      })
    );

    if (subtotal <= 0 || sanitizedItems.some((it) => !Number.isFinite(it.unitPrice) || it.unitPrice <= 0)) {
      res.status(400).json({
        error: 'Unable to verify pricing for one or more items in your cart. Please remove ₹0 items and re-add them before paying.',
      });
      return;
    }

    const normalizedPromo = promoCode ? String(promoCode).trim().toUpperCase() : undefined;
    const isFirstOrderCode = isFirstOrderPromoCode(normalizedPromo);
    const normalizedCustomerEmail = String(customer.email || '').trim().toLowerCase();
    const customerPhoneDigits = String(customer.phone || '').replace(/\D/g, '').slice(-10);

    if (
      isFirstOrderCode &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedCustomerEmail) || customerPhoneDigits.length < 10)
    ) {
      res.status(400).json({
        error: `Please provide both a valid email address and 10-digit mobile number to claim ${normalizedPromo}.`,
      });
      return;
    }

    const isReturning = isFirstOrderCode
      ? await checkIsReturningCustomer(customer.email, customer.phone)
      : false;

    if (isFirstOrderCode && isReturning) {
      res.status(400).json({
        error: `${normalizedPromo} is only valid for first-time customers. Please remove ${normalizedPromo} or try DADILOVE.`,
      });
      return;
    }

    const rewards = calculateCartRewards(subtotal, normalizedPromo, {
      isReturningCustomer: isReturning,
    });
    const shippingCharge = rewards.shippingCharge; // ₹100 under ₹999, ₹0 (free) at ₹999+
    const discount = rewards.discountAmount;
    const taxes = 0; // Prices are all-inclusive of taxes
    const finalAmount = Math.max(1, Math.round((rewards.finalTotal + shippingCharge) * 100) / 100);
    const amountInPaise = Math.round(finalAmount * 100);

    const fullShippingAddress: AddressDetails = {
      address1: shippingAddress.address1,
      address2: shippingAddress.address2 || '',
      city: shippingAddress.city,
      province: shippingAddress.province || shippingAddress.state || '',
      state: shippingAddress.state || shippingAddress.province || '',
      zip: shippingAddress.zip,
      country: shippingAddress.country || 'India',
      countryCode: shippingAddress.countryCode || 'IN',
      firstName: shippingAddress.firstName || customer.name.split(' ')[0] || 'Customer',
      lastName: shippingAddress.lastName || customer.name.split(' ').slice(1).join(' ') || '',
      phone: customer.phone,
    };

    const fullBillingAddress: AddressDetails = billingAddress
      ? {
        address1: billingAddress.address1 || fullShippingAddress.address1,
        address2: billingAddress.address2 || fullShippingAddress.address2,
        city: billingAddress.city || fullShippingAddress.city,
        province: billingAddress.province || fullShippingAddress.province,
        state: billingAddress.state || fullShippingAddress.state,
        zip: billingAddress.zip || fullShippingAddress.zip,
        country: billingAddress.country || 'India',
        countryCode: billingAddress.countryCode || 'IN',
        firstName: billingAddress.firstName || fullShippingAddress.firstName,
        lastName: billingAddress.lastName || fullShippingAddress.lastName,
        phone: billingAddress.phone || fullShippingAddress.phone,
      }
      : { ...fullShippingAddress };

    // Initial pending order
    const pendingOrder: InternalOrder = {
      orderReference,
      status: 'PENDING_PAYMENT',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      items: sanitizedItems,
      pricing: {
        subtotal,
        discount,
        discountPercent: rewards.discountPercent,
        discountCode: rewards.discountCode,
        shippingCharge,
        taxes,
        finalAmount,
        amountInPaise,
        currency: 'INR',
      },
      customer: {
        name: customer.name.trim(),
        email: customer.email.trim().toLowerCase(),
        phone: customer.phone.trim(),
      },
      shippingAddress: fullShippingAddress,
      billingAddress: fullBillingAddress,
      razorpay: {},
    };

    // Create Razorpay Order via Standard Orders API
    const rzpOrder = await createRazorpayOrder({
      orderReference,
      amountInPaise,
      customer: pendingOrder.customer,
      notes: {
        orderReference,
        customerName: pendingOrder.customer.name,
      },
    });

    pendingOrder.razorpay = {
      orderId: rzpOrder.id,
    };

    // If Payment Link hosted flow is requested
    if (mode === 'payment_link') {
      const frontendBaseUrl =
        process.env.FRONTEND_URL ||
        process.env.VITE_FRONTEND_URL ||
        `${req.protocol}://${req.get('host')}`;
      const callbackUrl = `${frontendBaseUrl}/api/checkout/callback`;

      const pLink = await createRazorpayPaymentLink({
        orderReference,
        amountInPaise,
        callbackUrl,
        customer: pendingOrder.customer,
        description: `Knotsnco Handmade Order ${orderReference}`,
      });

      pendingOrder.razorpay.paymentLinkId = pLink.id;
      pendingOrder.razorpay.paymentLinkUrl = pLink.short_url;
    }

    // Persist pending order to durable DB
    await db.saveOrder(pendingOrder);

    const { keyId } = getRazorpayConfig();

    res.json({
      success: true,
      orderReference: pendingOrder.orderReference,
      razorpayOrderId: pendingOrder.razorpay.orderId,
      paymentLinkId: pendingOrder.razorpay.paymentLinkId,
      paymentLinkUrl: pendingOrder.razorpay.paymentLinkUrl,
      subtotal: pendingOrder.pricing.subtotal,
      discount: pendingOrder.pricing.discount,
      discountPercent: pendingOrder.pricing.discountPercent,
      discountCode: pendingOrder.pricing.discountCode,
      shippingCharge: pendingOrder.pricing.shippingCharge,
      amount: pendingOrder.pricing.finalAmount,
      amountInPaise: pendingOrder.pricing.amountInPaise,
      currency: 'INR',
      keyId,
      customer: pendingOrder.customer,
    });
  } catch (error: any) {
    console.error('[CreateOrder] Error creating pending order:', error);
    res.status(500).json({
      error: 'Failed to initialize order checkout session',
      details: error.message,
    });
  }
});

// ─── 3. Razorpay Standard Checkout Verification Endpoint ─────────────────────

apiRouter.post('/checkout/verify-payment', async (req: Request, res: Response): Promise<void> => {
  try {
    const { orderReference, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!orderReference || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({ error: 'Missing required Razorpay payment verification parameters.' });
      return;
    }

    const order = await db.getOrderByReference(orderReference);
    if (!order) {
      res.status(404).json({ error: `Order with reference ${orderReference} not found.` });
      return;
    }

    // Idempotent: If already processed and marked PAID
    if (order.status === 'PAID' && order.shopify?.orderNumber) {
      res.json({
        success: true,
        orderReference: order.orderReference,
        shopifyOrderNumber: order.shopify.orderNumber,
        shopifyOrderId: order.shopify.orderId,
        message: 'Order is already paid and confirmed in Shopify.',
      });
      return;
    }

    // Acquire distributed lock to prevent concurrent double-processing
    const lockAcquired = await db.acquireVerificationLock(orderReference);
    if (!lockAcquired) {
      // Another concurrent verification request is already processing this order!
      await new Promise((r) => setTimeout(r, 1500));
      const refreshedOrder = await db.getOrderByReference(orderReference);
      if (refreshedOrder?.status === 'PAID' && refreshedOrder.shopify?.orderNumber) {
        res.json({
          success: true,
          orderReference: refreshedOrder.orderReference,
          shopifyOrderNumber: refreshedOrder.shopify.orderNumber,
          shopifyOrderId: refreshedOrder.shopify.orderId,
          message: 'Order was verified concurrently and confirmed in Shopify.',
        });
        return;
      }
    }

    try {
      // Verify HMAC-SHA256 signature
      const isSignatureValid = verifyStandardCheckoutSignature({
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
      });

      if (!isSignatureValid) {
        console.error(`[VerifyPayment] Invalid signature for order ${orderReference}.`);
        res.status(400).json({ error: 'Payment verification failed: Invalid cryptographic signature.' });
        return;
      }

      // Verify payment status with Razorpay
      const payment = await fetchRazorpayPayment(razorpay_payment_id);
      if (payment.status !== 'captured' && payment.status !== 'authorized') {
        console.warn(`[VerifyPayment] Payment ${razorpay_payment_id} status is ${payment.status}, expected captured.`);
        res.status(400).json({ error: `Payment is not captured. Current status: ${payment.status}` });
        return;
      }

      // Record capture in internal DB
      order.status = 'PAYMENT_CAPTURED_SHOPIFY_PENDING';
      order.razorpay = {
        ...(order.razorpay || {}),
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
        method: payment.method || 'online',
        paidAt: new Date().toISOString(),
      };
      await db.saveOrder(order);

      // Call Shopify Admin GraphQL API to create the order
      try {
        const shopifyOrder = await createShopifyAdminOrder(order, razorpay_payment_id);
        order.status = 'PAID';
        order.shopify = {
          orderId: shopifyOrder.orderId,
          orderNumber: shopifyOrder.orderNumber,
          createdAt: shopifyOrder.createdAt,
        };
        await db.saveOrder(order);

        res.json({
          success: true,
          orderReference: order.orderReference,
          shopifyOrderNumber: shopifyOrder.orderNumber,
          shopifyOrderId: shopifyOrder.orderId,
        });
      } catch (shopifyError: any) {
        console.error(`[VerifyPayment] Payment verified, but Shopify order creation failed for ${orderReference}:`, shopifyError);
        order.shopify = {
          error: shopifyError.message,
        };
        await db.saveOrder(order);

        // Return success with pending sync so customer still gets a friendly confirmation
        res.json({
          success: true,
          orderReference: order.orderReference,
          pendingSync: true,
          message: 'Payment received. Your order is finalizing in Shopify.',
        });
      }
    } finally {
      await db.releaseVerificationLock(orderReference);
    }
  } catch (error: any) {
    console.error('[VerifyPayment] Error during payment verification:', error);
    res.status(500).json({ error: 'Internal error verifying payment', details: error.message });
  }
});

// ─── 4. Razorpay Payment Link GET Callback ───────────────────────────────────

apiRouter.get('/checkout/callback', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      razorpay_payment_id,
      razorpay_payment_link_id,
      razorpay_payment_link_reference_id,
      razorpay_payment_link_status,
      razorpay_signature,
    } = req.query;

    const paymentId = String(razorpay_payment_id || '');
    const linkId = String(razorpay_payment_link_id || '');
    const referenceId = String(razorpay_payment_link_reference_id || '');
    const status = String(razorpay_payment_link_status || '');
    const signature = String(razorpay_signature || '');

    const order = referenceId
      ? await db.getOrderByReference(referenceId)
      : linkId
        ? await db.getOrderByPaymentLinkId(linkId)
        : undefined;

    const frontendBaseUrl =
      process.env.FRONTEND_URL ||
      process.env.VITE_FRONTEND_URL ||
      `${req.protocol}://${req.get('host')}`;

    if (!order) {
      res.redirect(`${frontendBaseUrl}/#order-confirmation?error=order_not_found`);
      return;
    }

    if (status !== 'paid') {
      res.redirect(`${frontendBaseUrl}/#order-confirmation?orderRef=${order.orderReference}&status=${status}`);
      return;
    }

    // Verify signature
    const isSignatureValid = verifyPaymentLinkSignature({
      paymentLinkId: linkId,
      paymentLinkReferenceId: referenceId,
      paymentLinkStatus: status,
      paymentId,
      signature,
    });

    if (!isSignatureValid) {
      res.redirect(`${frontendBaseUrl}/#order-confirmation?orderRef=${order.orderReference}&error=invalid_signature`);
      return;
    }

    // Create Shopify order if not already created
    if (order.status !== 'PAID' || !order.shopify?.orderNumber) {
      order.status = 'PAYMENT_CAPTURED_SHOPIFY_PENDING';
      order.razorpay = {
        ...(order.razorpay || {}),
        paymentLinkId: linkId,
        paymentId,
        signature,
        paidAt: new Date().toISOString(),
      };
      await db.saveOrder(order);

      try {
        const shopifyOrder = await createShopifyAdminOrder(order, paymentId);
        order.status = 'PAID';
        order.shopify = {
          orderId: shopifyOrder.orderId,
          orderNumber: shopifyOrder.orderNumber,
          createdAt: shopifyOrder.createdAt,
        };
        await db.saveOrder(order);
      } catch (err: any) {
        console.error(`[Callback] Shopify order creation error: ${err.message}`);
        order.shopify = { error: err.message };
        await db.saveOrder(order);
      }
    }

    res.redirect(`${frontendBaseUrl}/#order-confirmation?orderRef=${order.orderReference}&status=success`);
  } catch (error: any) {
    console.error('[Callback] Error handling Razorpay callback:', error);
    res.redirect(`/#order-confirmation?error=internal_error`);
  }
});

// ─── 5. Razorpay Webhook Endpoint ────────────────────────────────────────────

apiRouter.post('/webhooks/razorpay', async (req: ExtendedRequest, res: Response): Promise<void> => {
  try {
    const signature = req.headers['x-razorpay-signature'] as string;
    const eventId = req.headers['x-razorpay-event-id'] as string;

    if (!signature) {
      console.warn('[Webhook] Missing X-Razorpay-Signature header.');
      res.status(400).json({ error: 'Missing X-Razorpay-Signature header.' });
      return;
    }

    // Capture raw body buffer safely across express.json or serverless pre-parsing
    const rawBody =
      req.rawBody ||
      (Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body)));

    if (!rawBody || rawBody.length === 0) {
      console.error('[Webhook] Raw request body not available for signature verification.');
      res.status(500).json({ error: 'Server misconfiguration: Raw body required.' });
      return;
    }

    // Verify HMAC-SHA256 signature
    const isWebhookValid = verifyWebhookSignature(rawBody, signature);
    if (!isWebhookValid) {
      console.error('[Webhook] Invalid X-Razorpay-Signature.');
      res.status(400).json({ error: 'Invalid webhook signature.' });
      return;
    }

    // Deduplication check: atomic SETNX in Redis ensures true concurrency safety
    if (eventId) {
      const isNew = await db.recordWebhookEvent({
        eventId,
        eventType: typeof req.body?.event === 'string' ? req.body.event : 'unknown',
        processedAt: new Date().toISOString(),
        status: 'PROCESSING',
      });
      if (!isNew) {
        console.log(`[Webhook] Duplicate event ${eventId} received. Skipping.`);
        res.status(200).json({ status: 'duplicate_ignored', eventId });
        return;
      }
    }

    const event = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const eventType = event.event;
    console.log(`[Webhook] Processing Razorpay event: ${eventType} (ID: ${eventId || 'unknown'})`);

    let orderReference: string | undefined;
    let paymentId: string | undefined;

    // Handle payment capture / order paid events
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const payment = event.payload?.payment?.entity;
      const order = event.payload?.order?.entity;

      paymentId = payment?.id;
      orderReference =
        payment?.notes?.orderReference ||
        order?.notes?.orderReference ||
        payment?.description?.match(/KNOTS-\d+-[A-Z0-9]+/)?.[0];

      let targetOrder: InternalOrder | undefined;

      if (orderReference) {
        targetOrder = await db.getOrderByReference(orderReference);
      } else if (order?.id) {
        targetOrder = await db.getOrderByRazorpayOrderId(order.id);
      } else if (paymentId) {
        targetOrder = await db.getOrderByPaymentId(paymentId);
      }

      if (targetOrder) {
        orderReference = targetOrder.orderReference;

        // Idempotency check: if not yet marked PAID in Shopify
        if (targetOrder.status !== 'PAID' || !targetOrder.shopify?.orderNumber) {
          targetOrder.status = 'PAYMENT_CAPTURED_SHOPIFY_PENDING';
          targetOrder.razorpay = {
            ...(targetOrder.razorpay || {}),
            orderId: order?.id || targetOrder.razorpay?.orderId,
            paymentId: paymentId || targetOrder.razorpay?.paymentId,
            method: payment?.method || targetOrder.razorpay?.method,
            paidAt: new Date().toISOString(),
          };
          await db.saveOrder(targetOrder);

          try {
            const shopifyOrder = await createShopifyAdminOrder(targetOrder, paymentId || 'webhook_captured');
            targetOrder.status = 'PAID';
            targetOrder.shopify = {
              orderId: shopifyOrder.orderId,
              orderNumber: shopifyOrder.orderNumber,
              createdAt: shopifyOrder.createdAt,
            };
            await db.saveOrder(targetOrder);
            console.log(`[Webhook] Created Shopify order ${shopifyOrder.orderNumber} for ${targetOrder.orderReference}`);
          } catch (shopErr: any) {
            console.error(`[Webhook] Error creating Shopify order: ${shopErr.message}`);
            targetOrder.shopify = { error: shopErr.message };
            await db.saveOrder(targetOrder);
          }
        }
      }
    } else if (eventType === 'payment_link.paid') {
      const pLink = event.payload?.payment_link?.entity;
      const payment = event.payload?.payment?.entity;

      paymentId = payment?.id;
      orderReference = pLink?.reference_id || pLink?.notes?.orderReference;

      const targetOrder = orderReference
        ? await db.getOrderByReference(orderReference)
        : await db.getOrderByPaymentLinkId(pLink?.id);

      if (targetOrder) {
        if (targetOrder.status !== 'PAID' || !targetOrder.shopify?.orderNumber) {
          targetOrder.status = 'PAID';
          targetOrder.razorpay = {
            ...(targetOrder.razorpay || {}),
            paymentLinkId: pLink?.id,
            paymentId,
            paidAt: new Date().toISOString(),
          };
          await db.saveOrder(targetOrder);

          try {
            const shopifyOrder = await createShopifyAdminOrder(targetOrder, paymentId || 'plink_captured');
            targetOrder.shopify = {
              orderId: shopifyOrder.orderId,
              orderNumber: shopifyOrder.orderNumber,
              createdAt: shopifyOrder.createdAt,
            };
            await db.saveOrder(targetOrder);
          } catch (err: any) {
            console.error(`[Webhook] Payment link Shopify creation error: ${err.message}`);
          }
        }
      }
    }

    // Record webhook event for deduplication
    if (eventId) {
      await db.recordWebhookEvent({
        eventId,
        eventType,
        orderReference,
        razorpayPaymentId: paymentId,
        processedAt: new Date().toISOString(),
        status: 'SUCCESS',
      });
    }

    res.status(200).json({ status: 'ok', event: eventType });
  } catch (error: any) {
    console.error('[Webhook] Unhandled error in webhook handler:', error);
    res.status(500).json({ error: 'Webhook processing error', details: error.message });
  }
});

// ─── 6. Public Order Lookup & Polling Endpoint ───────────────────────────────

apiRouter.get('/orders/:orderReference', async (req: Request, res: Response): Promise<void> => {
  const { orderReference } = req.params;
  const order = await db.getOrderByReference(orderReference);

  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  // Return safe customer order details (exclude internal keys)
  res.json({
    orderReference: order.orderReference,
    status: order.status,
    createdAt: order.createdAt,
    items: order.items.map(({ drawing, bouquet, ...publicItem }) => publicItem),
    pricing: order.pricing,
    customer: {
      name: order.customer.name,
      email: order.customer.email,
      phone: order.customer.phone,
    },
    shippingAddress: order.shippingAddress,
    razorpay: {
      orderId: order.razorpay?.orderId,
      paymentId: order.razorpay?.paymentId,
      paidAt: order.razorpay?.paidAt,
    },
    shopify: {
      orderNumber: order.shopify?.orderNumber,
      createdAt: order.shopify?.createdAt,
      isCreated: Boolean(order.shopify?.orderNumber),
      error: order.shopify?.error,
    },
  });
});

// ─── 7. Knotty Dash Arcade Leaderboard Routes ──────────────────────────────────

registerKnottyDashRoutes(apiRouter);

// ─── 8. Custom Order Request Routes ──────────────────────────────────────────

registerCustomOrdersRoutes(apiRouter);

// ─── Mount Router ────────────────────────────────────────────────────────────

// Mounting on both '/api' and '/' guarantees complete compatibility:
// - Direct Express / proxy calls (e.g. GET /api/health) match on '/api'
// - Vercel Serverless Function rewrites (e.g. /api/(.*) -> /api) match on '/' or '/api'
app.use('/api', apiRouter);
app.use('/', apiRouter);

export default app;
