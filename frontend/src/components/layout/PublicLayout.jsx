import { useEffect, useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import Header from './Header'

// <main> is the part that scrolls (only with a mouse or touchpad, see .site-frame in index.css)
const scrolls = (main) => getComputedStyle(main).overflowY === 'auto'

// How far <main> was scrolled on each visited page (by history entry), so Back and Forward return to the
// same spot. The browser does that by itself only when the page itself scrolls.
const positions = new Map()

// Wraps the customer pages with the shared header and the soft page background.
// On /shop it also adds "shop-page" (scopes shop.css) and the Shop's gradient background,
// The header stays at the top while scrolling on every page (it used to only on /shop).
// With a mouse or touchpad, the page scrolls in <main> under the header (site-frame in index.css), so the
// scrollbar starts under the header. data-scroll-lock: pop-ups freeze it (useBodyScrollLock).
export default function PublicLayout() {
  const { pathname, key } = useLocation()
  const navigationType = useNavigationType()
  const isShop = pathname === '/shop'
  const frameRef = useRef(null)
  const mainRef = useRef(null)
  const keyRef = useRef(key)

  // Remember the scroll spot of the page on screen
  useLayoutEffect(() => {
    keyRef.current = key
  }, [key])
  useEffect(() => {
    const main = mainRef.current
    if (!main) return
    const save = () => positions.set(keyRef.current, main.scrollTop)
    main.addEventListener('scroll', save, { passive: true })
    return () => main.removeEventListener('scroll', save)
  }, [])

  // Back or Forward: go back to that spot. The Shop loads its products first, so keep trying for a moment
  // until the page is long enough.
  useEffect(() => {
    const main = mainRef.current
    if (!main || !scrolls(main) || navigationType !== 'POP' || !positions.has(key)) return
    const target = positions.get(key)
    const until = Date.now() + 1500
    let frame
    const restore = () => {
      main.scrollTop = target
      if (Math.abs(main.scrollTop - target) > 1 && Date.now() < until) frame = requestAnimationFrame(restore)
    }
    frame = requestAnimationFrame(restore)
    return () => cancelAnimationFrame(frame)
  }, [key, navigationType])

  // The keyboard (Page Down, Space, arrows, Home, End) scrolls the focused area. When nothing is focused
  // yet (a page just opened), <main> takes the focus, so the keys scroll the page straight away like before.
  useEffect(() => {
    const main = mainRef.current
    if (main && scrolls(main) && document.activeElement === document.body) main.focus({ preventScroll: true })
  }, [pathname])

  // The mouse wheel over the header scrolls the page too, like before (the header is outside <main>).
  // Not while a pop-up has frozen the page, inside a list of its own (the profile menu), or when zooming.
  useEffect(() => {
    const frame = frameRef.current
    const main = mainRef.current
    if (!frame || !main) return
    const onWheel = (e) => {
      if (e.ctrlKey || !scrolls(main) || main.contains(e.target)) return
      if (e.target.closest?.('.overflow-y-auto, .overflow-auto')) return
      const step = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? main.clientHeight : 1
      main.scrollBy({ top: e.deltaY * step })
    }
    frame.addEventListener('wheel', onWheel, { passive: true })
    return () => frame.removeEventListener('wheel', onWheel)
  }, [])

  return (
    <div ref={frameRef} className={`site-bg site-frame${isShop ? ' shop-page jewelry-gradient min-h-screen' : ''}`}>
      <Header sticky />
      <main ref={mainRef} data-scroll-lock tabIndex={-1} className="site-scroll outline-none">
        <Outlet />
      </main>
    </div>
  )
}
