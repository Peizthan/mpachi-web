export const resolveGuidePrice = (
  priceAmount: number | null,
  legacyPriceCents: number | null,
  currency: string,
): number | null => {
  if (priceAmount !== null && Number.isFinite(priceAmount) && priceAmount > 0) {
    return priceAmount;
  }

  if (currency.toUpperCase() === 'USD' && legacyPriceCents !== null && legacyPriceCents > 0) {
    return legacyPriceCents / 100;
  }

  return null;
};

export const formatCurrencyAmount = (amount: number, currency: string): string => {
  const code = currency.toUpperCase();
  try {
    return new Intl.NumberFormat('es-PY', { style: 'currency', currency: code }).format(amount);
  } catch {
    return `${amount.toLocaleString('es-PY')} ${code}`;
  }
};
