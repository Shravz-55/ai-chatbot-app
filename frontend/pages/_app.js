// Next.js wrapper around every page; loads global Tailwind styles
import '../styles/globals.css';

export default function App({ Component, pageProps }) {
  return <Component {...pageProps} />;
}
