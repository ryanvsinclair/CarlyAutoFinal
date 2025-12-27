-- AS-IS / PROJECT VEHICLES SCHEMA
-- Extends existing vehicle listings to support non-running, uninspected, and project vehicles

-- Extend vehicle listings table with AS-IS flags
ALTER TABLE vehicle_listings
  ADD COLUMN IF NOT EXISTS condition TEXT DEFAULT 'used' CHECK (condition IN ('new', 'used', 'certified', 'as_is')),
  ADD COLUMN IF NOT EXISTS road_ready BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS inspection_status TEXT DEFAULT 'not_inspected' CHECK (inspection_status IN ('inspected', 'not_inspected', 'pending')),
  ADD COLUMN IF NOT EXISTS running_status TEXT DEFAULT 'running' CHECK (running_status IN ('running', 'not_running', 'unknown'));

-- AS-IS Vehicle Disclosures Table
CREATE TABLE IF NOT EXISTS as_is_disclosures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id INTEGER REFERENCES vehicle_listings(listing_id) ON DELETE CASCADE,
  not_running BOOLEAN DEFAULT false,
  mechanical_issues BOOLEAN DEFAULT false,
  electrical_issues BOOLEAN DEFAULT false,
  structural_damage BOOLEAN DEFAULT false,
  not_inspected BOOLEAN DEFAULT false,
  export_only BOOLEAN DEFAULT false,
  for_parts BOOLEAN DEFAULT false,
  custom_description TEXT,
  disclosed_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- User AS-IS Vehicle Acknowledgments
CREATE TABLE IF NOT EXISTS user_as_is_acknowledgments (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  acknowledged_at TIMESTAMPTZ DEFAULT NOW(),
  ip_address TEXT,
  user_agent TEXT
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_as_is_listings ON vehicle_listings(condition) WHERE condition = 'as_is';
CREATE INDEX IF NOT EXISTS idx_road_ready ON vehicle_listings(road_ready) WHERE road_ready = false;
CREATE INDEX IF NOT EXISTS idx_running_status ON vehicle_listings(running_status);
CREATE INDEX IF NOT EXISTS idx_as_is_disclosures_listing ON as_is_disclosures(listing_id);
CREATE INDEX IF NOT EXISTS idx_user_acknowledgments ON user_as_is_acknowledgments(user_id);

-- Constraints: AS-IS vehicles MUST have disclosures
CREATE OR REPLACE FUNCTION validate_as_is_disclosure()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.condition = 'as_is' THEN
    -- Ensure at least one disclosure is present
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
      RAISE EXCEPTION 'AS-IS vehicles must have at least one disclosure';
    END IF;
    
    -- Enforce road_ready = false for as_is vehicles
    IF NEW.road_ready = true THEN
      NEW.road_ready := false;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_as_is_disclosure
  BEFORE INSERT OR UPDATE ON vehicle_listings
  FOR EACH ROW
  EXECUTE FUNCTION validate_as_is_disclosure();

-- Comments
COMMENT ON TABLE as_is_disclosures IS 'Required disclosures for AS-IS, non-running, and project vehicles';
COMMENT ON TABLE user_as_is_acknowledgments IS 'Tracks user acknowledgment of AS-IS vehicle section disclaimer';
COMMENT ON COLUMN vehicle_listings.condition IS 'Vehicle condition: new, used, certified, or as_is';
COMMENT ON COLUMN vehicle_listings.road_ready IS 'Whether vehicle is road-ready (false for as_is)';
COMMENT ON COLUMN vehicle_listings.inspection_status IS 'Vehicle inspection status';
COMMENT ON COLUMN vehicle_listings.running_status IS 'Vehicle running condition';
