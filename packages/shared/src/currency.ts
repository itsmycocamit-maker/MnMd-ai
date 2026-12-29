import { z } from 'zod';

export const DEFAULT_CURRENCY = 'INR' as const;

export const SUPPORTED_CURRENCIES = ['INR', 'USD'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const supportedCurrencySchema = z.enum(SUPPORTED_CURRENCIES);

/**
 * Formats an integer amount in paise (minor unit: 100 paise = ₹1) using Indian grouping.
 * Always stores money as integer minor units to avoid floating-point rounding bugs.
 */
export function formatINRFromPaise(
  amountPaise: number,
  options?: { readonly showDecimals?: boolean },
): string {
  if (!Number.isSafeInteger(amountPaise)) {
    throw new RangeError('amountPaise must be a safe integer');
  }
  const rupees = amountPaise / 100;
  const showDecimals = options?.showDecimals ?? amountPaise % 100 !== 0;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(rupees);
}

/**
 * Formats an INR amount in compact Indian numbering (K, L for lakh, Cr for crore).
 */
export function formatINRCompactFromPaise(amountPaise: number): string {
  if (!Number.isSafeInteger(amountPaise)) {
    throw new RangeError('amountPaise must be a safe integer');
  }
  const absRupees = Math.abs(amountPaise) / 100;
  const sign = amountPaise < 0 ? '-' : '';

  if (absRupees >= 10_000_000) {
    return `${sign}₹${trimTrailingZeros(absRupees / 10_000_000)} Cr`;
  }
  if (absRupees >= 100_000) {
    return `${sign}₹${trimTrailingZeros(absRupees / 100_000)} L`;
  }
  if (absRupees >= 1_000) {
    return `${sign}₹${trimTrailingZeros(absRupees / 1_000)}K`;
  }
  return formatINRFromPaise(amountPaise);
}

function trimTrailingZeros(value: number): string {
  return value
    .toFixed(2)
    .replace(/\.00$/, '')
    .replace(/(\.\d)0$/, '$1');
}

/**
 * Safely converts a rupee string or number (up to 2 decimals) into integer paise.
 */
export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees < 0) {
    throw new RangeError('rupees must be a finite non-negative number');
  }
  const paise = Math.round(rupees * 100);
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError('rupees exceeds safe integer range in paise');
  }
  return paise;
}

export function paiseToRupees(amountPaise: number): number {
  if (!Number.isSafeInteger(amountPaise)) {
    throw new RangeError('amountPaise must be a safe integer');
  }
  return amountPaise / 100;
}

export function formatRupeesInput(amountPaise: number | null | undefined): string {
  if (amountPaise === null || amountPaise === undefined) {
    return '';
  }
  const rupees = paiseToRupees(amountPaise);
  return amountPaise % 100 === 0 ? String(rupees) : rupees.toFixed(2);
}
