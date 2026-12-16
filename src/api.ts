import { auth } from './firebase';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api';

async function authenticatedFetch(path: string, init?: RequestInit, expectedUid?: string) {
  const user = auth.currentUser;
  if (!user) throw new Error('You are not signed in');
  if (expectedUid && user.uid !== expectedUid) {
    throw new Error('Signed-in account changed');
  }
  const token = await user.getIdToken();
  if (expectedUid && auth.currentUser?.uid !== expectedUid) {
    throw new Error('Signed-in account changed');
  }
  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  });
}

async function request<T>(path: string, init?: RequestInit, expectedUid?: string): Promise<T> {
  const response = await authenticatedFetch(path, init, expectedUid);
  const payload = await response.json().catch(() => null);
  if (expectedUid && auth.currentUser?.uid !== expectedUid) {
    throw new Error('Signed-in account changed');
  }
  if (!response.ok || !payload || payload.success === false) {
    throw new Error(payload?.error ?? payload?.message ?? 'Request failed');
  }
  return payload.data as T;
}

export const resendSellerEmail = (orderId: string) =>
  request<{ sent: boolean; labelAttachmentStatus: string }>(`/admin/shipping-email-issues/${orderId}/resend`, { method: 'POST' });

export interface AdminOrder {
  id: string;
  productName: string;
  buyerId: string;
  sellerId: string;
  amount: number;
  currency: string;
  paymentStatus: string;
  status: string;
  shipmentStatus: string;
  sendcloudStatusMessage: string | null;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  email: string | null;
  name: string | null;
  createdAt: string | null;
}

export interface AdminProduct {
  id: string;
  name: string;
  sellerId: string;
  charityId: string;
  price: number;
  donation: number;
  status: string;
  moderationStatus: string | null;
  hasSales: boolean;
  updatedAt: string | null;
}

export interface AdminShipment {
  id: string;
  orderId: string;
  carrier: string | null;
  trackingNumber: string | null;
  status: string;
  sendcloudStatusMessage: string | null;
  qrStatus: string;
  labelAttachmentStatus: string;
  labelAttachmentError: string | null;
  labelUrl: string | null;
  updatedAt: string;
}

export interface AdminPage<T> {
  items: T[];
  hasMore: boolean;
  nextCursor: string | null;
  total: number;
}

const pageQuery = (cursor?: string, limit = 20) => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set('cursor', cursor);
  return `?${params.toString()}`;
};

export const getAdminOrders = (cursor?: string) => request<AdminPage<AdminOrder>>(`/admin/orders${pageQuery(cursor)}`);
export const getAdminUsers = (cursor?: string) => request<AdminPage<AdminUser>>(`/admin/users${pageQuery(cursor)}`);
export const getAdminProducts = (cursor?: string) => request<AdminPage<AdminProduct>>(`/admin/products${pageQuery(cursor)}`);
export const getAdminShipments = (cursor?: string, attention = false) => request<AdminPage<AdminShipment>>(`/admin/shipments${pageQuery(cursor)}${attention ? '&attention=true' : ''}`);

export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'rejected';
export interface Listing {
  state: 'live' | 'sold' | 'unlisted' | 'hidden' | 'deleted' | 'unavailable';
  name?: string;
  userId?: string;
  price?: number;
  description?: string;
  imageCount?: number;
  removedAt?: string;
}
export interface AdminReport {
  id: string;
  targetType: 'product' | 'charity' | 'user';
  targetId: string;
  reason: string;
  message?: string;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
  adminNote?: string;
  resolution?: 'removed_by_seller';
  resolvedAt?: string;
  purgeAt?: string;
  listing?: Listing;
}
const reportPath = (id: string) => '/admin/reports/' + encodeURIComponent(id);
export const getReports = (status: string, cursor: string | undefined, expectedUid: string) =>
  request<{ reports: AdminReport[]; nextCursor: string | null }>(
    '/admin/reports' + pageQuery(cursor, 15) + (status ? '&status=' + encodeURIComponent(status) : ''),
    { cache: 'no-store' },
    expectedUid,
  );
// The existing API returns { report }. Only the newer API includes listing
// context and an authenticated photo route.
export async function getReport(id: string, userId: string) {
  const detail = await request<{ report: AdminReport; listing?: Listing | null }>(
    reportPath(id),
    { cache: 'no-store' },
    userId,
  );
  if (detail.report?.id !== id) throw new Error('Unexpected report');
  return detail;
}

export async function getListingSummary(id: string, userId: string) {
  if (!/^[a-zA-Z0-9_-]{3,50}$/.test(id)) throw new Error('Invalid listing ID');
  const product = await request<Pick<Listing, 'name' | 'description' | 'price'>>(
    '/products/' + encodeURIComponent(id),
    { cache: 'no-store' },
    userId,
  );
  // Never load seller-supplied image URLs in the admin browser.
  return { name: product.name, description: product.description, price: product.price };
}

export const updateReport = (
  report: AdminReport,
  status: ReportStatus,
  note: string,
  expectedUid: string,
) =>
  request(
    reportPath(report.id) + '/status',
    {
      method: 'PATCH',
      body: JSON.stringify({ status, note, expected: { updatedAt: report.updatedAt } }),
    },
    expectedUid,
  );
export const hideListing = (id: string, expectedUid: string) =>
  request(
    '/admin/moderation/products/' + encodeURIComponent(id),
    {
      method: 'PATCH',
      body: JSON.stringify({ action: 'hide', reason: 'reported_listing' }),
    },
    expectedUid,
  );
export async function getPhoto(
  id: string,
  index: number,
  signal: AbortSignal,
  expectedUid: string,
) {
  const response = await authenticatedFetch(
    reportPath(id) + '/photos/' + index,
    { signal, cache: 'no-store' },
    expectedUid,
  );
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/'))
    throw new Error('Photo unavailable');
  return response.blob();
}
