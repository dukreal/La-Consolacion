<?php
// The emails sent when a customer pays online:
//   send_order_received_emails()  after checkout or a custom order payment (api/orders/payment.php):
//       "We Received Your Order" to the customer, "New Order" to the shop
//   send_balance_paid_emails()    after paying the balance and shipping fee (api/orders/pay-balance.php):
//       "We Received Your Payment" to the customer, "Payment to Check" to the shop
// The shop's emails go to admin_email in config/app.php. Each email is written to the Logs page (sent or failed).
// A mailer that is down never undoes the order: these run after it is saved.
require_once __DIR__ . '/delivery-emails.php'; // shop_contact_text(), mailer, payments, delivery, order_ref()

// Everything the emails need about one order: the customer, the products, the payments and the address
function order_email_details(PDO $pdo, int $order_id): ?array
{
    $stmt = $pdo->prepare(
        'SELECT o.*, u.email, u.first_name, u.last_name, u.username,
                p.service, p.reference_number, p.mobile AS paid_from, p.amount AS paid_amount
         FROM orders o
         JOIN users u ON o.user_id = u.id
         LEFT JOIN payments p ON o.payment_id = p.id
         WHERE o.id = ?'
    );
    $stmt->execute([$order_id]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$order) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT oi.quantity, p.name FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ? ORDER BY oi.id');
    $stmt->execute([$order_id]);
    $order['products_text'] = '';
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $item) {
        $order['products_text'] .= "• {$item['name']} (Qty: {$item['quantity']})\n";
    }
    $order['amounts'] = order_amounts($pdo, $order_id);
    $order['address'] = $order['fulfillment'] === 'delivery' ? address_from_row($order, 'delivery_') : null;
    $order['full_name'] = trim($order['first_name'] . ' ' . $order['last_name']);
    return $order;
}

// Sends one email and writes it to the Logs page (who: the customer who paid). Returns true or false.
function send_logged_email(PDO $pdo, string $who, int $order_id, string $to, string $what, string $subject, string $text): bool
{
    $sent = send_mail($to, $subject, $text, '/send-order-notification');
    if ($sent) {
        log_action($pdo, $who, 'Email Notification', "{$what} notification sent to {$to} for Order #{$order_id}");
    } else {
        log_action($pdo, $who, 'Email Notification Failed', "Failed to send {$what} notification to {$to} for Order #{$order_id}");
    }
    return $sent;
}

// The end of every customer email: the order link, how to reach the shop, the sign-off
function customer_email_footer(array $config): string
{
    return 'See your order: ' . rtrim($config['frontend_url'], '/') . "/profile?tab=orders\n\n"
        . "You can reach us through:\n" . shop_contact_text($config)
        . "\nThank you for choosing LA Consolacion Jewelry!\n\nBest regards,\nThe LA Consolacion Jewelry Team";
}

// "InstaPay, reference no. 5342DRRE213"
function payment_line(?string $service, ?string $reference): string
{
    return payment_service_name($service) . ($reference ? ", reference no. {$reference}" : '');
}

// After checkout or a custom order payment
function send_order_received_emails(PDO $pdo, int $order_id, string $who): void
{
    $order = order_email_details($pdo, $order_id);
    if (!$order || $order['username'] === 'walkin_guest') {
        return;
    }
    $config = require __DIR__ . '/../config/app.php';
    $ref = order_ref($order_id);
    $amounts = $order['amounts'];
    $paid = peso_text((float) $order['paid_amount']);
    $how = payment_line($order['service'], $order['reference_number']);
    $is_delivery = $order['address'] !== null;
    // A downpayment, unless it already covers every item
    $paid_word = $amounts['balance'] > 0 ? 'downpayment' : 'payment';
    $balance = peso_text($amounts['balance']);

    if ($is_delivery) {
        $next = $amounts['balance'] > 0
            ? "Balance: {$balance}. When your order is ready to ship, we will email you the shipping fee and a link to pay the rest.\n"
            : "Your items are fully paid. When your order is ready to ship, we will email you the shipping fee to pay.\n";
        $next .= 'Ships to: ' . str_replace("\n", ', ', address_text($order['address'])) . "\n";
    } else {
        $next = $amounts['balance'] > 0
            ? "Balance: {$balance}. Please pay it when you pick up your order at our store.\n"
            : "Your order is fully paid.\n";
    }

    send_logged_email(
        $pdo, $who, $order_id, $order['email'], 'order received',
        'We Received Your Order - LA Consolacion Jewelry',
        "Dear {$order['first_name']},\n\nThank you for your order {$ref}!\n\nYour order includes:\n{$order['products_text']}\n"
            . "We received your {$paid_word} of {$paid} ({$how}).\n{$next}\n"
            . "We will check your payment and email you when we start preparing your order.\n"
            . customer_email_footer($config)
    );

    $where = $is_delivery ? 'Delivery to: ' . str_replace("\n", ', ', address_text($order['address'])) : 'Pickup at the store';
    send_logged_email(
        $pdo, $who, $order_id, $config['admin_email'], 'new order (shop)',
        "New Order {$ref} - {$paid} to check",
        "New order {$ref} from {$order['full_name']} ({$order['username']}, {$order['email']}).\n\n"
            . "Products:\n{$order['products_text']}\n{$where}\n"
            . ucfirst($paid_word) . ": {$paid} by {$how}, from {$order['paid_from']}\n"
            . 'Order total: ' . peso_text($amounts['itemsTotal']) . "\n\n"
            . 'Check the payment screenshot, then update the order: ' . rtrim($config['frontend_url'], '/') . '/admin/orders'
    );
}

// After paying the balance and shipping fee online (the payment waits to be checked)
function send_balance_paid_emails(PDO $pdo, int $order_id, string $who): void
{
    $order = order_email_details($pdo, $order_id);
    $payment = $order['amounts']['balanceSubmitted'] ?? null;
    if (!$order || !$payment || $order['username'] === 'walkin_guest') {
        return;
    }
    $config = require __DIR__ . '/../config/app.php';
    $ref = order_ref($order_id);
    $paid = peso_text((float) $payment['amount']);
    $how = payment_line($payment['service'], $payment['reference_number']);
    $fee = ($order['amounts']['shippingFee'] ?? 0) > 0;

    send_logged_email(
        $pdo, $who, $order_id, $order['email'], 'payment received',
        'We Received Your Payment - LA Consolacion Jewelry',
        "Dear {$order['first_name']},\n\nWe received your payment of {$paid} ({$how}) for your order {$ref}.\n\n"
            . "We will check it, then ship your order and email you the courier and tracking number.\n"
            . customer_email_footer($config)
    );

    send_logged_email(
        $pdo, $who, $order_id, $config['admin_email'], 'payment to check (shop)',
        "Payment to Check - {$ref} - {$paid}",
        "{$order['full_name']} ({$order['username']}) paid the balance" . ($fee ? ' and shipping fee' : '') . " for order {$ref} online.\n\n"
            . "Amount: {$paid} by {$how}, from {$payment['mobile']}\n\n"
            . 'Open the order, check the screenshot, then ship it (or use Wrong payment): '
            . rtrim($config['frontend_url'], '/') . '/admin/orders'
    );
}
