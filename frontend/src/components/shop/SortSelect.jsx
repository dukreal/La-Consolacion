// On the right of the line above the products ("9 products ... Sort by"). Phones: just the menu.
export default function SortSelect({ value, onChange }) {
  return (
    <div className="flex items-center gap-2 shrink-0 ml-auto">
      <label htmlFor="sortSelect" className="inter text-gray-600 text-sm hidden sm:inline">
        Sort by
      </label>
      <select
        id="sortSelect"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Sort products"
        className="h-9 pl-3 pr-8 rounded-lg bg-white/80 border border-slate-200 text-gray-700 inter text-sm focus:outline-none focus:ring-2 focus:ring-[#2474b6]/40"
      >
        <option value="featured">Featured</option>
        <option value="price-low">Price: Low to High</option>
        <option value="price-high">Price: High to Low</option>
        <option value="newest">Newest</option>
        <option value="name-asc">Name: A to Z</option>
        <option value="name-desc">Name: Z to A</option>
      </select>
    </div>
  )
}
