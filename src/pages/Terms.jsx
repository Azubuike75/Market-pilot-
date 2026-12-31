import LegalPage from '../components/ui/LegalPage.jsx';
import { contact } from '../data/site.js';

const sections = [
  { title: 'About MarketPilot', body: [`MarketPilot is an early-stage business management tool operated by ${contact.operator}, ${contact.place}. By creating an account you agree to these terms.`] },
  { title: 'Your account', body: ['Give accurate details, keep your password private, and tell us if you think someone else has used your account. You are responsible for what happens under your login.'] },
  {
    title: 'Plans and payments',
    body: [
      [
        'The Free plan costs nothing and has limits on products and orders per month, shown on the Billing page.',
        'Paid plans are paid in naira through Paystack. Each payment gives 30 days of the plan. Plans do not renew by themselves, so you are never charged without your action.',
        'When a paid period ends, your account returns to the Free plan. Your records are kept. You can still view them, but you cannot add new items beyond the Free limits.',
        'We may change prices and plan features for future payments. Changes never affect a period you have already paid for.',
      ],
    ],
  },
  { title: 'Your data', body: ['You own the records you enter. Keep your own copy of anything important. You promise that you have the right to enter your customers’ details and that you will use MarketPilot lawfully.'] },
  {
    title: 'What MarketPilot is not',
    body: [
      'Reports, profit figures and suggestions are calculated from what you enter. They are not accounting, tax or legal advice, and they are only as accurate as your records.',
      'Waybills, delivery statuses and tracking pages are records you keep. MarketPilot is not a courier and is not responsible for any delivery, delay, loss or damage.',
    ],
  },
  {
    title: 'Acceptable use',
    body: ['Do not use MarketPilot for anything illegal or fraudulent, to harm others, to try to break into other accounts or our systems, or to overload the service.'],
  },
  {
    title: 'Adverts',
    body: [
      [
        'Sellers are responsible for their adverts and must follow Nigerian law, including advertising rules.',
        'Not allowed: weapons, drugs, prescription medicines, stolen or fake goods, adult content, gambling and investment or “double your money” schemes.',
        'We may reject or remove any advert. Approval is not a guarantee of the seller or the goods.',
        'Deals are between buyer and seller. MarketPilot does not take part in them or hold money.',
        'The WhatsApp number you put in an advert is shown to the public.',
      ],
    ],
  },
  { title: 'Availability', body: ['We work to keep MarketPilot running, but as an early-stage service we cannot promise it will always be available or free of errors.'] },
  { title: 'Ending your account', body: ['You can stop using MarketPilot at any time and ask us to delete your account. We may suspend an account that breaks these terms.'] },
  { title: 'Limit of our responsibility', body: ['As far as the law allows, we are not responsible for indirect losses such as lost profit, and our total responsibility to you is limited to the amount you paid us in the 3 months before the problem. Nothing here limits rights you have under Nigerian law that cannot be limited.'] },
  { title: 'Law', body: ['These terms are governed by the laws of Nigeria.'] },
  { title: 'Changes and contact', body: [`We may update these terms and will change the date above when we do. Questions: ${contact.email} or ${contact.phoneDisplay}.`] },
];

export default function Terms() {
  return <LegalPage title="Terms of Service" intro="The rules for using MarketPilot, in plain language." sections={sections} />;
}
