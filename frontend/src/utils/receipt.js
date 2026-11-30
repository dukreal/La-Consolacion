// The printed Order Receipt (components/orders/PrintReceipt.jsx) reads an order in the customer's format
// (get-user-order-details.php). This turns the admin's Order details (get-order-details.php) into that format,
// so the admin prints exactly the same receipt as the customer.

// The store's walk-in account (sales at the counter without a customer account)
const isWalkInAccount = (customer) => customer.name === 'walkin_guest' || String(customer.email || '').includes('walkin')

const payment = (p, amount) =>
  p ? { service: p.service, reference_number: p.referenceNumber, amount: amount ?? p.amount, uploaded_at: p.paidAt } : null

export function receiptFromAdminOrder(data) {
  const walkIn = isWalkInAccount(data.customer)
  const mobile = data.customer.mobile && data.customer.mobile !== 'N/A' ? data.customer.mobile : data.customer.customPhone
  return {
    order: {
      id: data.order.id,
      status: data.order.status,
      date_ordered: data.order.dateOrdered,
      date_completed: data.order.dateCompleted,
      delivery: data.order.delivery,
      courier: data.order.courier,
      tracking_number: data.order.trackingNumber,
    },
    // Walk-in sales: no name, email or number of the store's own account on the customer's receipt
    customer: walkIn
      ? { name: 'Walk-in customer', email: null, mobile: null }
      : { name: data.customer.fullName || data.customer.name, email: data.customer.email, mobile: mobile || null },
    products: data.products.map((p) => ({ id: p.id, name: p.name, type: p.type, quantity: p.quantity, price: p.price, total: p.total })),
    payment: payment(data.payment, data.downpayment),
    items_total: data.itemsTotal,
    shipping_fee: data.shippingFee,
    total: data.total,
    balance_payment: payment(data.balancePayment),
    balance_submitted: payment(data.balanceSubmitted),
    balance: data.balance,
  }
}
