import { API_BASE_URL } from "./constants";
import { getAttribution } from "@/lib/attribution";
import { shortHash, trackConversion } from "@/lib/google-ads";
import type {
  ApiResponse,
  BlogPost,
  Enquiry,
  EnquiryFormData,
  Order,
  OrderStatus,
  PaginatedResponse,
  PaymentStatus,
  Product,
} from "@/types";

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    ...options,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: "Request failed" }));
    throw new Error(error.message ?? "Request failed");
  }

  return res.json();
}

/* ─── Products ─────────────────────────────────────────────────────────── */

export async function getProducts(): Promise<Product[]> {
  const res = await request<ApiResponse<Product[]>>("/products", {
    next: { revalidate: 3600 },
  });
  return res.data;
}

export async function getProduct(slug: string): Promise<Product> {
  const res = await request<ApiResponse<Product>>(`/products/${slug}`, {
    next: { revalidate: 3600 },
  });
  return res.data;
}

export async function getCoffeeProducts(): Promise<Product[]> {
  const res = await request<ApiResponse<Product[]>>("/coffee/products", {
    next: { revalidate: 600 },
  });
  return res.data;
}

/* ─── Exchange Rate ─────────────────────────────────────────────────────── */

export async function getExchangeRate(): Promise<number> {
  const res = await request<ApiResponse<{ ugx_per_usd: number }>>(
    "/exchange-rate",
    { next: { revalidate: 3600 } }
  );
  return res.data.ugx_per_usd;
}

/* ─── Blog ─────────────────────────────────────────────────────────────── */

/* `locale` is forwarded to the API so it can serve translated posts (with an
   English fallback) once blog translations exist; harmlessly ignored until then. */
export async function getBlogPosts(page = 1, locale?: string): Promise<PaginatedResponse<BlogPost>> {
  const loc = locale && locale !== "en" ? `&locale=${locale}` : "";
  return request<PaginatedResponse<BlogPost>>(`/blog/posts?page=${page}${loc}`, {
    next: { revalidate: 1800 },
  });
}

export async function getBlogPost(slug: string, locale?: string): Promise<BlogPost> {
  const loc = locale && locale !== "en" ? `?locale=${locale}` : "";
  const res = await request<ApiResponse<BlogPost>>(`/blog/posts/${slug}${loc}`, {
    next: { revalidate: 1800 },
  });
  return res.data;
}

/* ─── Enquiries ─────────────────────────────────────────────────────────── */

export async function submitEnquiry(
  data: EnquiryFormData,
  turnstileToken?: string
): Promise<Enquiry> {
  const res = await request<ApiResponse<Enquiry>>("/enquiries", {
    method: "POST",
    body: JSON.stringify({
      ...data,
      turnstile_token: turnstileToken,
      // How this visitor reached us — see lib/attribution.ts.
      attribution: getAttribution(),
    }),
  });
  // Tell Google Ads which visit produced this lead (see lib/google-ads.ts).
  // A repeat of the same enquiry returns the same id, so it is reported once.
  trackConversion("enquiry", { transactionId: `enq-${res.data?.id ?? Date.now()}`, email: data.email, phone: data.phone, category: data.product_category || "GENERAL" });
  return res.data;
}

/* ─── Contact ───────────────────────────────────────────────────────────── */

export interface ContactFormData {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export async function submitContact(
  data: ContactFormData,
  turnstileToken?: string
): Promise<{ message: string }> {
  const res = await request<{ message: string; data?: { id?: number } }>("/contact", {
    method: "POST",
    body: JSON.stringify({
      ...data,
      turnstile_token: turnstileToken,
      attribution: getAttribution(),
    }),
  });
  trackConversion("contact", { transactionId: res.data?.id ? `msg-${res.data.id}` : undefined, email: data.email });
  return res;
}

/* ─── Newsletter ────────────────────────────────────────────────────────── */

export async function subscribeNewsletter(
  email: string,
  locale?: string,
  turnstileToken?: string
): Promise<{ message: string }> {
  const res = await request<{ message: string }>("/newsletter/subscribe", {
    method: "POST",
    body: JSON.stringify({ email, locale, source: "footer", turnstile_token: turnstileToken, attribution: getAttribution() }),
  });
  // The API never says whether the address was already on the list, so the id
  // is derived from the address: the same person joining twice counts once.
  trackConversion("newsletter", { transactionId: `nl-${shortHash(email)}`, email });
  return res;
}

export async function unsubscribeNewsletter(
  token: string
): Promise<{ email?: string; message: string }> {
  return request<{ email?: string; message: string }>("/newsletter/unsubscribe", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

/* ─── Checkout ──────────────────────────────────────────────────────────── */

export interface CheckoutItem {
  slug: string;
  quantity: number;
  grind?: string;
  weight?: string;
}

export interface CheckoutPayload {
  customer_name: string;
  customer_email: string;
  customer_phone?: string;
  currency: "UGX" | "USD";
  shipping_address: {
    line1: string;
    line2?: string;
    city: string;
    country: string;
    postcode?: string;
  };
  items: CheckoutItem[];
  notes?: string;
}

export async function createOrder(payload: CheckoutPayload): Promise<Order> {
  const res = await request<ApiResponse<Order>>("/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function getOrder(reference: string): Promise<Order> {
  const res = await request<ApiResponse<Order>>(`/orders/${reference}`);
  return res.data;
}

/* ─── Payments (gateway-agnostic) ──────────────────────────────────────────
   The backend's active PAYMENT_DRIVER decides the behaviour. With Flutterwave live,
   `initiate` returns status "redirect" + a hosted-checkout URL to send the
   customer to; with the manual driver it returns "pending" (pay offline).      */

export interface PaymentInitiation {
  status: "redirect" | "pending" | "paid";
  redirect_url: string | null;
  reference: string | null;
  message: string;
}

/** Begin payment for an order. Send the customer to `redirect_url` when present. */
export async function payOrder(reference: string): Promise<PaymentInitiation> {
  const res = await request<ApiResponse<PaymentInitiation>>(`/orders/${reference}/pay`, {
    method: "POST",
  });
  return res.data;
}

/** Reconcile an order's payment state with the provider (polled by /pay/return). */
export async function getPaymentStatus(
  reference: string
): Promise<{ reference: string; payment_status: PaymentStatus; status: OrderStatus }> {
  const res = await request<
    ApiResponse<{ reference: string; payment_status: PaymentStatus; status: OrderStatus }>
  >(`/orders/${reference}/payment-status`);
  return res.data;
}

/* ─── B2B invoice pay-online (public, token-gated) ─────────────────────────── */

export interface PublicInvoiceItem {
  description: string;
  quantity: number;
  unit_price: number;
  vat_rate: number;
  line_subtotal: number;
  vat_amount: number;
  line_total: number;
}

export interface PublicInvoice {
  number: string;
  customer_name: string;
  currency: "UGX" | "USD" | "EUR";
  issue_date: string | null;
  due_date: string | null;
  subtotal: number;
  discount_percent?: number | null;
  discount_amount?: number;
  vat_total: number;
  total: number;
  amount_paid: number;
  balance: number;
  status: "draft" | "sent" | "partial" | "paid" | "void";
  is_overdue: boolean;
  online_payable: boolean;
  notes: string | null;
  terms: string | null;
  items: PublicInvoiceItem[];
}

export async function getPublicInvoice(token: string): Promise<PublicInvoice> {
  const res = await request<ApiResponse<PublicInvoice>>(`/invoices/pay/${token}`);
  return res.data;
}

/** Begin paying an invoice online. Send the customer to `redirect_url` when present. */
export async function payInvoice(token: string): Promise<PaymentInitiation> {
  const res = await request<ApiResponse<PaymentInitiation>>(`/invoices/pay/${token}`, {
    method: "POST",
  });
  return res.data;
}

/** Reconcile an invoice's payment state with the provider (polled after return). */
export async function getInvoicePaymentStatus(
  token: string
): Promise<{ number: string; status: PublicInvoice["status"]; payment_status: PaymentStatus; balance: number }> {
  const res = await request<
    ApiResponse<{ number: string; status: PublicInvoice["status"]; payment_status: PaymentStatus; balance: number }>
  >(`/invoices/pay/${token}/status`);
  return res.data;
}

/* ─── FET Reservations ("Reserve Now, Pay Cash") ───────────────────────── */

export interface ReserveFetPayload {
  tier: "car" | "suv" | "lighttruck" | "heavytruck";
  customer_name: string;
  customer_email: string;
  customer_phone?: string;
  quantity?: number;
  currency?: "UGX" | "USD";
  notes?: string;
  /** Customer will pay online next — tunes the confirmation email/copy. */
  pay_online?: boolean;
  /** Online buy flow: a refundable deposit now, or the full price. */
  payment_option?: "full" | "deposit" | "parts";
  /** Fitting booked at checkout: YYYY-MM-DD, Monday–Saturday. */
  preferred_installation_date?: string;
  installation_location?: string;
  vehicle?: string;
  /** Agreed to WhatsApp/SMS reminders about this order. */
  contact_opt_in?: boolean;
  /** Who referred them (name or phone): "Give 100,000, get 100,000". */
  referred_by?: string;
  attribution?: Record<string, string | undefined>;
}

export async function reserveFet(payload: ReserveFetPayload): Promise<{ order: Order; message: string }> {
  const res = await request<ApiResponse<Order>>("/orders/reserve", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const order = res.data;
  trackConversion("reserve", {
    category: "FET",
    // Orders hold UGX in shillings and USD in cents.
    value: order ? (order.currency === "USD" ? order.total / 100 : order.total) : undefined,
    currency: order?.currency,
    transactionId: order?.reference,
    email: payload.customer_email,
    phone: payload.customer_phone,
  });
  return { order, message: res.message ?? "" };
}

/* ─── Orders (Customer Portal — requires auth) ──────────────────────────── */

export async function getMyOrders(token: string): Promise<Order[]> {
  const res = await request<ApiResponse<Order[]>>("/account/orders", {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });
  return res.data;
}

export async function getMyEnquiries(token: string): Promise<Enquiry[]> {
  const res = await request<ApiResponse<Enquiry[]>>("/account/enquiries", {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });
  return res.data;
}

/* ─── FET Buyer's Pack (the light lead step) ──────────────────────────── */

export async function requestBuyersPack(
  data: { name: string; email: string; phone?: string; company?: string; fleet_size: string; vehicle?: string },
  turnstileToken?: string,
): Promise<void> {
  const res = await request<{ data?: { id?: number } }>("/fet/buyers-pack", {
    method: "POST",
    body: JSON.stringify({ ...data, turnstile_token: turnstileToken, attribution: getAttribution() }),
  });
  trackConversion("pack", { transactionId: `pack-${res.data?.id ?? Date.now()}`, email: data.email, phone: data.phone, category: "FET" });
}

/* ─── Vitorra Digital: free website preview request (/websites) ─────────── */

export async function requestWebsitePreview(
  data: { name: string; business: string; phone: string; email: string; business_type: string; online_link?: string; sells?: string; add_ads?: boolean },
  turnstileToken?: string,
): Promise<void> {
  const res = await request<{ data?: { id?: number } }>("/websites/preview", {
    method: "POST",
    body: JSON.stringify({ ...data, turnstile_token: turnstileToken, attribution: getAttribution() }),
  });
  trackConversion("website", { transactionId: `web-${res.data?.id ?? Date.now()}`, email: data.email, phone: data.phone, value: 500000, currency: "UGX", category: "WEB" });
}

/* ─── Spotlight (the current "what's new" line under a hero) ───────────── */

export type Spotlight = { eyebrow: string | null; title: string; body: string | null; cta_label: string | null; cta_url: string | null };

export async function getSpotlight(page: "home" | "fet", locale: string): Promise<Spotlight | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/spotlight?page=${page}&locale=${locale === "sw" ? "sw" : "en"}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    return ((await res.json()) as { data: Spotlight | null }).data;
  } catch {
    return null;
  }
}

/* ─── Varta batteries ───────────────────────────────────────────────────── */

/** Approved selling prices ("CODE|AH" → UGX, VAT inclusive). Server-side, cached 5 min. Empty when unreachable. */
export async function getVartaPrices(): Promise<Record<string, number>> {
  try {
    const res = await fetch(`${API_BASE_URL}/varta/prices`, { headers: { Accept: "application/json" }, next: { revalidate: 300 } });
    if (!res.ok) return {};
    const json = (await res.json()) as { prices?: Record<string, number> };
    return json.prices ?? {};
  } catch {
    return {};
  }
}

export interface VartaOrderPayload {
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  company?: string;
  lines: { code: string; ah: number; qty: number }[];
  delivery: "collect" | "quote";
  delivery_address?: string;
  contact_opt_in?: boolean;
  attribution?: Record<string, string | undefined>;
}

export async function createVartaOrder(payload: VartaOrderPayload): Promise<Order> {
  const res = await request<ApiResponse<Order>>("/varta/orders", { method: "POST", body: JSON.stringify(payload) });
  trackConversion("reserve", { category: "VARTA", value: res.data?.total, currency: "UGX", transactionId: res.data?.reference, email: payload.customer_email, phone: payload.customer_phone });
  return res.data;
}

/* ─── Reviews ───────────────────────────────────────────────────────────── */

export interface PublicReviews { count: number; average: number | null; reviews: { rating: number; comment: string | null; name: string; town: string | null; date: string }[] }

/** Approved reviews for a product; empty until at least 5 are approved. */
export async function getReviews(product: "FET" | "VARTA"): Promise<PublicReviews> {
  try {
    const res = await fetch(`${API_BASE_URL}/reviews?product=${product}`, { headers: { Accept: "application/json" }, next: { revalidate: 600 } });
    if (!res.ok) return { count: 0, average: null, reviews: [] };
    return (await res.json()) as PublicReviews;
  } catch {
    return { count: 0, average: null, reviews: [] };
  }
}

export async function submitReview(reference: string, body: { email: string; rating: number; comment?: string; display_name: string; town?: string; consent: boolean }): Promise<string> {
  const res = await request<{ message?: string }>(`/orders/${reference}/review`, { method: "POST", body: JSON.stringify(body) });
  return res.message ?? "Thank you.";
}
