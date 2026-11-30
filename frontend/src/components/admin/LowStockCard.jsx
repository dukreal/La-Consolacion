import { AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LOW_STOCK_LIMIT, stockBadge } from '../../utils/stock'

const SHOWN = 5 // more than this: "+ N more" and the link to Inventory
const ucfirst = (s) => s.charAt(0).toUpperCase() + s.slice(1)

// Overview: premade products that are running out. Not shown at all when nothing is low.
export default function LowStockCard({ items }) {
  if (!items || items.length === 0) return null
  const more = items.length - SHOWN

  return (
    <section id="lowStock" aria-labelledby="lowStockTitle" className="bg-white/80 rounded-2xl shadow-lg border-l-4 border-amber-400 px-4 py-5 sm:p-6 mb-8">
      <div className="flex items-center justify-between gap-3 mb-1">
        <h2 id="lowStockTitle" className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-gray-800">
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-500" aria-hidden="true" />
          Low Stock
        </h2>
        <Link
          to="/admin/inventory?stock=low"
          className="text-sm sm:text-base text-blue-600 [@media(hover:hover)]:hover:underline font-medium whitespace-nowrap"
        >
          View in Inventory
        </Link>
      </div>
      <p className="text-sm text-gray-500 mb-1">Premade products with {LOW_STOCK_LIMIT} or fewer left</p>
      <ul className="divide-y divide-gray-100">
        {items.slice(0, SHOWN).map((p) => {
          const badge = stockBadge(p.stock)
          return (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-semibold text-[#22306a] truncate" title={p.name}>{p.name}</p>
                <p className="text-xs text-gray-500">{ucfirst(p.type)}</p>
              </div>
              <span className={`shrink-0 whitespace-nowrap px-2 py-0.5 rounded-md text-xs font-semibold ${badge.className}`}>{badge.text}</span>
            </li>
          )
        })}
      </ul>
      {more > 0 && (
        <p className="pt-2.5 border-t border-gray-100 text-sm text-gray-500">
          + {more} more in{' '}
          <Link to="/admin/inventory?stock=low" className="font-medium text-blue-600 [@media(hover:hover)]:hover:underline">
            Inventory
          </Link>
        </p>
      )}
    </section>
  )
}
