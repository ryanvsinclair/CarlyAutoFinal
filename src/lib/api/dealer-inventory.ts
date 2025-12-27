import { Vehicle } from '@/types';
import { mockVehicles } from './mock-data';

export interface DealerInventoryFilters {
  dealerId?: string;
  excludeVehicleId?: string;
  limit?: number;
  status?: 'active' | 'pending' | 'sold';
  sortBy?: 'similarity' | 'newest' | 'price_asc' | 'price_desc';
}

export const dealerInventoryAPI = {
  /**
   * Fetch all active listings from a specific dealer
   * Sorted by similarity to current vehicle, then newest
   */
  getDealerInventory: async (filters: DealerInventoryFilters): Promise<Vehicle[]> => {
    await new Promise(resolve => setTimeout(resolve, 800));

    // Filter vehicles by dealer
    let dealerVehicles = mockVehicles.filter(v => {
      if (filters.dealerId && v.sellerId !== filters.dealerId) return false;
      if (filters.excludeVehicleId && v.id === filters.excludeVehicleId) return false;
      if (filters.status && v.status !== filters.status) return false;
      return true;
    });

    // Apply sorting
    if (filters.sortBy === 'newest') {
      dealerVehicles.sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else if (filters.sortBy === 'price_asc') {
      dealerVehicles.sort((a, b) => a.price - b.price);
    } else if (filters.sortBy === 'price_desc') {
      dealerVehicles.sort((a, b) => b.price - a.price);
    }

    // Apply limit
    if (filters.limit) {
      dealerVehicles = dealerVehicles.slice(0, filters.limit);
    }

    return dealerVehicles;
  },

  /**
   * Get count of active listings for a dealer
   */
  getDealerListingCount: async (dealerId: string): Promise<number> => {
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const count = mockVehicles.filter(v => 
      v.sellerId === dealerId && v.status === 'active'
    ).length;

    return count;
  },

  /**
   * Get dealer's average response time
   * TODO: Calculate from actual message response data
   */
  getDealerResponseTime: async (dealerId: string): Promise<string> => {
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Mock response time
    return '< 1 hour';
  },

  /**
   * Get similar vehicles from the same dealer
   * Based on make, model, price range
   */
  getSimilarDealerVehicles: async (
    vehicleId: string,
    dealerId: string,
    limit: number = 4
  ): Promise<Vehicle[]> => {
    await new Promise(resolve => setTimeout(resolve, 500));

    const currentVehicle = mockVehicles.find(v => v.id === vehicleId);
    if (!currentVehicle) return [];

    // Find similar vehicles from same dealer
    const similarVehicles = mockVehicles.filter(v => {
      if (v.id === vehicleId) return false;
      if (v.sellerId !== dealerId) return false;
      if (v.status !== 'active') return false;

      // Calculate similarity score
      let score = 0;
      if (v.make === currentVehicle.make) score += 3;
      if (v.model === currentVehicle.model) score += 2;
      if (Math.abs(v.price - currentVehicle.price) < 5000) score += 2;
      if (v.bodyType === currentVehicle.bodyType) score += 1;

      return score > 0;
    });

    // Sort by similarity (simple scoring)
    similarVehicles.sort((a, b) => {
      let scoreA = 0;
      let scoreB = 0;

      if (a.make === currentVehicle.make) scoreA += 3;
      if (a.model === currentVehicle.model) scoreA += 2;
      if (Math.abs(a.price - currentVehicle.price) < 5000) scoreA += 2;
      if (a.bodyType === currentVehicle.bodyType) scoreA += 1;

      if (b.make === currentVehicle.make) scoreB += 3;
      if (b.model === currentVehicle.model) scoreB += 2;
      if (Math.abs(b.price - currentVehicle.price) < 5000) scoreB += 2;
      if (b.bodyType === currentVehicle.bodyType) scoreB += 1;

      return scoreB - scoreA;
    });

    return similarVehicles.slice(0, limit);
  }
};
