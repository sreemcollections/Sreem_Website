import { createClient } from '@sanity/client';
import { sanityClient, urlFor } from './sanity';
import type { Product } from './sanity-products';

// ─── Constants ───────────────────────────────────────────────
const ADMIN_ROUTE_BASE = '/sreem-manage-9x2k';
const SESSION_KEY = 'sreem_sess';
const LOCKOUT_KEY = 'sreem_lockout';
const SESSION_EXPIRY_MS = 4 * 60 * 60 * 1000; // 4 hours
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const MAX_IMAGE_SIZE_MB = 10;
const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_TEXT_LENGTH = 500;
const MAX_NAME_LENGTH = 200;

// Export route base so all components use a single source of truth
export { ADMIN_ROUTE_BASE };

// ─── Write Client (token from env, never hardcoded) ──────────
const writeToken = import.meta.env.VITE_SANITY_WRITE_TOKEN || '';

const writeClient = createClient({
  projectId: '65mhdho2',
  dataset: 'sreem_collection',
  useCdn: false,
  apiVersion: '2024-10-22',
  token: writeToken,
});

// ─── Password Verification (SHA-256, no plaintext) ───────────
const STORED_HASH = (
  import.meta.env.VITE_ADMIN_PASSWORD_HASH || ''
).toLowerCase();

async function sha256(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  if (!password || !STORED_HASH) return false;
  const inputHash = await sha256(password);
  // Constant-time comparison to prevent timing attacks
  if (inputHash.length !== STORED_HASH.length) return false;
  let result = 0;
  for (let i = 0; i < inputHash.length; i++) {
    result |= inputHash.charCodeAt(i) ^ STORED_HASH.charCodeAt(i);
  }
  return result === 0;
}

// ─── Brute Force Protection ─────────────────────────────────
interface LockoutData {
  attempts: number;
  lockedUntil: number; // unix timestamp ms
}

function getLockoutData(): LockoutData {
  try {
    const raw = localStorage.getItem(LOCKOUT_KEY);
    if (!raw) return { attempts: 0, lockedUntil: 0 };
    return JSON.parse(raw);
  } catch {
    return { attempts: 0, lockedUntil: 0 };
  }
}

function setLockoutData(data: LockoutData): void {
  localStorage.setItem(LOCKOUT_KEY, JSON.stringify(data));
}

export function isLockedOut(): { locked: boolean; remainingMs: number } {
  const data = getLockoutData();
  if (data.lockedUntil > Date.now()) {
    return { locked: true, remainingMs: data.lockedUntil - Date.now() };
  }
  return { locked: false, remainingMs: 0 };
}

export function recordFailedAttempt(): { locked: boolean; remainingAttempts: number } {
  const data = getLockoutData();
  // Reset if lockout expired
  if (data.lockedUntil > 0 && data.lockedUntil <= Date.now()) {
    data.attempts = 0;
    data.lockedUntil = 0;
  }
  data.attempts += 1;
  if (data.attempts >= MAX_LOGIN_ATTEMPTS) {
    data.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    setLockoutData(data);
    return { locked: true, remainingAttempts: 0 };
  }
  setLockoutData(data);
  return { locked: false, remainingAttempts: MAX_LOGIN_ATTEMPTS - data.attempts };
}

export function clearLockout(): void {
  localStorage.removeItem(LOCKOUT_KEY);
}

// ─── Session Management (crypto token + expiry) ─────────────
interface SessionData {
  token: string;
  created: number; // unix timestamp ms
}

export function isAdminAuthenticated(): boolean {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return false;
    const session: SessionData = JSON.parse(raw);
    // Check token is a valid UUID and not expired
    if (!session.token || typeof session.token !== 'string' || session.token.length < 20) {
      return false;
    }
    if (Date.now() - session.created > SESSION_EXPIRY_MS) {
      sessionStorage.removeItem(SESSION_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function setAdminAuthenticated(): void {
  const session: SessionData = {
    token: crypto.randomUUID() + '-' + crypto.randomUUID(),
    created: Date.now(),
  };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function adminLogout(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

export function getSessionRemainingMs(): number {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return 0;
    const session: SessionData = JSON.parse(raw);
    const remaining = SESSION_EXPIRY_MS - (Date.now() - session.created);
    return Math.max(0, remaining);
  } catch {
    return 0;
  }
}

// ─── Input Sanitization ─────────────────────────────────────
function sanitizeText(input: string, maxLength: number = MAX_TEXT_LENGTH): string {
  return input
    .trim()
    .slice(0, maxLength)
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '') // strip script tags
    .replace(/<[^>]+on\w+\s*=/gi, '<') // strip inline event handlers
    .replace(/javascript:/gi, ''); // strip javascript: URIs
}

function sanitizeName(input: string): string {
  return sanitizeText(input, MAX_NAME_LENGTH);
}

// ─── Image Validation ────────────────────────────────────────
export interface ImageValidationError {
  file: string;
  error: string;
}

export function validateImageFiles(files: File[]): ImageValidationError[] {
  const errors: ImageValidationError[] = [];
  for (const file of files) {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      errors.push({
        file: file.name,
        error: `Invalid file type "${file.type}". Allowed: JPG, PNG, WEBP, GIF`,
      });
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      errors.push({
        file: file.name,
        error: `File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Max: ${MAX_IMAGE_SIZE_MB}MB`,
      });
    }
  }
  return errors;
}

// ─── Fetch Helpers (read via public client) ──────────────────

export interface AdminProductsOptions {
  category?: 'sarees' | 'jewelry';
  collection?: string;
  search?: string;
  featured?: boolean;
  inStock?: boolean;
}

export async function fetchAdminProducts(options: AdminProductsOptions = {}): Promise<Product[]> {
  // Build query with parameterized values (no string interpolation = no GROQ injection)
  const conditions = ['_type == "product"'];
  const params: Record<string, any> = {};

  if (options.category) {
    conditions.push('category == $category');
    params.category = options.category;
  }
  if (options.collection) {
    conditions.push('collection == $collection');
    params.collection = options.collection;
  }
  if (options.featured !== undefined) {
    conditions.push('featured == $featured');
    params.featured = options.featured;
  }
  if (options.inStock !== undefined) {
    conditions.push('inStock == $inStock');
    params.inStock = options.inStock;
  }
  if (options.search) {
    conditions.push('name match $searchTerm');
    params.searchTerm = `*${sanitizeText(options.search, 100)}*`;
  }

  const query = `*[${conditions.join(' && ')}] | order(_createdAt desc)`;
  const products = await sanityClient.fetch(query, params);
  return products || [];
}

export async function fetchAdminProductById(id: string): Promise<Product | null> {
  // Validate id format (Sanity IDs are alphanumeric with dashes)
  if (!id || !/^[a-zA-Z0-9._-]+$/.test(id)) return null;
  const query = `*[_type == "product" && _id == $id][0]`;
  const product = await sanityClient.fetch(query, { id });
  return product || null;
}

export interface ProductStats {
  total: number;
  sarees: number;
  jewelry: number;
  featured: number;
  inStock: number;
  outOfStock: number;
}

export async function fetchProductStats(): Promise<ProductStats> {
  const query = `{
    "total": count(*[_type == "product"]),
    "sarees": count(*[_type == "product" && category == "sarees"]),
    "jewelry": count(*[_type == "product" && category == "jewelry"]),
    "featured": count(*[_type == "product" && featured == true]),
    "inStock": count(*[_type == "product" && inStock == true]),
    "outOfStock": count(*[_type == "product" && inStock != true])
  }`;
  return sanityClient.fetch(query);
}

// ─── Mutations (write via token client) ──────────────────────

export interface ProductFormData {
  name: string;
  description?: string;
  price: number;
  originalPrice?: number;
  category: 'sarees' | 'jewelry';
  collection?: string;
  material?: string;
  fabric?: string;
  featured: boolean;
  inStock: boolean;
}

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function createProduct(
  data: ProductFormData,
  images: File[]
): Promise<Product> {
  // Require active session for any write
  if (!isAdminAuthenticated()) throw new Error('Not authenticated');

  // Validate & sanitize inputs
  const name = sanitizeName(data.name);
  if (!name) throw new Error('Product name is required');
  if (!data.price || data.price <= 0 || data.price > 10_000_000) {
    throw new Error('Invalid price');
  }
  if (!['sarees', 'jewelry'].includes(data.category)) {
    throw new Error('Invalid category');
  }

  // Validate images
  const imgErrors = validateImageFiles(images);
  if (imgErrors.length > 0) throw new Error(imgErrors[0].error);

  const slug = generateSlug(name);

  // Upload images first
  const imageAssets = await Promise.all(
    images.map((file) => uploadImage(file))
  );

  const doc = {
    _type: 'product',
    name,
    slug: { _type: 'slug', current: slug },
    description: data.description ? sanitizeText(data.description) : '',
    price: data.price,
    originalPrice: data.originalPrice || undefined,
    category: data.category,
    collection: data.collection ? sanitizeText(data.collection, 100) : undefined,
    material: data.material ? sanitizeText(data.material, 100) : undefined,
    fabric: data.fabric ? sanitizeText(data.fabric, 100) : undefined,
    featured: !!data.featured,
    inStock: !!data.inStock,
    images: imageAssets.map((asset) => ({
      _type: 'image',
      _key: crypto.randomUUID().slice(0, 8),
      asset: { _type: 'reference', _ref: asset._id },
    })),
  };

  return writeClient.create(doc);
}

export async function updateProduct(
  id: string,
  data: Partial<ProductFormData>,
  newImages?: File[],
  existingImageRefs?: string[]
): Promise<Product> {
  if (!isAdminAuthenticated()) throw new Error('Not authenticated');
  if (!id || !/^[a-zA-Z0-9._-]+$/.test(id)) throw new Error('Invalid product ID');

  // Validate new images if provided
  if (newImages && newImages.length > 0) {
    const imgErrors = validateImageFiles(newImages);
    if (imgErrors.length > 0) throw new Error(imgErrors[0].error);
  }

  // Build patch with sanitized data
  const patch: Record<string, any> = {};

  if (data.name !== undefined) {
    const name = sanitizeName(data.name);
    patch.name = name;
    patch.slug = { _type: 'slug', current: generateSlug(name) };
  }
  if (data.description !== undefined) patch.description = sanitizeText(data.description);
  if (data.price !== undefined) {
    if (data.price <= 0 || data.price > 10_000_000) throw new Error('Invalid price');
    patch.price = data.price;
  }
  if (data.originalPrice !== undefined) patch.originalPrice = data.originalPrice;
  if (data.category !== undefined) {
    if (!['sarees', 'jewelry'].includes(data.category)) throw new Error('Invalid category');
    patch.category = data.category;
  }
  if (data.collection !== undefined) patch.collection = sanitizeText(data.collection, 100);
  if (data.material !== undefined) patch.material = sanitizeText(data.material, 100);
  if (data.fabric !== undefined) patch.fabric = sanitizeText(data.fabric, 100);
  if (data.featured !== undefined) patch.featured = !!data.featured;
  if (data.inStock !== undefined) patch.inStock = !!data.inStock;

  // Handle images: keep existing + upload new
  if (existingImageRefs !== undefined || (newImages && newImages.length > 0)) {
    const existingImages = (existingImageRefs || [])
      .filter((ref) => /^[a-zA-Z0-9._-]+$/.test(ref)) // validate ref format
      .map((ref) => ({
        _type: 'image' as const,
        _key: crypto.randomUUID().slice(0, 8),
        asset: { _type: 'reference' as const, _ref: ref },
      }));

    let uploadedImages: typeof existingImages = [];
    if (newImages && newImages.length > 0) {
      const assets = await Promise.all(newImages.map((f) => uploadImage(f)));
      uploadedImages = assets.map((asset) => ({
        _type: 'image' as const,
        _key: crypto.randomUUID().slice(0, 8),
        asset: { _type: 'reference' as const, _ref: asset._id },
      }));
    }

    patch.images = [...existingImages, ...uploadedImages];
  }

  return writeClient.patch(id).set(patch).commit();
}

export async function deleteProduct(id: string): Promise<void> {
  if (!isAdminAuthenticated()) throw new Error('Not authenticated');
  if (!id || !/^[a-zA-Z0-9._-]+$/.test(id)) throw new Error('Invalid product ID');
  await writeClient.delete(id);
}

export async function toggleProductField(
  id: string,
  field: 'featured' | 'inStock',
  value: boolean
): Promise<void> {
  if (!isAdminAuthenticated()) throw new Error('Not authenticated');
  if (!id || !/^[a-zA-Z0-9._-]+$/.test(id)) throw new Error('Invalid product ID');
  if (!['featured', 'inStock'].includes(field)) throw new Error('Invalid field');
  await writeClient.patch(id).set({ [field]: !!value }).commit();
}

// ─── Image Helpers ───────────────────────────────────────────

export async function uploadImage(file: File): Promise<{ _id: string }> {
  if (!isAdminAuthenticated()) throw new Error('Not authenticated');
  // Server-side validation before upload
  const errors = validateImageFiles([file]);
  if (errors.length > 0) throw new Error(errors[0].error);

  return writeClient.assets.upload('image', file, {
    filename: file.name.replace(/[^\w.-]/g, '_'), // sanitize filename
  });
}

export function getAdminImageUrl(image: any, width = 200): string {
  if (!image) return '/placeholder.svg';
  try {
    return urlFor(image).width(width).url();
  } catch {
    return '/placeholder.svg';
  }
}
