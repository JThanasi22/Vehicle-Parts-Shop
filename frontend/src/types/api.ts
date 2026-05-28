export type Role = 'CUSTOMER' | 'OPERATOR' | 'ADMIN';

export interface User {
  id: number;
  email: string;
  role: Role;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface Profile {
  taxId: string | null;
  discountTier: { code: string; label: string; percent: number } | null;
  totalSpent: number;
  notes: string | null;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parentId: number | null;
}

export interface PartListItem {
  id: number;
  sku: string;
  name: string;
  basePrice: number;
  categoryId: number;
  inStock: boolean;
  totalQty: number;
}

export interface PartDetail extends PartListItem {
  description: string | null;
  brand: string | null;
  weightKg: number | null;
  compatibility: Array<{
    make: string;
    model: string;
    yearFrom: number | null;
    yearTo: number | null;
  }>;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Address {
  id: number;
  label: string | null;
  line1: string;
  line2: string | null;
  city: string;
  postalCode: string;
  countryCode: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
}

export interface Vehicle {
  id: number;
  make: string;
  model: string;
  year: number;
  vin: string | null;
  licensePlate: string | null;
}

export interface CartItem {
  partId: number;
  sku: string;
  name: string;
  unitPrice: number;
  quantity: number;
}

export interface ShippingQuote {
  distanceKm: number;
  zoneId: number;
  cost: number;
  carrier: string;
  subtotal: number;
  discount: { percent: number; amount: number };
  total: number;
}

export interface OrderItem {
  id: number;
  partId: number;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  part?: { sku: string; name: string };
}

export interface Order {
  id: number;
  reference: string;
  status: string;
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  shippingCost: number;
  total: number;
  createdAt: string;
  items?: OrderItem[];
  shipment?: {
    carrier: string;
    trackingNo: string | null;
    status: string;
  };
  payments?: Array<{ status: string; amount: number; provider?: string }>;
  invoice?: { number: string; pdfUrl: string };
}

export interface ServiceCenter {
  id: number;
  name: string;
  address: string | null;
  city: string | null;
  phone: string | null;
}

export interface ServiceType {
  id: number;
  code: string;
  name: string;
  defaultDurationMin: number;
}

export interface Appointment {
  id: number;
  scheduledAt: string;
  status: string;
  notes: string | null;
  serviceCenter?: ServiceCenter;
  serviceType?: ServiceType;
  vehicle?: Vehicle;
}

export interface AdminStats {
  ordersToday: number;
  revenueToday: number;
  lowStockCount: number;
  pendingShipments: number;
}

export interface AdminPart {
  id: number;
  sku: string;
  name: string;
  basePrice: number;
  categoryId: number;
  isActive: boolean;
}

export interface AdminUser {
  id: number;
  email: string;
  role: Role;
  firstName: string | null;
  lastName: string | null;
  isActive: boolean;
}

export interface ShippingZone {
  id: number;
  name: string;
  baseFee: number;
  perKmFee: number;
  maxKm: number | null;
}

export interface ApiKey {
  id: number;
  label: string;
  scopes: string[];
  isActive: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface ApiError {
  error: string;
  message: string;
  details: unknown[];
}
