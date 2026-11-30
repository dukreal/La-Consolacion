import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { addressLines } from '../../utils/address'
import { orderRef } from '../../utils/orderRef'
import { orderStatus } from '../../utils/orderStatus'
import { methodLabel } from '../../utils/storePayments'
import '../../styles/print-receipt.css'

const LOGO = '/images/LCJ.png'
const STORE = { address: '170 Capistrano St, Cagayan de Oro', hours: 'Mon–Sat, 9 AM – 5 PM' }

// 1500 -> "₱1,500.00"
const money = (amount) => `₱${parseFloat(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
// MySQL sends "2026-11-04 10:30:00"; the "T" makes every browser (including Safari) read it.
const toDate = (value) => new Date(String(value).replace(' ', 'T'))
// "Nov 23, 2026"
const longDate = (value) => toDate(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
// "10:13 AM"
const time = (value) => toDate(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
// 'InstaPay' or 'Cash' (old gcash / paymaya / gotyme payments read InstaPay too)
const wallet = (service) => methodLabel(String(service || '').toUpperCase())

const label = 'text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500 mb-1.5'
const th = 'text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500 py-2 border-b-[1.5px] border-[#22306a]'

// One payment row: what it was for, how it was paid, the amount
function PaymentRow({ title, payment, amount }) {
  return (
    <tr>
      <td className="py-3 border-b border-gray-200">
        {title}
        <span className="block text-xs text-gray-500">
          {wallet(payment.service)}
          {/* Cash paid at the store gets a made-up number (CASH-…) that means nothing to the customer */}
          {payment.reference_number && wallet(payment.service) !== 'Cash' ? ` · Transaction no. ${payment.reference_number}` : ''}
          {payment.uploaded_at ? ` · ${longDate(payment.uploaded_at)}` : ''}
        </span>
      </td>
      <td className="py-3 border-b border-gray-200 text-right whitespace-nowrap align-top">{money(amount)}</td>
    </tr>
  )
}

// The Order Receipt the customer prints (or saves as a PDF) from Order details. `data` is the same order the pop-up
// shows (get-user-order-details.php); the admin's Order details passes its order through receiptFromAdminOrder(). Mounted only while printing: it opens the print window, and onDone runs
// when the window closes.
export default function PrintReceipt({ data, onDone }) {
  useEffect(() => {
    const { body } = document
    body.classList.add('printing-receipt')
    const finish = () => onDone()
    window.addEventListener('afterprint', finish)
    // The title font and the logo may not have been downloaded yet on this page (the receipt is hidden on screen),
    // and the print window takes its picture straight away. Wait for them (at most 2 seconds), then print.
    let stopped = false
    const logo = new Image()
    logo.src = LOGO
    const ready = Promise.all([
      document.fonts?.load('28px "Playfair Display"'),
      document.fonts?.load('600 14px Inter'),
      logo.decode?.(),
    ]).catch(() => {})
    const timeout = new Promise((resolve) => setTimeout(resolve, 2000))
    Promise.race([ready, timeout]).then(() => {
      if (!stopped) requestAnimationFrame(() => !stopped && window.print())
    })
    return () => {
      stopped = true
      window.removeEventListener('afterprint', finish)
      body.classList.remove('printing-receipt')
    }
  }, [onDone])

  const { order, customer, products, payment } = data
  const ref = orderRef(order.id)
  const delivery = order.delivery ?? null
  const fee = data.shipping_fee ?? null
  const paid = Number(payment.amount || 0)
  const isDownpayment = paid < Number(data.total)
  const balancePayment = data.balance_payment ?? null
  const submitted = data.balance_submitted ?? null
  const balance = Number(data.balance ?? Math.max(0, Number(data.total) - paid))
  const status = orderStatus(order.status).label
  const doneDate = order.status === 'completed' && order.date_completed ? ` · ${longDate(order.date_completed)}` : ''

  return createPortal(
    <div id="printReceipt" className="print-receipt font-['Inter',system-ui,sans-serif] text-gray-800 text-sm">
      {/* Shop and order number */}
      <div className="flex justify-between items-start gap-6 pb-5 border-b border-gray-200">
        <div>
          <img src={LOGO} alt="La Consolacion Jewelry" className="h-11 w-auto" />
          <p className="mt-2 text-[13px] leading-relaxed text-gray-500">
            {STORE.address}
            <br />
            {STORE.hours}
          </p>
        </div>
        <div className="text-right">
          <h1 className="font-['Playfair_Display',serif] text-[28px] leading-tight text-[#22306a]">Order Receipt</h1>
          <p className="mt-1 text-[15px] font-bold text-[#22306a]">{ref}</p>
          <p className="text-[13px] text-gray-500">Printed {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
        </div>
      </div>

      {/* Who, where, when */}
      <div className="grid grid-cols-2 gap-x-7 gap-y-5 my-6">
        <div>
          <p className={label}>Customer</p>
          <p className="font-semibold text-gray-900 [overflow-wrap:anywhere]">{customer.name}</p>
          {(customer.email || customer.mobile) && (
            <p className="text-[13px] leading-relaxed text-gray-500 [overflow-wrap:anywhere]">
              {customer.email}
              {customer.email && customer.mobile && <br />}
              {customer.mobile}
            </p>
          )}
        </div>
        <div>
          <p className={label}>{delivery ? 'Delivery by courier' : 'Store pickup'}</p>
          {delivery ? (
            <>
              <p className="font-semibold text-gray-900 [overflow-wrap:anywhere]">
                {delivery.name} · {delivery.mobile}
              </p>
              <p className="text-[13px] leading-relaxed text-gray-500 [overflow-wrap:anywhere]">
                {addressLines(delivery).slice(1).join(', ')}
                {delivery.notes && (
                  <>
                    <br />
                    Landmark: {delivery.notes}
                  </>
                )}
                {order.tracking_number && (
                  <>
                    <br />
                    {order.courier} · Tracking no. {order.tracking_number}
                  </>
                )}
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold text-gray-900">{STORE.address}</p>
              <p className="text-[13px] text-gray-500">{STORE.hours}</p>
            </>
          )}
        </div>
        <div>
          <p className={label}>Ordered</p>
          <p>
            {longDate(order.date_ordered)} · {time(order.date_ordered)}
          </p>
        </div>
        <div>
          <p className={label}>Status</p>
          <p>
            {status}
            {doneDate}
          </p>
        </div>
      </div>

      {/* The items */}
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={`${th} text-left`}>Item</th>
            <th className={`${th} text-right w-14`}>Qty</th>
            <th className={`${th} text-right w-28`}>Price</th>
            <th className={`${th} text-right w-28`}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id}>
              <td className="py-3 border-b border-gray-200">
                <span className="font-semibold text-[#22306a] [overflow-wrap:anywhere]">{product.name}</span>
                <span className="block text-xs text-gray-500">{product.type.charAt(0).toUpperCase() + product.type.slice(1)}</span>
              </td>
              <td className="py-3 border-b border-gray-200 text-right align-top">{product.quantity}</td>
              <td className="py-3 border-b border-gray-200 text-right align-top whitespace-nowrap">{money(product.price)}</td>
              <td className="py-3 border-b border-gray-200 text-right align-top whitespace-nowrap">{money(product.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="flex justify-end mt-2 receipt-keep">
        <table className="w-72 border-collapse">
          <tbody>
            <tr>
              <td className="py-1 text-gray-500">Items</td>
              <td className="py-1 text-right whitespace-nowrap">{money(data.items_total ?? data.total)}</td>
            </tr>
            {delivery && (
              <tr>
                <td className="py-1 text-gray-500">Shipping fee</td>
                <td className="py-1 text-right whitespace-nowrap">{fee !== null ? money(fee) : 'Not set yet'}</td>
              </tr>
            )}
            <tr>
              <td className="pt-2.5 border-t-[1.5px] border-[#22306a] font-bold text-[#22306a]">Total</td>
              <td className="pt-2.5 border-t-[1.5px] border-[#22306a] text-right font-bold text-[17px] text-[#22306a] whitespace-nowrap">{money(data.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Payments and what is left */}
      <p className={`${label} mt-7`}>Payments</p>
      <table className="w-full border-collapse">
        <tbody>
          <PaymentRow title={isDownpayment ? 'Downpayment' : 'Payment'} payment={payment} amount={paid} />
          {balancePayment && (
            <PaymentRow title={fee !== null ? 'Balance with shipping' : 'Balance'} payment={balancePayment} amount={balancePayment.amount} />
          )}
          {submitted && order.status !== 'cancelled' && (
            <PaymentRow title="Balance sent online, being checked" payment={submitted} amount={submitted.amount} />
          )}
          <tr className="receipt-keep">
            <td className="pt-3 font-bold">Balance due</td>
            <td className="pt-3 text-right font-bold whitespace-nowrap">
              {money(balance)}
              {balance <= 0 && (
                <span className="ml-3 inline-block px-3 py-1 rounded-md border-[1.5px] border-emerald-600 text-emerald-600 text-xs tracking-[0.1em]">
                  PAID IN FULL
                </span>
              )}
            </td>
          </tr>
        </tbody>
      </table>

      <p className="mt-12 text-center text-[13px] leading-relaxed text-gray-500 receipt-keep">
        Thank you for shopping with La Consolacion Jewelry.
        <br />
        Questions about this order? Contact us and mention {ref}.
      </p>
    </div>,
    document.body,
  )
}
