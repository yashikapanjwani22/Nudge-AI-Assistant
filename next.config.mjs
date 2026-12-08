/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  cacheComponents: true,
  // First-party paths for browser analytics (src/lib/analytics/browser/*): PostHog at
  // /ingest (static/array before the catch-all, per PostHog's Next.js guide), Mixpanel at /mp.
  async rewrites() {
    const ph = process.env.NEXT_PUBLIC_POSTHOG_REGION === 'eu' ? 'eu' : 'us';
    return [
      { source: '/ingest/static/:path*', destination: `https://${ph}-assets.i.posthog.com/static/:path*` },
      { source: '/ingest/array/:path*', destination: `https://${ph}-assets.i.posthog.com/array/:path*` },
      { source: '/ingest/:path*', destination: `https://${ph}.i.posthog.com/:path*` },
      { source: '/mp/:path*', destination: 'https://api-js.mixpanel.com/:path*' },
    ];
  },
  // PostHog's endpoints end in "/" (/e/, /batch/): don't bounce them through a 308 redirect.
  skipTrailingSlashRedirect: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
