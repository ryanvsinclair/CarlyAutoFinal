-- MARKET LANE SEPARATION SCHEMA
-- Enforces strict separation between Primary Market (Browse) and Secondary Market (Project/As-Is)

-- Extend vehicle listings table with market lane system
ALTER TABLE vehicle_listings
  ADD COLUMN IF NOT EXISTS market_lane TEXT DEFAULT 'primary' CHECK (market_lane IN ('primary', 'secondary')),
  ADD COLUMN IF NOT EXISTS road_ready BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS inspected BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS running_status TEXT DEFAULT 'running' CHECK (running_status IN ('running', 'not_running', 'unknown'));

-- Create index for fast market lane filtering
CREATE INDEX IF NOT EXISTS idx_market_lane ON vehicle_listings(market_lane);
CREATE INDEX IF NOT EXISTS idx_primary_market ON vehicle_listings(market_lane, road_ready, inspected) 
  WHERE market_lane = 'primary';
CREATE INDEX IF NOT EXISTS idx_secondary_market ON vehicle_listings(market_lane) 
  WHERE market_lane = 'secondary';

-- CRITICAL: Server-side enforcement function
-- Automatically determines correct market lane based on vehicle condition
CREATE OR REPLACE FUNCTION enforce_market_lane()
RETURNS TRIGGER AS $$
BEGIN
  -- Rule: Primary market ONLY if:
  -- 1. roadReady = true
  -- 2. inspected = true
  -- 3. runningStatus != 'not_running'
  -- 4. No critical disclosures
  
  -- Check if vehicle qualifies for primary market
  IF NEW.road_ready = true 
     AND NEW.inspected = true 
     AND NEW.running_status != 'not_running' THEN
    
    -- Check for disqualifying disclosures
    IF EXISTS (
      SELECT 1 FROM as_is_disclosures
      WHERE listing_id = NEW.listing_id
      AND (
        not_running = true OR
        mechanical_issues = true OR
        electrical_issues = true OR
        structural_damage = true
      )
    ) THEN
      -- Has critical issues - force secondary
      NEW.market_lane := 'secondary';
      NEW.road_ready := false;
      NEW.condition := 'as_is';
    ELSE
      -- Qualifies for primary
      NEW.market_lane := 'primary';
    END IF;
  ELSE
    -- Does not meet primary requirements - force secondary
    NEW.market_lane := 'secondary';
    NEW.road_ready := false;
    NEW.condition := 'as_is';
  END IF;
  
  -- Enforce disclosure requirement for secondary market
  IF NEW.market_lane = 'secondary' THEN
    IF NOT EXISTS (
      SELECT 1 FROM as_is_disclosures 
      WHERE listing_id = NEW.listing_id
      AND (
        not_running = true OR
        mechanical_issues = true OR
        electrical_issues = true OR
        structural_damage = true OR
        not_inspected = true OR
        export_only = true OR
        for_parts = true
      )
    ) THEN
      RAISE EXCEPTION 'Secondary market vehicles must have at least one disclosure';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger
DROP TRIGGER IF EXISTS trigger_enforce_market_lane ON vehicle_listings;
CREATE TRIGGER trigger_enforce_market_lane
  BEFORE INSERT OR UPDATE ON vehicle_listings
  FOR EACH ROW
  EXECUTE FUNCTION enforce_market_lane();

-- Market Lane Transition History (for reclassification tracking)
CREATE TABLE IF NOT EXISTS market_lane_transitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id INTEGER REFERENCES vehicle_listings(listing_id) ON DELETE CASCADE,
  from_lane TEXT CHECK (from_lane IN ('primary', 'secondary')),
  to_lane TEXT CHECK (to_lane IN ('primary', 'secondary')),
  reason TEXT, -- 'seller_request', 'condition_update', 'admin_review', 'automated_review'
  requested_by UUID, -- User ID who requested
  approved_by UUID, -- Admin/system who approved
  approved_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transitions_listing ON market_lane_transitions(listing_id);

-- Reclassification Request Queue
CREATE TABLE IF NOT EXISTS market_lane_reclassification_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id INTEGER REFERENCES vehicle_listings(listing_id) ON DELETE CASCADE,
  current_lane TEXT CHECK (current_lane IN ('primary', 'secondary')),
  requested_lane TEXT CHECK (requested_lane IN ('primary', 'secondary')),
  seller_id UUID NOT NULL,
  reason TEXT,
  supporting_data JSONB, -- Updated condition fields
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reclassification_status ON market_lane_reclassification_requests(status);
CREATE INDEX IF NOT EXISTS idx_reclassification_listing ON market_lane_reclassification_requests(listing_id);

-- Prevent direct promotion from secondary to primary
CREATE OR REPLACE FUNCTION prevent_unauthorized_promotion()
RETURNS TRIGGER AS $$
BEGIN
  -- Allow demotion (primary → secondary) without restriction
  IF OLD.market_lane = 'primary' AND NEW.market_lane = 'secondary' THEN
    RETURN NEW;
  END IF;
  
  -- Promotion (secondary → primary) requires approval
  IF OLD.market_lane = 'secondary' AND NEW.market_lane = 'primary' THEN
    -- Check if there's an approved reclassification request
    IF NOT EXISTS (
      SELECT 1 FROM market_lane_reclassification_requests
      WHERE listing_id = NEW.listing_id
      AND requested_lane = 'primary'
      AND status = 'approved'
      AND approved_at > OLD.updated_at
    ) THEN
      RAISE EXCEPTION 'Secondary to primary promotion requires approved reclassification request';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_prevent_unauthorized_promotion ON vehicle_listings;
CREATE TRIGGER trigger_prevent_unauthorized_promotion
  BEFORE UPDATE ON vehicle_listings
  FOR EACH ROW
  WHEN (OLD.market_lane IS DISTINCT FROM NEW.market_lane)
  EXECUTE FUNCTION prevent_unauthorized_promotion();

-- Comments
COMMENT ON COLUMN vehicle_listings.market_lane IS 'Market lane: primary (Browse) or secondary (As-Is/Project)';
COMMENT ON COLUMN vehicle_listings.road_ready IS 'Whether vehicle is road-ready (REQUIRED true for primary market)';
COMMENT ON COLUMN vehicle_listings.inspected IS 'Whether vehicle has been inspected (REQUIRED true for primary market)';
COMMENT ON TABLE market_lane_transitions IS 'Tracks all market lane changes for audit trail';
COMMENT ON TABLE market_lane_reclassification_requests IS 'Manages seller requests to move vehicles between market lanes';
