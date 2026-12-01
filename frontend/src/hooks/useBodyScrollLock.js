import { useEffect } from 'react'

// Stops the page behind a panel or modal from scrolling, and puts things back when it closes.
// It remembers the previous values, so a modal opened on top of a panel does not unlock the page.
//
// Hiding the page's scrollbar makes the page about 15px wider, so everything behind the modal
// jumped sideways. The lost scrollbar width is added back as padding, so nothing moves.
//
// The admin pages, and Home and Shop with a mouse or touchpad, do not scroll the page itself but their content
// area (<main data-scroll-lock> in AdminLayout and PublicLayout), so that is frozen too; otherwise a scroll outside the pop-up moved the list behind it. That area keeps its
// scrollbar's space (scrollbar-gutter: stable), so nothing moves sideways there either.
export function useBodyScrollLock(active = true) {
  useEffect(() => {
    if (!active) return
    const { body } = document
    const previous = { overflow: body.style.overflow, paddingRight: body.style.paddingRight }
    if (previous.overflow !== 'hidden') {
      const scrollbar = window.innerWidth - document.documentElement.clientWidth
      if (scrollbar > 0) {
        const current = parseFloat(getComputedStyle(body).paddingRight) || 0
        body.style.paddingRight = `${current + scrollbar}px`
      }
      body.style.overflow = 'hidden'
    }
    // Only areas that scroll right now (Home and Shop scroll in <main> only with a mouse or touchpad)
    const areas = [...document.querySelectorAll('[data-scroll-lock]')]
      .filter((el) => ['auto', 'scroll'].includes(getComputedStyle(el).overflowY) || el.style.overflow === 'hidden')
      .map((el) => ({ el, overflow: el.style.overflow }))
    areas.forEach(({ el }) => {
      el.style.overflow = 'hidden'
    })
    return () => {
      body.style.overflow = previous.overflow
      body.style.paddingRight = previous.paddingRight
      areas.forEach(({ el, overflow }) => {
        el.style.overflow = overflow
      })
    }
  }, [active])
}
