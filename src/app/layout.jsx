import './globals.css';
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
export const metadata = {
  title: 'शिक्षा ना रुके | ABGSS — Education for Every Child',
  description: 'शिक्षा ना रुके — अखिल भारतीय ग्रामोद्योग सेवा संस्थान, बहराइच की शिक्षा-सहयोग पहल। हमारे कार्य, वार्षिक प्रतिवेदन और सहयोग के अवसर जानें।',
  icons: { icon: '/assets/abgss-logo.png' },
  ...(siteUrl ? { metadataBase: new URL(siteUrl), alternates: { canonical: '/' } } : {}),
  openGraph: {
    title: 'शिक्षा ना रुके | ABGSS', type: 'website',
    description: 'शिक्षा ना रुके, सपने ना थमें। ग्रामीण बच्चों की शिक्षा-सहयोग पहल में साथ दें।',
    ...(siteUrl ? { images: ['/assets/school-outreach.jpg'] } : {}),
  },
};
export const viewport = { viewportFit: 'cover', themeColor: '#164237' };
export default function RootLayout({ children }) {
  return <html lang="hi"><head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Hind:wght@400;500;600;700&display=swap" rel="stylesheet" />
  </head><body>{children}</body></html>;
}
