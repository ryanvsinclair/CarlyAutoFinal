/**
 * robots.txt configuration
 * Country-aware SEO for CA and US
 */

import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://carly.build';

  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/explore',
          '/cars/ca/',
          '/cars/us/',
          '/meet-carly',
          '/how-carly-works',
          '/trust-and-safety',
          '/carly-verified',
        ],
        disallow: [
          '/buyer/',
          '/dealer/',
          '/auth/',
          '/api/',
          '/luxury',
          '/*?*', // Disallow query parameters (filter states)
          '/tempobook/',
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
