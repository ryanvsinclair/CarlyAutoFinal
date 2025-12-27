-- MARKETPLACE MODE UPLOAD FLOW SCHEMA
-- Supports Road Ready, Near Road Ready, and Builder's Market

-- Add marketplace mode fields to vehicle listings
ALTER TABLE vehicle_listings
  ADD COLUMN IF NOT EXISTS marketplace_mode TEXT NOT NULL DEFAULT 'carly_verified' 
    CHECK (marketplace_mode IN ('carly_verified', 'the_hub', 'builders_market')),
  ADD COLUMN IF NOT EXISTS running BOOLEAN NOT NULL,
  ADD COLUMN IF NOT EXISTS inspection_uploaded BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS inspection_file_url TEXT,
  ADD COLUMN IF NOT EXISTS issue_severity TEXT NOT NULL 
    CHECK (issue_severity IN ('none', 'minor', 'moderate', 'major', 'critical')),
  ADD COLUMN IF NOT EXISTS estimated_fixes TEXT[], -- Array of required fixes
  ADD COLUMN IF NOT EXISTS intended_use TEXT[], -- Array of intended uses
  ADD COLUMN IF NOT EXISTS disclosure_acknowledged BOOLEAN DEFAULT false;

-- Indexes for marketplace mode filtering
CREATE INDEX IF NOT EXISTS idx_marketplace_mode ON vehicle_listings(marketplace_mode);
CREATE INDEX IF NOT EXISTS idx_running_status ON vehicle_listings(running);
CREATE INDEX IF NOT EXISTS idx_issue_severity ON vehicle_listings(issue_severity);

-- Server-side validation: Carly Verified requirements
CREATE OR REPLACE FUNCTION validate_carly_verified_listing()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.marketplace_mode = 'carly_verified' THEN
    -- Must be running
    IF NEW.running != true THEN
      RAISE EXCEPTION 'Carly Verified vehicles must be running';
    END IF;
    
    -- Must have inspection uploaded
    IF NEW.inspection_uploaded != true THEN
      RAISE EXCEPTION 'Carly Verified vehicles must have inspection uploaded';
    END IF;
    
    -- Issue severity must be none or minor
    IF NEW.issue_severity NOT IN ('none', 'minor') THEN
      RAISE EXCEPTION 'Carly Verified vehicles can only have none or minor issues';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Server-side validation: The Hub requirements
CREATE OR REPLACE FUNCTION validate_the_hub_listing()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.marketplace_mode = 'the_hub' THEN
    -- Must be running
    IF NEW.running != true THEN
      RAISE EXCEPTION 'The Hub vehicles must be running';
    END IF;
    
    -- Issue severity must be minor
    IF NEW.issue_severity != 'minor' THEN
      RAISE EXCEPTION 'The Hub vehicles must have minor issues';
    END IF;
    
    -- Must have estimated fixes
    IF NEW.estimated_fixes IS NULL OR array_length(NEW.estimated_fixes, 1) = 0 THEN
      RAISE EXCEPTION 'The Hub vehicles must have estimated fixes listed';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Server-side validation: Builder's Market requirements
CREATE OR REPLACE FUNCTION validate_builders_market_listing()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.marketplace_mode = 'builders_market' THEN
    -- Must meet at least ONE of these criteria
    IF NOT (
      NEW.running = false OR
      NEW.inspection_uploaded = false OR
      (NEW.intended_use IS NOT NULL AND array_length(NEW.intended_use, 1) > 0)
    ) THEN
      RAISE EXCEPTION 'Builder''s Market vehicles must be non-running, uninspected, or have project intent';
    END IF;
    
    -- Must acknowledge disclosure
    IF NEW.disclosure_acknowledged != true THEN
      RAISE EXCEPTION 'Builder''s Market vehicles require disclosure acknowledgment';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply validation triggers
DROP TRIGGER IF EXISTS trigger_validate_carly_verified ON vehicle_listings;
CREATE TRIGGER trigger_validate_carly_verified
  BEFORE INSERT OR UPDATE ON vehicle_listings
  FOR EACH ROW
  EXECUTE FUNCTION validate_carly_verified_listing();

DROP TRIGGER IF EXISTS trigger_validate_the_hub ON vehicle_listings;
CREATE TRIGGER trigger_validate_the_hub
  BEFORE INSERT OR UPDATE ON vehicle_listings
  FOR EACH ROW
  EXECUTE FUNCTION validate_the_hub_listing();

DROP TRIGGER IF EXISTS trigger_validate_builders_market ON vehicle_listings;
CREATE TRIGGER trigger_validate_builders_market
  BEFORE INSERT OR UPDATE ON vehicle_listings
  FOR EACH ROW
  EXECUTE FUNCTION validate_builders_market_listing();

-- Prevent mode changes after publication without review
CREATE OR REPLACE FUNCTION prevent_mode_change_without_review()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.marketplace_mode IS DISTINCT FROM NEW.marketplace_mode THEN
    -- Check if there's an approved mode change request
    IF NOT EXISTS (
      SELECT 1 FROM marketplace_mode_change_requests
      WHERE listing_id = NEW.listing_id
      AND requested_mode = NEW.marketplace_mode
      AND status = 'approved'
      AND approved_at > OLD.updated_at
    ) THEN
      RAISE EXCEPTION 'Marketplace mode changes require admin review and approval';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Marketplace mode change request tracking
CREATE TABLE IF NOT EXISTS marketplace_mode_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id INTEGER REFERENCES vehicle_listings(listing_id) ON DELETE CASCADE,
  current_mode TEXT CHECK (current_mode IN ('carly_verified', 'the_hub', 'builders_market')),
  requested_mode TEXT CHECK (requested_mode IN ('carly_verified', 'the_hub', 'builders_market')),
  seller_id UUID NOT NULL,
  reason TEXT NOT NULL,
  supporting_data JSONB,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID,
  approved_at TIMESTAMPTZ,
  review_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mode_change_requests_listing ON marketplace_mode_change_requests(listing_id);
CREATE INDEX IF NOT EXISTS idx_mode_change_requests_status ON marketplace_mode_change_requests(status);

-- Comments
COMMENT ON COLUMN vehicle_listings.marketplace_mode IS 'Required: carly_verified, the_hub, or builders_market';
COMMENT ON COLUMN vehicle_listings.running IS 'Required: Whether vehicle is currently running';
COMMENT ON COLUMN vehicle_listings.inspection_uploaded IS 'Required: Whether inspection has been uploaded';
COMMENT ON COLUMN vehicle_listings.inspection_file_url IS 'URL to inspection document (PDF/image)';
COMMENT ON COLUMN vehicle_listings.issue_severity IS 'Required: none, minor, moderate, major, or critical';
COMMENT ON COLUMN vehicle_listings.estimated_fixes IS 'Array of required fixes for The Hub vehicles';
COMMENT ON COLUMN vehicle_listings.intended_use IS 'Array of intended uses (export, restoration, parts, track)';
COMMENT ON COLUMN vehicle_listings.disclosure_acknowledged IS 'Builder''s Market disclosure confirmation';
