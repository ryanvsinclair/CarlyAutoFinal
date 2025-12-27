-- UNIFIED MARKETPLACE WITH ROAD READINESS STATES
-- Single source of truth for vehicle road readiness

-- Add road_readiness_state as primary field
ALTER TABLE vehicle_listings
  ADD COLUMN IF NOT EXISTS road_readiness_state TEXT NOT NULL 
    CHECK (road_readiness_state IN ('carly_verified', 'the_hub', 'builders_market'));

-- Index for fast filtering
CREATE INDEX IF NOT EXISTS idx_road_readiness_state ON vehicle_listings(road_readiness_state);

-- Server-side determination of road readiness state
-- Based on running, inspection, and issue severity
CREATE OR REPLACE FUNCTION determine_road_readiness_state(
  p_running BOOLEAN,
  p_inspection_uploaded BOOLEAN,
  p_issue_severity TEXT,
  p_intended_use TEXT[]
)
RETURNS TEXT AS $$
BEGIN
  -- Builder's Market if:
  -- - Not running
  -- - OR no inspection AND has builder intent
  -- - OR major/critical issues
  IF NOT p_running 
     OR (NOT p_inspection_uploaded AND p_intended_use IS NOT NULL AND array_length(p_intended_use, 1) > 0)
     OR p_issue_severity IN ('major', 'critical') THEN
    RETURN 'builders_market';
  END IF;
  
  -- Carly Verified if:
  -- - Running
  -- - Has inspection
  -- - No issues or minor only
  IF p_running 
     AND p_inspection_uploaded 
     AND p_issue_severity IN ('none', 'minor') THEN
    RETURN 'carly_verified';
  END IF;
  
  -- The Hub (default for in-between states)
  RETURN 'the_hub';
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Automatically set road_readiness_state on insert/update
CREATE OR REPLACE FUNCTION auto_set_road_readiness_state()
RETURNS TRIGGER AS $$
BEGIN
  -- Determine state based on vehicle condition
  NEW.road_readiness_state := determine_road_readiness_state(
    NEW.running,
    NEW.inspection_uploaded,
    NEW.issue_severity,
    NEW.intended_use
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger
DROP TRIGGER IF EXISTS trigger_auto_set_road_readiness_state ON vehicle_listings;
CREATE TRIGGER trigger_auto_set_road_readiness_state
  BEFORE INSERT OR UPDATE ON vehicle_listings
  FOR EACH ROW
  EXECUTE FUNCTION auto_set_road_readiness_state();

-- User filter preferences
CREATE TABLE IF NOT EXISTS user_browse_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  show_carly_verified BOOLEAN DEFAULT true,
  show_the_hub BOOLEAN DEFAULT true,
  show_builders_market BOOLEAN DEFAULT false,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_browse_prefs ON user_browse_preferences(user_id);

-- Comments
COMMENT ON COLUMN vehicle_listings.road_readiness_state IS 'SINGLE SOURCE OF TRUTH: Automatically determined from vehicle condition';
COMMENT ON TABLE user_browse_preferences IS 'Per-user browse filter preferences (AWS-backed)';
