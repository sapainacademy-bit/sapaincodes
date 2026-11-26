import './desk.css';
import './site.css';

export const metadata = {
  title: 'sapAIn Lead Desk',
  description: 'Lead follow-ups, admissions CRM and daily reports for sapAIn Academy counsellors.',
  robots: { index: false, follow: false },
};

export const viewport = { width: 'device-width', initialScale: 1 };

// Applies the saved light/dark choice before the page paints.
const THEME = 'try{var t=localStorage.getItem("sapain-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-appearance",t);}catch(e){}';

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
