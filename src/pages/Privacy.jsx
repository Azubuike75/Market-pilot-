import LegalPage from '../components/ui/LegalPage.jsx';
import { contact } from '../data/site.js';

const sections = [
  { title: 'Who we are', body: [`MarketPilot is operated by ${contact.operator}, ${contact.place}. You can reach us at ${contact.email} or ${contact.phoneDisplay}.`] },
  {
    title: 'What we collect',
    body: [
      [
        'Account details: your name, email address and business name.',
        'Business records you enter: products, prices, stock, orders, payments, expenses and delivery details.',
        'Customer details you enter: names, phone numbers and delivery addresses of your customers.',
        'Subscription payments: the plan, amount, reference and status of each payment you make to us. Card and bank details are entered on Paystack’s page and never reach MarketPilot.',
        'Basic technical data, such as the logs kept by our hosting providers.',
      ],
    ],
  },
  {
    title: 'How we use it',
    body: [
      'To run MarketPilot: sign you in, show your dashboards, reports and waybills, take subscription payments, give support and keep the service secure.',
      'We do not sell your data and we do not show advertising.',
    ],
  },
  {
    title: 'Your customers’ details',
    body: ['Customer names, numbers and addresses that you enter belong to your business. We hold them only to provide the service to you. You are responsible for having the right to keep them and for using them lawfully.'],
  },
  {
    title: 'Who else handles your data',
    body: [
      [
        'Supabase: stores the database and handles login.',
        'Cloudflare: hosts the website.',
        'Paystack: processes subscription payments.',
        'An email provider, to send sign-up and password emails.',
        'Optional AI assistant: it is off unless it has been switched on. If it is on, it receives summary figures about your business, with customer names replaced by aliases.',
        'Voice input in the Assistant uses your browser’s speech service. In Chrome that sends audio to Google.',
      ],
      'Some of these providers store data outside Nigeria.',
    ],
  },
  { title: 'How long we keep it', body: ['We keep your records while your account is open. Ask us to delete your account and records and we will, except where we must keep payment records.'] },
  {
    title: 'Your rights',
    body: [
      'Under the Nigeria Data Protection Act 2023 you can ask to see, correct or delete your personal data, and object to how it is used. Email us and we will reply as soon as we can.',
      'You can also complain to the Nigeria Data Protection Commission.',
    ],
  },
  {
    title: 'Security',
    body: ['Each account can only read its own records, and traffic is encrypted. No online service is perfectly secure, so use a strong password and sign out on shared devices.'],
  },
  { title: 'Children', body: ['MarketPilot is for businesses and is not meant for anyone under 18.'] },
  { title: 'Changes', body: ['If we change this policy we will update the date above. For big changes we will tell you in the app or by email.'] },
];

export default function Privacy() {
  return <LegalPage title="Privacy Policy" intro="What we collect, why, and the choices you have." sections={sections} />;
}
