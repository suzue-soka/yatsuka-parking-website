/** @type {import('next').NextConfig} */

const isDev = process.env.NODE_ENV !== 'production';

// Content Security Policy: only our own files, Google Maps (embed), and the GSI map tiles and address search
// for the map beside the sign card in the partner form (owner, 2026-12-16).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://akwzolwbwbkcogqjyzpa.supabase.co https://cyberjapandata.gsi.go.jp",
  "font-src 'self'",
  "connect-src 'self' https://akwzolwbwbkcogqjyzpa.supabase.co https://msearch.gsi.go.jp",
  'frame-src https://www.google.com https://maps.google.com',
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
];

const nextConfig = {
  poweredByHeader: false,
  // The invoice PDF reads the Japanese font and the logo from disk: ship them with that route.
  outputFileTracingIncludes: {
    '/portal/invoices/**': ['./assets/fonts/ipag.ttf', './public/images/logo-lockup.png', './public/images/stamp.png'],
    '/admin/partners/**': ['./assets/fonts/ipag.ttf', './assets/fonts/NotoSansJP-*.ttf', './public/maps/shop-area.svg', './public/images/logo-lockup.png', './public/images/logo-lockup-level.png', './public/images/stamp.png'],
    '/admin/hourly/**': ['./assets/fonts/ipag.ttf', './public/images/logo-lockup.png', './public/images/stamp.png'],
    // Invoice emails carry the invoice PDF (Jose 2026-12-22): publishing from admin and after the ParkingWeb import.
    '/admin/billing/**': ['./assets/fonts/ipag.ttf', './public/images/logo-lockup-level.png', './public/images/stamp.png'],
    '/admin/import/**': ['./assets/fonts/ipag.ttf', './public/images/logo-lockup-level.png', './public/images/stamp.png'],
    '/api/parkingweb/**': ['./assets/fonts/ipag.ttf', './public/images/logo-lockup-level.png', './public/images/stamp.png'],
    // Automatic フリガナ for monthly cars reads the kuromoji dictionary from disk (owner, 2026-12-20).
    '/admin/monthly/**': ['./node_modules/kuromoji/dict/**'],
    '/api/parkdirect/**': ['./node_modules/kuromoji/dict/**'],
  },
  serverExternalPackages: ['kuromoji'],
  // One 404 page for the whole site (the site has a root layout per language).
  experimental: {
    globalNotFound: true,
    // Application documents (4 MB) and ParkingWeb CSVs are uploaded through server actions.
    serverActions: { bodySizeLimit: '5mb' },
  },
  reactStrictMode: true,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
