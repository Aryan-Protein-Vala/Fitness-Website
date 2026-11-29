const support = '<a href="https://wa.me/message/FXVMZMLJMCZ5E1">Contact Aryan on WhatsApp</a>';

module.exports = {
  terms: {
    title: "Terms of use",
    description: "Terms for buying and reading Aryan Pandit training guides.",
    sections: [
      ["Purchases", "Aryan Pandit training guides are digital products for adults. Prices are shown in Indian rupees before payment. Each purchase is a one-time charge processed through Razorpay. Personal coaching is arranged separately."],
      ["Your access", "A confirmed payment unlocks the edition you ordered in My Guides. The Complete Set unlocks all three listed editions. Use the email you entered at checkout and save your recovery code so you can restore access on another device."],
      ["Personal use", "Your purchase gives you a personal licence to read the guide. Keep your recovery code private. Redistribution, resale, public posting and sharing access with others are prohibited. Pages carry an order-specific watermark."],
      ["Fitness information", "The guides provide general training and nutrition information. Results vary. Speak with an appropriate healthcare professional before starting if you have a health condition, an injury or are pregnant. Stop exercising and seek medical advice if you develop concerning symptoms."],
      ["Consumer rights", 'Your rights under applicable law continue to apply. See the <a href="/refunds">refund policy</a> for purchase problems or <a href="/contact">contact support</a> for help.'],
    ],
  },
  privacy: {
    title: "Privacy policy",
    description: "How Aryan Pandit training guides use checkout and library information.",
    sections: [
      ["Information you provide", "We use the email you enter at checkout to identify your library and help you restore access. If you contact us, we use the message and any order or contact information you provide to respond."],
      ["Purchase and access records", "We record the guide purchased, amount, currency, Razorpay order and payment references, and payment status to confirm payments, unlock access and handle purchase issues. We use order references in guide watermarks. Razorpay handles sensitive payment details such as card and UPI credentials in its checkout."],
      ["Browser storage", "My Guides uses a secure session cookie to keep your browser signed in. Checkout temporarily stores pending transaction details in your browser tab so you can retry verification. Signing out ends the current library session. Clearing site data removes that session from your browser."],
      ["Service providers", 'We use Vercel to host the site, Supabase for purchase and access records and private guide storage, Razorpay for payments, and WhatsApp for customer support. Razorpay describes its payment data practices in its <a href="https://razorpay.com/privacy/">privacy policy</a>.'],
      ["Retention and requests", `We keep purchase and access information as needed to provide your library, address disputes and meet applicable recordkeeping obligations. You can request access to, correction or deletion of your information, or raise a privacy concern. ${support} so we can verify and respond to your request.`],
    ],
  },
  refunds: {
    title: "Cancellations and refunds",
    description: "How to get help with duplicate payments, inaccessible guides and refunds.",
    sections: [
      ["Before payment", "You can close checkout before completing payment. If a charge is pending, check My Guides or contact support before starting another payment."],
      ["After delivery", "Digital purchases are generally final for a change of mind after access has been delivered. If you were charged twice, your guide is missing or defective, or it differs materially from its description, contact us for a resolution. Any refund or other remedy required by law remains available."],
      ["Requesting a refund", `${support} with the email used at checkout, your Razorpay payment reference and a description of the issue. We’ll review the order and tell you how it will be resolved.`],
      ["Refund timelines", "Approved refunds go through Razorpay to the original payment method. Normal refunds typically take five to seven working days after initiation, depending on the payment method and bank."],
    ],
  },
  delivery: {
    title: "Digital delivery",
    description: "How and when purchased training guides are delivered.",
    sections: [
      ["Open your guide", 'Delivery is entirely digital, with no shipping fee. Once Razorpay confirms payment, open <a href="/my-guides">My Guides</a> from the checkout confirmation or the profile menu. The whole guide is available in the online reader.'],
      ["If payment is pending", "If you closed checkout before confirmation, open My Guides in the same browser and choose Check payment. Allow Razorpay to confirm the order before attempting a second payment."],
      ["On a new device", "Save a recovery code in My Guides. Use that code with your checkout email to read your purchases on another device or after clearing site data."],
      ["Delivery support", `If a confirmed purchase is missing, ${support} and include your checkout email and payment reference.`],
    ],
  },
  contact: {
    title: "Contact and support",
    description: "Contact Aryan Pandit about orders, guide access, refunds or privacy.",
    sections: [
      ["Customer support", `${support} for order questions, library access, refund requests, complaints or privacy concerns.`],
      ["For an existing order", "Share the email used at checkout and your Razorpay payment reference. Keep your recovery code, card details and UPI PIN private."],
      ["Storefront", 'Aryan Pandit training guides are available at <a href="https://www.aryanpandit.live/">aryanpandit.live</a>.'],
    ],
  },
};
