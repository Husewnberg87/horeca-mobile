import type { TFunction } from 'i18next';

// Two keys rather than i18next plurals, which need Intl.PluralRules on the phone.
export const productCount = (t: TFunction, n: number) => t(n === 1 ? 'suppliers.oneProduct' : 'suppliers.products', { n });
