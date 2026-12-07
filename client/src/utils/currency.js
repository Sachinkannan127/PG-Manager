/**
 * Converts integer paise to Indian Rupee formatted string
 * e.g., 1200000 paise -> "₹12,000"
 */
export function formatCurrency(paise, showDecimals = false) {
  if (paise === null || paise === undefined || isNaN(paise)) return "₹0";
  const rupees = paise / 100.0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/**
 * Returns raw rupees float/integer from paise
 */
export function paiseToRupees(paise) {
  if (!paise) return 0;
  return paise / 100.0;
}

/**
 * Returns integer paise from rupees
 */
export function rupeesToPaise(rupees) {
  if (!rupees) return 0;
  return Math.round(parseFloat(rupees) * 100);
}

