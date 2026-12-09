import type { NextConfig } from "next";
import { MERGED_SYMPTOMS } from "./src/data/symptoms";

const isDev = process.env.NODE_ENV === 'development';

// Clerk's Frontend API host is encoded in the publishable key (pk_live_<base64 "clerk.rxabroad.com$">),
// so production, previews and local dev each allow their own Clerk instance.
const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.split('_')[2];
const clerkHost = clerkKey
  ? `https://${Buffer.from(clerkKey, 'base64').toString('utf8').replace(/\$$/, '')}`
  : 'https://*.clerk.accounts.dev';
const TURNSTILE = 'https://challenges.cloudflare.com'; // Clerk's bot protection
const CLERK_PROTECT = 'https://cdn.protect.clerk.com'; // Clerk's fraud checks, production instances only

// No nonces: they would make every page dynamic. Next's inline scripts need 'unsafe-inline' without them.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ''} ${clerkHost} ${TURNSTILE} ${CLERK_PROTECT}`,
  `connect-src 'self' ${clerkHost} https://*.protect.clerk.com:*${isDev ? ' https://clerk-telemetry.com' : ''}`,
  "img-src 'self' blob: data: https://img.clerk.com",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  `frame-src ${TURNSTILE}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const nextConfig: NextConfig = {
  headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
        ],
      },
      // The service worker must never be served stale, or a fix to it could take days to reach people.
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        ],
      },
    ];
  },
  // Merged symptom pages keep their old addresses working.
  redirects() {
    return Object.entries(MERGED_SYMPTOMS).map(([from, to]) => ({
      source: `/symptom/${from}`,
      destination: `/symptom/${to}`,
      permanent: true,
    }));
  },
};

export default nextConfig;
