import { multiplyDecimals } from '@api/contracts/types/decimal';
import type { Amount } from '../models/portfolio.model';

/**
 * The exact conversions a column's total may make (task 250.2; `architecture.md` §12.5.6's task-250 row (6)): mass to
 * tonnes and area to hectares, the two families the standard admits two units of. Each is a power of ten, so a
 * converted figure is exact. Every other unit — a currency above all — stays as reported and is totalled on its own.
 */
const EXACT: Readonly<Record<string, { readonly to: string; readonly factor: string }>> = {
  kg: { to: 't', factor: '0.001' },
  sqkm: { to: 'ha', factor: '100' },
};

/** An amount in the unit its column totals in: converted where the conversion is exact, as reported otherwise. */
export const inColumnUnit = (amount: Amount): Amount => {
  const conversion = amount.unit === null ? undefined : EXACT[amount.unit];
  return conversion === undefined ? amount : { value: multiplyDecimals(amount.value, conversion.factor), unit: conversion.to };
};
