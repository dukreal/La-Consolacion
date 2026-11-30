import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAnimatedModal } from '../../hooks/useAnimatedModal'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import { useEscapeKey } from '../../hooks/useEscapeKey'
import { getOrderDetails } from '../../services/orderService'
import { addressLines } from '../../utils/address'
import { courierSite } from '../../utils/courier'
import { orderRef, orderTitle } from '../../utils/orderRef'
import { orderStatus } from '../../utils/orderStatus'
import { methodLabel } from '../../utils/storePayments'
import PrintReceipt from './PrintReceipt'

// 1500 -> "₱1,500.00"
const money = (amount) => `₱${parseFloat(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// MySQL sends "2026-11-04 10:30:00"; the "T" makes every browser (including Safari) read it.
const toDate = (value) => new Date(String(value).replace(' ', 'T'))
// "Nov 23, 2026"
const longDate = (value) => toDate(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
// "Nov 23"
const shortDate = (value) => toDate(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

const STORE = { address: '170 Capistrano St, Cagayan de Oro', hours: 'Mon–Sat, 9 AM – 5 PM' }

// 'InstaPay' or 'Cash' (old gcash / paymaya / gotyme payments read InstaPay too)
const wallet = (service) => methodLabel(String(service || '').toUpperCase())

// The four steps an order goes through; `done` is how many are finished for each status.
// Delivery orders say "Ready to ship" and "On its way" (Completed is when the shop ships it).
const STEPS = ['Order placed', 'Processing', 'Ready', 'Completed']
const DELIVERY_STEPS = ['Order placed', 'Processing', 'Ready to ship', 'On its way']
const DONE = { pending: 1, processing: 2, waiting_for_buyer: 3, completed: 4 }

// Product picture, with a gem icon when the file is missing
function ProductThumb({ product }) {
  const [failed, setFailed] = useState(!product.image)
  return (
    <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
      {failed ? (
        <div className="w-full h-full bg-gradient-to-br from-[#e8ecf6] to-[#d5dcee] flex items-center justify-center">
          <i className="bx bx-diamond text-xl text-[#22306a]" aria-hidden="true"></i>
        </div>
      ) : (
        <img
          src={`/uploads/${product.type === 'custom' ? 'custom' : 'products'}/${product.image}`}
          alt=""
          className="w-full h-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  )
}

// Order placed → Processing → Ready → Completed (delivery: Ready to ship → On its way).
// The current step has a ring; finished ones a check.
function Progress({ status, delivery }) {
  const done = DONE[status] ?? 1
  const steps = delivery ? DELIVERY_STEPS : STEPS
  return (
    <ol id="orderProgress" aria-label="Order progress" className="grid grid-cols-4">
      {steps.map((step, index) => {
        const finished = index < done - 1 || (status === 'completed' && index === 3)
        const current = index === done - 1 && status !== 'completed'
        return (
          <li
            key={step}
            aria-current={current ? 'step' : undefined}
            className={`relative flex flex-col items-center gap-1.5 text-center text-[11px] sm:text-xs leading-tight ${
              finished || current ? 'text-[#22306a]' : 'text-gray-500'
            } ${current ? 'font-bold' : finished ? 'font-semibold' : 'font-medium'}`}
          >
            {/* The line to the next step */}
            {index < steps.length - 1 && (
              <span aria-hidden="true" className={`absolute top-[13px] left-1/2 w-full h-[3px] ${index < done - 1 ? 'bg-[#22306a]' : 'bg-[#e3e7ef]'}`} />
            )}
            <span
              aria-hidden="true"
              className={`relative z-[1] w-7 h-7 rounded-full flex items-center justify-center ${
                finished ? 'bg-[#22306a] text-white' : current ? 'bg-white border-[3px] border-[#22306a]' : 'bg-[#e3e7ef]'
              }`}
            >
              {finished && <i className="bx bx-check text-lg"></i>}
            </span>
            <span className="px-0.5">{step}</span>
            <span className="sr-only">{finished ? '(done)' : current ? '(now)' : ''}</span>
          </li>
        )
      })}
    </ol>
  )
}

// One order for the customer, as a receipt: status and progress, the items, what was paid and what is left,
// and how they get it. Named by its product, with the reference LCJ-0951 (the same as in the emails). Phones: slides up from the bottom. Wider screens: a pop-up in the middle.
// Delivery orders: the shipping fee is in the receipt once the shop sets it. When the order is ready to ship the
// customer pays the rest online (the Pay button opens /orders/LCJ-0951/pay); the shop checks that payment, then
// ships it, and the courier and tracking number appear under the address.
export default function OrderDetailsModal({ orderId, onClose, onCancel }) {
  const { shown, requestClose } = useAnimatedModal(onClose)
  useEscapeKey(true, requestClose)
  useBodyScrollLock()
  const [state, setState] = useState({ status: 'loading' }) // loading | ready | error
  const [copied, setCopied] = useState(false) // "Copied" on the Copy number button for a moment
  const [printing, setPrinting] = useState(false) // the Order Receipt is on the page while the print window is open
  const stopPrinting = useCallback(() => setPrinting(false), [])

  useEffect(() => {
    let cancelled = false
    getOrderDetails(orderId)
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', data })
      })
      .catch((error) => {
        if (!cancelled) setState({ status: 'error', message: error.message || 'Failed to load order details' })
      })
    return () => {
      cancelled = true
    }
  }, [orderId])

  const data = state.status === 'ready' ? state.data : null
  const status = data?.order.status
  const look = data ? orderStatus(status) : null
  const cancelledOrder = status === 'cancelled'
  const delivery = data?.order.delivery ?? null

  // Orders are paid with a 30% downpayment; the shop records the balance when the order is completed
  const paid = data ? Number(data.payment.amount || 0) : 0
  const balancePayment = data?.balance_payment ?? null
  const balance = data ? Number(data.balance ?? Math.max(0, Number(data.total) - paid)) : 0
  const isDownpayment = data ? paid < Number(data.total) : false
  // Delivery orders: the shipping fee (once set), a payment of the rest being checked, the tracking number
  const fee = data?.shipping_fee ?? null
  const submitted = data?.balance_submitted ?? null
  const canPay = Boolean(data?.can_pay)
  const tracking = delivery && data?.order.tracking_number ? { courier: data.order.courier, number: data.order.tracking_number } : null
  const trackSite = tracking ? courierSite(tracking.courier) : null
  // The main action (Pay, Track) is navy in the content, so Close turns white then
  const closeIsSecondary = canPay || Boolean(trackSite)

  const copyTracking = async () => {
    try {
      await navigator.clipboard.writeText(tracking.number)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // The number stays on screen to copy by hand
    }
  }

  return (
    <div id="orderDetailsModal" className="fixed inset-0 z-[9999]">
      <div className={`fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${shown ? 'opacity-100' : 'opacity-0'}`} onClick={requestClose}></div>

      {/* Phones: a sheet from the bottom. From 640px: in the middle. Never taller than the screen (the middle scrolls). */}
      <div className="fixed inset-0 flex items-end sm:items-center justify-center sm:p-4 pointer-events-none">
        <div
          id="orderDetailsModalContent"
          role="dialog"
          aria-modal="true"
          aria-labelledby="orderDetailsTitle"
          className={`pointer-events-auto flex flex-col bg-white w-full sm:max-w-xl max-h-[92dvh] sm:max-h-[calc(100dvh-2rem)] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden transform transition-all duration-300 ${
            shown ? 'translate-y-0 sm:scale-100 opacity-100' : 'translate-y-full sm:translate-y-0 sm:scale-95 opacity-0'
          }`}
        >
          {/* Header: order number, status, date */}
          <div className="flex-shrink-0 px-5 sm:px-7 pt-2.5 sm:pt-6 pb-4 border-b border-gray-100">
            <div aria-hidden="true" className="sm:hidden w-10 h-1 rounded-full bg-[#d8dce8] mx-auto mb-3"></div>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h2 id="orderDetailsTitle" className="font-['Playfair_Display',serif] text-[1.3rem] sm:text-[1.5rem] font-bold text-[#22306a] leading-tight break-words">
                    {data ? orderTitle(data.products[0]?.name, data.products.length) : 'Order Details'}
                  </h2>
                  {look && (
                    <span id="orderStatusBadge" className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${look.badge}`}>
                      {look.label}
                    </span>
                  )}
                </div>
                <p id="orderDetailsDate" className="mt-1 text-sm text-gray-600">
                  {data ? `Ref. ${orderRef(data.order.id)} · ${longDate(data.order.date_ordered)}` : 'Loading...'}
                </p>
              </div>
              <button
                type="button"
                onClick={requestClose}
                aria-label="Close"
                className="flex-shrink-0 w-11 h-11 rounded-xl bg-[#f3f5f9] text-gray-700 flex items-center justify-center transition-colors [@media(hover:hover)]:hover:bg-[#e6eaf2]"
              >
                <i className="bx bx-x text-2xl" aria-hidden="true"></i>
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-7 py-5 space-y-5">
            {state.status === 'loading' && (
              <div id="orderDetailsLoading" className="text-center py-8" role="status">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#22306a] mx-auto mb-3"></div>
                <p className="text-gray-500 text-sm">Loading order details...</p>
              </div>
            )}

            {state.status === 'error' && (
              <div className="text-center py-10" role="alert">
                <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <i className="bx bx-error text-2xl text-red-600" aria-hidden="true"></i>
                </div>
                <h3 className="text-base font-bold text-gray-900 mb-1">Error Loading Order</h3>
                <p className="text-gray-600 text-sm">{state.message}</p>
              </div>
            )}

            {data && (
              <div id="orderDetailsContent" className="space-y-5">
                {/* Where the order is */}
                {cancelledOrder ? (
                  <p className="flex items-center gap-2 rounded-2xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-800">
                    <i className="bx bx-x-circle text-lg" aria-hidden="true"></i>
                    This order was cancelled{data.order.date_completed ? ` on ${shortDate(data.order.date_completed)}` : ''}.
                  </p>
                ) : (
                  <Progress status={status} delivery={Boolean(delivery)} />
                )}

                {/* The items */}
                <ul id="orderProducts" className="space-y-3" aria-label="Items">
                  {data.products.map((product) => (
                    <li key={product.id} className="flex items-center gap-3.5">
                      <ProductThumb product={product} />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-900 leading-snug break-words">{product.name}</p>
                        <p className="text-[13px] text-gray-600">
                          Qty {product.quantity} · {money(product.price)} each
                          {product.type === 'custom' && <span className="ml-1.5 inline-block rounded-full border border-blue-200 bg-blue-50 px-2 text-[11px] font-medium text-blue-700">Custom</span>}
                        </p>
                      </div>
                      <p className="font-bold text-gray-900 whitespace-nowrap">{money(product.total)}</p>
                    </li>
                  ))}
                </ul>

                {/* The money: total, what was paid, what is left */}
                <div id="paymentInfo" className="rounded-2xl border border-[#e9ecf3] px-4 py-3.5 space-y-2.5 text-sm">
                  {fee !== null ? (
                    <>
                      <div className="flex justify-between gap-3">
                        <span className="text-gray-600">Items</span>
                        <span className="font-semibold text-gray-900 whitespace-nowrap">{money(data.items_total)}</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-gray-600">Shipping fee</span>
                        <span id="orderShippingFee" className="font-semibold text-gray-900 whitespace-nowrap">{money(fee)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between gap-3">
                      <span className="text-gray-600">Total</span>
                      <span id="orderTotal" className="font-bold text-gray-900 whitespace-nowrap">{money(data.total)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-start gap-3">
                    <span className="text-gray-600 min-w-0">
                      {isDownpayment ? 'Downpayment paid' : 'Paid'}
                      <span className="block text-xs text-gray-500 [overflow-wrap:anywhere]">
                        {wallet(data.payment.service)} · Transaction no. {data.payment.reference_number}
                        {data.payment.uploaded_at ? ` · ${shortDate(data.payment.uploaded_at)}` : ''}
                      </span>
                    </span>
                    <span className="font-semibold text-emerald-700 whitespace-nowrap">{money(paid)}</span>
                  </div>
                  {balancePayment && (
                    <div className="flex justify-between items-start gap-3">
                      <span className="text-gray-600 min-w-0">
                        Balance paid
                        <span className="block text-xs text-gray-500">
                          {wallet(balancePayment.service)}
                          {balancePayment.uploaded_at ? ` · ${shortDate(balancePayment.uploaded_at)}` : ''}
                        </span>
                      </span>
                      <span className="font-semibold text-emerald-700 whitespace-nowrap">{money(balancePayment.amount)}</span>
                    </div>
                  )}
                  <div className="h-px bg-[#eef0f5]" aria-hidden="true"></div>
                  {submitted && !cancelledOrder ? (
                    // Paid online: the shop checks it, then ships the order
                    <>
                      <div className="flex justify-between items-center gap-3">
                        <span className="font-bold text-[#22306a]">Payment sent</span>
                        <span id="orderPaymentChecking" className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          Being checked
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 [overflow-wrap:anywhere]">
                        We&apos;re checking your {money(submitted.amount)} payment ({wallet(submitted.service)} · {submitted.reference_number}). You&apos;ll get
                        an email with the tracking number when your order ships.
                      </p>
                    </>
                  ) : balance > 0 && !cancelledOrder ? (
                    <>
                      <div className="flex justify-between items-center gap-3">
                        <span className="font-bold text-[#22306a]">{fee !== null ? 'Left to pay' : 'Balance to pay'}</span>
                        <span id="orderBalance" className="font-bold text-lg text-amber-700 whitespace-nowrap">{money(balance)}</span>
                      </div>
                      <p className="text-xs text-gray-500">
                        {canPay
                          ? 'Balance plus shipping fee. We ship your order once it is paid.'
                          : delivery
                            ? 'Pay it with the shipping fee, before we ship your order.'
                            : 'Pay it when you pick up your order.'}
                      </p>
                      {canPay && (
                        <Link
                          id="payBalanceBtn"
                          to={`/orders/${orderRef(data.order.id)}/pay`}
                          className="flex items-center justify-center min-h-12 rounded-xl bg-[#22306a] text-white font-semibold transition-colors [@media(hover:hover)]:hover:bg-[#1a2550]"
                        >
                          Pay {money(balance)}
                        </Link>
                      )}
                    </>
                  ) : (
                    <div className="flex justify-between items-center gap-3">
                      <span className="font-bold text-[#22306a]">{cancelledOrder ? 'Nothing to pay' : 'Fully paid'}</span>
                      {!cancelledOrder && <i className="bx bx-check-circle text-xl text-emerald-600" aria-hidden="true"></i>}
                    </div>
                  )}
                </div>

                {/* How they get it: same card style as the money box above */}
                <div id="orderFulfillment" className="rounded-2xl border border-[#e9ecf3] px-4 py-3.5 text-sm">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
                    <i className={`bx ${delivery ? 'bx-package' : 'bx-store'} text-base text-[#2474b6]`} aria-hidden="true"></i>
                    {delivery ? 'Delivery by courier' : 'Store pickup'}
                  </p>
                  {/* Shipped: the courier and tracking number, to copy and track on the courier's site */}
                  {tracking && (
                    <div id="orderTracking" className="rounded-xl bg-[#f5f6fa] p-3 mb-3">
                      <p className="text-[13px] text-gray-600">
                        Shipped{data.order.date_completed ? ` ${shortDate(data.order.date_completed)}` : ''} with{' '}
                        <span className="font-semibold text-gray-900">{tracking.courier}</span> · Tracking no.
                      </p>
                      <p id="orderTrackingNumber" className="text-lg font-bold tracking-wide text-[#22306a] [overflow-wrap:anywhere]">
                        {tracking.number}
                      </p>
                      <div className="flex gap-2 mt-2">
                        <button
                          type="button"
                          onClick={copyTracking}
                          className="flex-1 min-h-11 inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[#d1d5db] bg-white text-sm font-semibold text-[#22306a] transition-colors [@media(hover:hover)]:hover:bg-[#f5f6fa]"
                        >
                          <i className={`bx ${copied ? 'bx-check' : 'bx-copy'} text-base`} aria-hidden="true"></i>
                          {copied ? 'Copied' : 'Copy number'}
                        </button>
                        {trackSite && (
                          <a
                            href={trackSite}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 min-h-11 inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[#22306a] text-sm font-semibold text-white transition-colors [@media(hover:hover)]:hover:bg-[#1a2550]"
                          >
                            Track on {tracking.courier}
                            <i className="bx bx-link-external text-base" aria-hidden="true"></i>
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                  {delivery ? (
                    <div className="leading-relaxed [overflow-wrap:anywhere]">
                      <p className="font-semibold text-gray-900">
                        {delivery.name} <span className="font-normal text-gray-500">· {delivery.mobile}</span>
                      </p>
                      {/* addressLines() starts with "name · mobile", shown above */}
                      {addressLines(delivery)
                        .slice(1)
                        .map((line) => (
                          <p key={line} className="text-gray-600">
                            {line}
                          </p>
                        ))}
                      {delivery.notes && <p className="mt-1 text-gray-500 text-[13px]">Landmark: {delivery.notes}</p>}
                    </div>
                  ) : (
                    <div className="leading-relaxed">
                      <p className="font-semibold text-gray-900">{STORE.address}</p>
                      <p className="text-gray-600">{STORE.hours}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Footer: always visible. Customers can only cancel a Pending order; once the shop has started
              (Processing or Ready) they get a quiet "Need to cancel? Contact us" instead of the button. */}
          <div
            id="orderActions"
            className="flex-shrink-0 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 px-5 sm:px-7 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-gray-100"
          >
            {data && !data.can_cancel && (status === 'processing' || status === 'waiting_for_buyer' || (tracking && status === 'completed')) && (
              <p id="cancelHint" className="text-center sm:text-left text-[13px] text-gray-600">
                {tracking && status === 'completed' ? 'Questions about your parcel?' : 'Need to cancel?'}{' '}
                <Link to="/#contact" onClick={requestClose} className="font-semibold text-[#2474b6] underline underline-offset-2 [@media(hover:hover)]:hover:text-[#22306a]">
                  Contact us
                </Link>
              </p>
            )}
            {/* Phones: buttons share a row when each fits on one line (9rem); with large text they stack, full width */}
            <div className="flex flex-wrap sm:flex-nowrap gap-2.5 sm:ml-auto w-full sm:w-auto [&>*]:flex-[1_1_9rem] sm:[&>*]:flex-none">
              {data?.can_cancel && (
                <button
                  type="button"
                  onClick={() => {
                    requestClose()
                    onCancel(data.order.id)
                  }}
                  className="min-h-11 px-4 sm:px-5 rounded-xl border border-red-200 bg-white text-red-600 font-semibold whitespace-nowrap transition-colors [@media(hover:hover)]:hover:bg-red-50"
                >
                  Cancel order
                </button>
              )}
              {data && !cancelledOrder && (
                <button
                  id="printReceiptBtn"
                  type="button"
                  onClick={() => setPrinting(true)}
                  disabled={printing}
                  // Phones, with Cancel order too: three buttons do not fit in one row, so this one gets its own row on top
                  className={`${data.can_cancel ? '!basis-full order-first sm:!basis-auto sm:order-none' : ''} min-h-11 px-4 sm:px-5 rounded-xl border border-[#d1d5db] bg-white text-[#22306a] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors [@media(hover:hover)]:hover:bg-[#f5f6fa]`}
                >
                  <i className="bx bx-printer text-lg" aria-hidden="true"></i>
                  Print receipt
                </button>
              )}
              <button
                type="button"
                onClick={requestClose}
                className={`min-h-11 px-6 sm:px-8 rounded-xl font-bold transition-colors ${
                  closeIsSecondary
                    ? 'border border-[#d1d5db] bg-white text-[#22306a] [@media(hover:hover)]:hover:bg-[#f5f6fa]'
                    : 'bg-[#22306a] text-white [@media(hover:hover)]:hover:bg-[#1a2550]'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
      {printing && data && <PrintReceipt data={data} onDone={stopPrinting} />}
    </div>
  )
}
