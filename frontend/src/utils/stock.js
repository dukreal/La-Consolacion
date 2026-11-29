// A premade product with this many or fewer left counts as low stock (Overview card and Inventory badges).
// Keep the same as LOW_STOCK_LIMIT in backend/api/admin/overview.php
export const LOW_STOCK_LIMIT = 3

export const isLowStock = (stock) => stock > 0 && stock <= LOW_STOCK_LIMIT

// "Out of stock", "Only 2 left" or "4 in stock", with the colors for each
export function stockBadge(stock) {
  if (stock <= 0) return { text: 'Out of stock', className: 'bg-red-50 text-red-700' }
  if (isLowStock(stock)) return { text: `Only ${stock} left`, className: 'bg-amber-50 text-amber-700' }
  return { text: `${stock} in stock`, className: 'bg-emerald-50 text-emerald-700' }
}
