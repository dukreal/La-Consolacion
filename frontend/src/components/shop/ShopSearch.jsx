// The search bar under the Shop title. The cards update as the customer types (Shop.jsx filters the products it
// already loaded). The ✕ clears it.
export default function ShopSearch({ value, onChange }) {
  return (
    <div className="relative max-w-xl mx-auto mt-6 sm:mt-8" role="search">
      <label htmlFor="shopSearch" className="sr-only">
        Search products
      </label>
      <i className="bx bx-search absolute left-5 top-1/2 -translate-y-1/2 text-xl text-gray-400 pointer-events-none" aria-hidden="true"></i>
      <input
        id="shopSearch"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search rings, pearls, gold…"
        autoComplete="off"
        maxLength={60}
        className="inter w-full h-14 pl-[3.25rem] pr-12 rounded-full bg-white border border-gray-200 shadow-lg text-base text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#2474b6] focus:ring-4 focus:ring-[#2474b6]/15 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-gray-400 [@media(hover:hover)]:hover:text-gray-700 [@media(hover:hover)]:hover:bg-gray-100"
        >
          <i className="bx bx-x text-2xl" aria-hidden="true"></i>
        </button>
      )}
    </div>
  )
}
