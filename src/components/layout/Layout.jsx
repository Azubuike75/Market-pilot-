import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';
import Icon from '../ui/Icon.jsx';

export default function Layout({ children }) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="preview-bar">
        <div className="container preview-bar__inner">
          <Icon name="info" size={16} />
          <p>Early preview: MarketPilot is in development. Features and pricing shown are proposed.</p>
        </div>
      </div>
      <Navbar />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <Footer />
    </>
  );
}
