import { Order } from '../types';

/**
 * Strips non-digit characters and normalizes Sri Lankan mobile prefixes
 * so 0771234567, 771234567, +94771234567, and 94771234567 all match each other.
 */
export function normalizePhoneDigits(value: string): string {
  const digits = (value || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0094') && digits.length >= 13) return '0' + digits.slice(4);
  if (digits.startsWith('940') && digits.length >= 12) return '0' + digits.slice(3);
  if (digits.startsWith('94') && digits.length >= 11) return '0' + digits.slice(2);
  if (digits.length === 9 && /^[1-9]/.test(digits)) return '0' + digits;
  return digits;
}

/**
 * Checks whether an order matches a search query by phone number (full or partial,
 * any Sri Lankan format), customer name, or bill/barcode number.
 */
export function matchesOrderQuery(order: Order, rawQuery: string): boolean {
  const query = (rawQuery || '').trim();
  if (!query) return true;

  const lowerQuery = query.toLowerCase();
  const queryDigits = query.replace(/[^0-9]/g, '');
  const normalizedQueryPhone = normalizePhoneDigits(query);
  const queryWithoutLeadingZero = normalizedQueryPhone.replace(/^0+/, '');

  const rawPhones = [
    order.customer_mobile || '',
    (order as any).supervisor_data?.order_details?.customer?.telephone || '',
    (order as any).supervisor_data?.customer?.telephone || ''
  ].filter(Boolean);

  // 1. Phone number match (handles spaces, hyphens, +94, 94, leading 0, or partial digits)
  if (queryDigits.length > 0) {
    for (const rawPhone of rawPhones) {
      const phoneDigits = rawPhone.replace(/[^0-9]/g, '');
      const normalizedPhone = normalizePhoneDigits(rawPhone);
      const phoneWithoutLeadingZero = normalizedPhone.replace(/^0+/, '');

      if (
        phoneDigits.includes(queryDigits) ||
        (normalizedQueryPhone && normalizedPhone.includes(normalizedQueryPhone)) ||
        (queryWithoutLeadingZero.length >= 3 && phoneWithoutLeadingZero.includes(queryWithoutLeadingZero))
      ) {
        return true;
      }
    }
  }

  // 2. Customer name match
  const customerName = (
    order.customer_name ||
    (order as any).supervisor_data?.order_details?.customer?.name ||
    ''
  ).toLowerCase();
  if (customerName.includes(lowerQuery)) return true;

  // 3. Barcode / Bill number match
  const barcode = (order.barcode_id || '').toLowerCase();
  const cleanBarcode = barcode.replace(/^wb-?/i, '');
  const cleanQueryBarcode = lowerQuery.replace(/^wb-?/i, '');
  if (barcode.includes(lowerQuery) || (cleanQueryBarcode && cleanBarcode.includes(cleanQueryBarcode))) {
    return true;
  }

  return false;
}
