/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  cacheComponents: true,
  // First-party path for browser analytics (src/lib/analytics/client.js).
  async rewrites() {
    return [{ source: '/mp/:path*', destination: 'https://api-js.mixpanel.com/:path*' }];
  },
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
