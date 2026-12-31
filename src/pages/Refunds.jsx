import LegalPage from '../components/ui/LegalPage.jsx';
import { contact } from '../data/site.js';

const sections = [
  {
    title: 'How payments work',
    body: ['Each payment buys 30 days of a paid plan. Nothing renews automatically, so you are only charged when you choose to pay.'],
  },
  {
    title: 'When we refund',
    body: [
      [
        'You were charged twice for the same payment.',
        'You were charged but your plan was not activated and we could not fix it.',
        'You were charged an amount different from the price shown on the Billing page.',
      ],
      'Ask within 7 days of the payment and we will refund the full amount.',
    ],
  },
  {
    title: 'When we do not refund',
    body: ['Once a paid period has started and the plan works, the payment for that period is not refundable. You can simply choose not to pay again.'],
  },
  {
    title: 'Featured adverts',
    body: ['A featured advert costs ₦1,000 for 7 days. Once it is showing, the fee is not refunded, including if you delete the advert. If you were charged and it was never featured, or we removed it although it followed our rules, we refund you.'],
  },
  {
    title: 'How to ask',
    body: [
      `Email ${contact.email} or message ${contact.phoneDisplay} on WhatsApp. Give the email you signed up with, the date and the amount.`,
      'Refunds go back to the card or bank you paid with, through Paystack. Your bank decides how long it takes to show. When a refund is made, the paid plan ends.',
    ],
  },
];

export default function Refunds() {
  return <LegalPage title="Refund Policy" intro="When you can get your money back." sections={sections} />;
}
