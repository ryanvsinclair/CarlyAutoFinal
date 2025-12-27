/**
 * Mock Listings Generator
 * Use this to preview the Listings page UI without modifying AWS-ready code
 */

export interface MockListing {
  listingId: string;
  dealerId: string;
  stockNumber: string;
  vin: string;
  year: number;
  make: string;
  model: string;
  trim?: string;
  price: number;
  mileage: number;
  photos: string[];
  status: 'active' | 'paused' | 'pending' | 'sold';
  metrics: {
    views: number;
    saves: number;
    messages: number;
    appointments: number;
  };
  carfaxUrl?: string;
  createdAt: string;
  updatedAt: string;
}

const MAKES = ['Toyota', 'Honda', 'Ford', 'Chevrolet', 'BMW', 'Mercedes-Benz', 'Audi', 'Tesla', 'Nissan', 'Mazda'];
const MODELS: Record<string, string[]> = {
  'Toyota': ['Camry', 'Corolla', 'RAV4', 'Highlander', 'Tacoma'],
  'Honda': ['Civic', 'Accord', 'CR-V', 'Pilot', 'Odyssey'],
  'Ford': ['F-150', 'Mustang', 'Explorer', 'Escape', 'Edge'],
  'Chevrolet': ['Silverado', 'Malibu', 'Equinox', 'Tahoe', 'Camaro'],
  'BMW': ['3 Series', '5 Series', 'X3', 'X5', 'M3'],
  'Mercedes-Benz': ['C-Class', 'E-Class', 'GLC', 'GLE', 'S-Class'],
  'Audi': ['A4', 'A6', 'Q5', 'Q7', 'e-tron'],
  'Tesla': ['Model 3', 'Model Y', 'Model S', 'Model X'],
  'Nissan': ['Altima', 'Sentra', 'Rogue', 'Pathfinder', 'Frontier'],
  'Mazda': ['Mazda3', 'Mazda6', 'CX-5', 'CX-9', 'MX-5'],
};

const STATUSES: Array<'active' | 'paused' | 'pending' | 'sold'> = ['active', 'active', 'active', 'paused', 'pending', 'sold'];

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateVIN(): string {
  const chars = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
  let vin = '';
  for (let i = 0; i < 17; i++) {
    vin += chars[Math.floor(Math.random() * chars.length)];
  }
  return vin;
}

function generateStockNumber(): string {
  return `STK${randomInt(10000, 99999)}`;
}

function randomDateInPast(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - randomInt(0, daysAgo));
  return date.toISOString();
}

export function generateMockListings(count: number = 50): MockListing[] {
  const listings: MockListing[] = [];

  for (let i = 0; i < count; i++) {
    const make = randomChoice(MAKES);
    const model = randomChoice(MODELS[make]);
    const year = randomInt(2015, 2024);
    const status = randomChoice(STATUSES);
    const createdAt = randomDateInPast(180);

    listings.push({
      listingId: `listing-${i + 1}`,
      dealerId: 'dealer-001',
      stockNumber: generateStockNumber(),
      vin: generateVIN(),
      year,
      make,
      model,
      trim: randomInt(0, 1) ? ['LX', 'EX', 'Sport', 'Limited', 'Premium'][randomInt(0, 4)] : undefined,
      price: randomInt(15000, 85000),
      mileage: randomInt(5000, 120000),
      photos: [
        `https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=800&q=80`,
        `https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=800&q=80`,
      ],
      status,
      metrics: {
        views: randomInt(10, 500),
        saves: randomInt(0, 50),
        messages: randomInt(0, 20),
        appointments: randomInt(0, 10),
      },
      carfaxUrl: randomInt(0, 1) ? 'https://example.com/carfax' : undefined,
      createdAt,
      updatedAt: randomDateInPast(30),
    });
  }

  return listings;
}

export function getMockListingsResponse() {
  const listings = generateMockListings(50);
  
  const counts = listings.reduce(
    (acc, listing) => {
      acc[listing.status]++;
      acc.total++;
      return acc;
    },
    { active: 0, paused: 0, pending: 0, sold: 0, total: 0 }
  );

  return {
    listings,
    counts,
  };
}
