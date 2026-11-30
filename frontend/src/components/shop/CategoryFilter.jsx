// The five category buttons above the products.
const FILTERS = [
  { value: 'all', label: 'All Items' },
  { value: 'ring', label: 'Rings' },
  { value: 'charm', label: 'Charms' },
  { value: 'bracelet', label: 'Bracelets' },
  { value: 'earring', label: 'Earrings' },
]

// Even, rounded pills of one height, centered under the search bar. Hover only changes the color, and only on
// devices that can hover (a tap on a phone does not leave it stuck).
const pillClass = 'shrink-0 whitespace-nowrap h-10 px-4 sm:px-5 rounded-full inter text-sm sm:text-[15px] font-medium border transition-colors duration-200'
const activeClass = `${pillClass} bg-[#22306a] border-[#22306a] text-white font-semibold shadow-[0_6px_16px_rgba(34,48,106,0.25)] [@media(hover:hover)]:hover:bg-[#1a2550]`
const inactiveClass = `${pillClass} bg-white/75 border-slate-300/70 text-gray-600 [@media(hover:hover)]:hover:bg-white [@media(hover:hover)]:hover:text-gray-800`

export default function CategoryFilter({ active, onChange }) {
  return (
    // Phones: one row you can swipe sideways (no wrapping into 3 rows). From 640px up: centered, wrapping if needed.
    <div
      className="no-scrollbar -mx-4 mt-5 sm:mt-7 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:gap-2.5 sm:overflow-visible sm:px-0 sm:pb-0"
      role="group"
      aria-label="Category"
    >
      {FILTERS.map((filter) => {
        const isActive = filter.value === active
        return (
          <button
            key={filter.value}
            type="button"
            className={isActive ? activeClass : inactiveClass}
            aria-pressed={isActive}
            onClick={() => onChange(filter.value)}
          >
            {filter.label}
          </button>
        )
      })}
    </div>
  )
}
