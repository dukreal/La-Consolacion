import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import CartPanel from '../../components/cart/CartPanel'
import LoadingOverlay from '../../components/common/LoadingOverlay'
import CategoryFilter from '../../components/shop/CategoryFilter'
import ProductCard from '../../components/shop/ProductCard'
import ProductModal from '../../components/shop/ProductModal'
import ProfileIncompleteModal from '../../components/shop/ProfileIncompleteModal'
import ShopSearch from '../../components/shop/ShopSearch'
import SiteDialog from '../../components/common/SiteDialog'
import SortSelect from '../../components/shop/SortSelect'
import { useCheckout } from '../../hooks/useCheckout'
import { useOpenFromUrl } from '../../hooks/useOpenFromUrl'
import { getProducts } from '../../services/productService'

// Names used in the "No ... Found" message
const CATEGORY_NAMES = { ring: 'Rings', bracelet: 'Bracelets', earring: 'Earrings', charm: 'Charms' }

// Does a product match what was typed in the search bar? Every word must appear somewhere in its name, type,
// material or description ("gold ring" finds a ring made of gold). Capitals do not matter.
function matchesSearch(product, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const text = [product.name, product.type, product.material, product.description].join(' ').toLowerCase()
  return words.every((word) => text.includes(word))
}

// 'featured' and 'newest' keep the order PHP sent (newest first).
function sortProducts(list, sort) {
  const sorted = [...list]
  if (sort === 'price-low') sorted.sort((a, b) => a.price - b.price)
  if (sort === 'price-high') sorted.sort((a, b) => b.price - a.price)
  if (sort === 'name-asc') sorted.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
  if (sort === 'name-desc') sorted.sort((a, b) => b.name.toLowerCase().localeCompare(a.name.toLowerCase()))
  return sorted
}

export default function Shop() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [activeFilter, setActiveFilter] = useState('all') // the highlighted button
  const [shownFilter, setShownFilter] = useState('all') // the category whose cards are on screen
  const [sort, setSort] = useState('featured')
  const [leaving, setLeaving] = useState(false) // cards are sliding out
  const [run, setRun] = useState(0) // changes to replay the slide-in animation
  const [cardAnimation, setCardAnimation] = useState({ name: 'card-enter', delay: 40 })
  const [lockHeight, setLockHeight] = useState(0) // keeps the grid's height while cards swap, so the page does not jump
  const [selected, setSelected] = useState(null) // the product shown in the modal
  const [cartOpen, setCartOpen] = useState(false)
  // What is typed in the search bar. It is kept in the address (/shop?q=pearl), so refreshing, going back or
  // sharing the link keeps the search.
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get('q') ?? '')
  const navigate = useNavigate()
  const filterTimer = useRef(null)
  const releaseTimer = useRef(null)
  const gridRef = useRef(null)

  // Load the products once
  useEffect(() => {
    let cancelled = false
    getProducts()
      .then((list) => {
        if (!cancelled) setProducts(list)
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => () => {
    clearTimeout(filterTimer.current)
    clearTimeout(releaseTimer.current)
  }, [])

  // The header's "My Cart" link opens the panel through ?openCart=true
  const openCart = useCallback(() => setCartOpen(true), [])
  const closeCart = useCallback(() => setCartOpen(false), [])
  const closeProduct = useCallback(() => setSelected(null), [])
  // After Add to Cart: close the product pop-up and slide the cart in, so only the cart is showing
  const showCartAfterAdd = useCallback(() => {
    setSelected(null)
    setCartOpen(true)
  }, [])
  useOpenFromUrl('openCart', openCart)

  // Old "Order History" links (?openOrderHistory=true) go to My Account, where the order history is now
  const [searchParams, setSearchParams] = useSearchParams()
  const oldOrdersLink = searchParams.get('openOrderHistory') === 'true'
  useEffect(() => {
    if (oldOrdersLink) navigate('/profile?tab=orders', { replace: true })
  }, [oldOrdersLink, navigate])

  // Buy Now and Proceed to Checkout
  const checkout = useCheckout({ onCartClose: closeCart })

  // Changing the category: the cards fade out, then the matching ones fade in with a small rise.
  // The grid keeps its height during the swap and then eases to the new height (no jumping).
  const handleFilter = (filter) => {
    if (filter === activeFilter) return
    setActiveFilter(filter)
    setSort('featured') // the old page reset the sort whenever a filter was chosen
    setLockHeight(gridRef.current?.offsetHeight ?? 0)
    setLeaving(true)
    clearTimeout(filterTimer.current)
    clearTimeout(releaseTimer.current)
    filterTimer.current = setTimeout(() => {
      setShownFilter(filter)
      setLeaving(false)
      setCardAnimation({ name: 'card-enter', delay: 40 })
      setRun((n) => n + 1)
      releaseTimer.current = setTimeout(() => setLockHeight(0), 450)
    }, 200)
  }

  const handleSearch = (value) => {
    setSearch(value)
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params)
        if (value.trim()) next.set('q', value)
        else next.delete('q')
        return next
      },
      { replace: true },
    )
  }
  const clearSearch = () => handleSearch('')

  const handleSort = (value) => {
    setSort(value)
    setCardAnimation({ name: 'card-enter', delay: 30 })
    setRun((n) => n + 1)
  }

  const query = search.trim()
  const matching = products.filter(
    (product) => (shownFilter === 'all' || product.type.toLowerCase() === shownFilter) && matchesSearch(product, query),
  )
  const visible = sortProducts(matching, sort)
  const noResults = !loading && !leaving && (shownFilter !== 'all' || query !== '') && visible.length === 0
  const noun = visible.length === 1 ? 'product' : 'products'

  return (
    <>
      {/* Header Section */}
      <div className="relative z-10 pt-8 pb-5 sm:pt-16 sm:pb-9 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Title and Description */}
          <div className="text-center">
            <h1 className="playfair text-3xl sm:text-5xl md:text-6xl font-bold mb-2 sm:mb-6 leading-tight" style={{ color: '#22306a' }}>
              Luxury Jewelry
            </h1>
            <p className="inter text-sm sm:text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
              Discover our exquisite collection of handcrafted jewelry pieces, each telling a unique story of
              elegance and sophistication.
            </p>
          </div>

          {/* Search, then the categories, centered under the title */}
          <ShopSearch value={search} onChange={handleSearch} />
          <CategoryFilter active={activeFilter} onChange={handleFilter} />
        </div>
      </div>

      {/* Products Grid */}
      <div className="max-w-7xl mx-auto px-6 pb-20">
        {loadError && <p className="inter text-center text-red-600 pb-10">{loadError}</p>}

        {/* How many products are shown (and for which search), with Sort by on the right */}
        {!loading && !loadError && (
          <div id="shopToolbar" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-5 sm:mb-6 pb-3 border-b border-slate-200/70">
            <p className="inter text-sm text-gray-600 min-w-0" aria-live="polite">
              {query ? (
                <>
                  Showing <b>{visible.length}</b> {noun} for “{query}”{' '}
                  <span className="whitespace-nowrap">
                    {/* The dot only from 640px: on phones "Clear search" often starts a new line, and a dot there looks stray */}
                    <span className="hidden sm:inline" aria-hidden="true">· </span>
                    <button
                      type="button"
                      onClick={clearSearch}
                      className="font-semibold text-[#2474b6] [@media(hover:hover)]:hover:text-[#1a2550]"
                    >
                      Clear search
                    </button>
                  </span>
                </>
              ) : (
                <>
                  <b>{visible.length}</b> {noun}
                </>
              )}
            </p>
            <SortSelect value={sort} onChange={handleSort} />
          </div>
        )}

        {!noResults && (
          <div
            // 2 cards across on phones and small tablets, 3 on iPad Pro and laptops, 4 on wide screens.
            // content-start: rows keep their own height, so a lone card is not stretched to fill the grid
            className="grid content-start grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-6 md:gap-8 lg:gap-10"
            id="productsGrid"
            ref={gridRef}
            // Lock instantly; only the release to the new height is animated
            style={{ minHeight: lockHeight, transition: lockHeight ? 'none' : 'min-height 0.4s ease' }}
          >
            {visible.map((product, index) => (
              <ProductCard
                key={`${run}-${product.id}`}
                product={product}
                animation={leaving ? 'card-leave' : cardAnimation.name}
                delay={leaving ? 0 : Math.min(index, 8) * cardAnimation.delay} // stagger, but never more than 8 steps
                onOpen={setSelected}
              />
            ))}
          </div>
        )}

        {/* No Products for Filter Message */}
        {noResults && (
          <div id="noFilterProducts" className="text-center pt-2 pb-20 animate-fade-in">
            <div className="relative max-w-md mx-auto">
              <div className="w-16 h-16 mx-auto mb-6 bg-gradient-to-br from-white to-gray-50 rounded-full flex items-center justify-center luxury-shadow border border-white/50">
                <i className="bx bx-search-alt text-2xl text-blue-600"></i>
              </div>
              {query ? (
                <>
                  <h3 className="playfair text-2xl font-semibold text-gray-700 mb-2">No products match “{query}”</h3>
                  <p className="inter text-gray-500 mb-5">
                    {shownFilter === 'all' ? 'Try another word, like ring, gold or pearl.' : 'Try another word, or look in All Items.'}
                  </p>
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="inter px-5 py-2.5 rounded-xl border border-[#22306a] text-[#22306a] font-semibold [@media(hover:hover)]:hover:bg-[#22306a]/5"
                  >
                    Clear search
                  </button>
                </>
              ) : (
                <h3 className="playfair text-2xl font-semibold text-gray-700 mb-4">
                  No <span id="filterCategoryName">{CATEGORY_NAMES[shownFilter] || 'Items'}</span> Found
                </h3>
              )}
            </div>
          </div>
        )}
      </div>

      {/* The cart panel comes before the modal, so a product opened from the page sits above it */}
      <CartPanel open={cartOpen} onClose={closeCart} onCheckout={checkout.checkoutCart} />

      {selected && (
        <ProductModal
          product={selected}
          onClose={closeProduct}
          onAddedToCart={showCartAfterAdd}
          onBuyNow={checkout.buyNow}
        />
      )}

      {checkout.profileModalOpen && (
        <ProfileIncompleteModal onClose={checkout.closeProfileModal} onUpdateProfile={checkout.goToProfile} />
      )}
      {checkout.checkoutError && (
        <SiteDialog
          title="Couldn't continue to checkout"
          message="We couldn't check your profile. Please check your connection and try again."
          onClose={checkout.closeCheckoutError}
        />
      )}

      {checkout.loading && <LoadingOverlay />}
    </>
  )
}
