/**
 * Database client wrapper
 * 
 * Uses node-postgres (pg) for PostgreSQL connections.
 * Configured for AWS RDS deployment.
 */

import { Pool, QueryResult } from 'pg';

// Validate required environment variables
if (!process.env.DATABASE_URL && process.env.NODE_ENV === 'production') {
  throw new Error('DATABASE_URL is required in production');
}

// Create connection pool (or null in dev if no DATABASE_URL)
const pool = process.env.DATABASE_URL ? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? {
    rejectUnauthorized: false, // Required for AWS RDS
  } : undefined,
  max: 20, // Maximum pool size
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
}) : null;

// Log connection errors
if (pool) {
  pool.on('error', (err) => {
    console.error('Unexpected database error:', err);
  });
}

/**
 * Database query interface
 */
export const db = {
  /**
   * Execute a parameterized query
   */
  async query(text: string, params?: any[]): Promise<QueryResult> {
    if (!pool) {
      console.warn('Database query attempted without DATABASE_URL configured');
      return { rows: [], rowCount: 0 } as QueryResult;
    }

    const start = Date.now();
    
    try {
      const result = await pool.query(text, params);
      const duration = Date.now() - start;
      
      // Log slow queries (> 1 second)
      if (duration > 1000) {
        console.warn('Slow query detected:', {
          text: text.substring(0, 100),
          duration,
          rows: result.rowCount,
        });
      }
      
      return result;
    } catch (error) {
      console.error('Database query error:', {
        text: text.substring(0, 100),
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  },

  /**
   * Get a client from the pool for transactions
   */
  async getClient() {
    if (!pool) {
      throw new Error('Database not configured');
    }
    return pool.connect();
  },

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    if (!pool) {
      return false;
    }
    try {
      const result = await pool.query('SELECT 1');
      return result.rows.length === 1;
    } catch (error) {
      return false;
    }
  },

  /**
   * Close all connections (for graceful shutdown)
   */
  async close() {
    if (pool) {
      await pool.end();
    }
  },
};
