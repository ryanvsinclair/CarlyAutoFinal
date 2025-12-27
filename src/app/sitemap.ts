/**
 * Generate sitemap for vehicle listings
 * Supports both Canada and United States
 */

import { MetadataRoute } from 'next';
import { mockVehicles } from '@/lib/api/mock-data';
import { buildListingSlug } from '@/lib/seo/listing-seo';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://carly.build';

  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${siteUrl}/explore`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/as-is-vehicles`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: `${siteUrl}/meet-carly`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${siteUrl}/how-carly-works`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${siteUrl}/trust-and-safety`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${siteUrl}/carly-verified`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ];

  // Vehicle listings (both CA and US) - PRIMARY MARKET ONLY
  const listingPages: MetadataRoute.Sitemap = mockVehicles
    .filter(vehicle => vehicle.marketLane === 'primary' && vehicle.roadReady === true && vehicle.inspected === true)
    .map((vehicle) => ({
      url: `${siteUrl}${buildListingSlug(vehicle)}`,
      lastModified: new Date(vehicle.updatedAt),
      changeFrequency: 'daily' as const,
      priority: 0.8,
    }));

  return [...staticPages, ...listingPages];
}
