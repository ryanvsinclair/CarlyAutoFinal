-- PUBLISH TO MARKETPLACE FLOW
-- Server-side enforcement and audit trail

-- Vehicle publish log (audit trail)
CREATE TABLE IF NOT EXISTS vehicle_publish_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL,
  user_id UUID NOT NULL,
  
  -- Step 1: Vehicle Condition
  is_running BOOLEAN NOT NULL,
  is_drivable BOOLEAN NOT NULL,
  is_legally_operable BOOLEAN NOT NULL,
  
  -- Step 2: Inspection
  inspection_status TEXT NOT NULL CHECK (inspection_status IN ('verified', 'uploaded', 'none')),
  inspection_file_url TEXT,
  
  -- Step 3: Known Issues
  issue_severity TEXT NOT NULL CHECK (issue_severity IN ('none', 'minor', 'major')),
  issue_description TEXT,
  
  -- Step 4: Assigned State
  assigned_road_readiness_state TEXT NOT NULL CHECK (assigned_road_readiness_state IN ('carly_verified', 'the_hub', 'builders_market')),
  
  -- Step 5: Acknowledgement
  acknowledgement_confirmed BOOLEAN NOT NULL,
  acknowledgement_timestamp TIMESTAMPTZ NOT NULL,
  
  -- Metadata
  published_at TIMESTAMPTZ DEFAULT NOW(),
  user_ip_address TEXT,
  user_agent TEXT,
  
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_publish_logs_vehicle ON vehicle_publish_logs(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_publish_logs_user ON vehicle_publish_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_publish_logs_published_at ON vehicle_publish_logs(published_at);

-- Validate publish flow completeness
CREATE OR REPLACE FUNCTION validate_publish_flow_completeness()
RETURNS TRIGGER AS $$
BEGIN
  -- All steps must be completed
  IF NEW.is_running IS NULL 
     OR NEW.is_drivable IS NULL 
     OR NEW.is_legally_operable IS NULL
     OR NEW.inspection_status IS NULL
     OR NEW.issue_severity IS NULL
     OR NEW.assigned_road_readiness_state IS NULL
     OR NEW.acknowledgement_confirmed != true
     OR NEW.acknowledgement_timestamp IS NULL THEN
    RAISE EXCEPTION 'All publish flow steps must be completed';
  END IF;
  
  -- Issue description required if not "none"
  IF NEW.issue_severity != 'none' AND (NEW.issue_description IS NULL OR NEW.issue_description = '') THEN
    RAISE EXCEPTION 'Issue description is required when issue severity is not none';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply validation trigger
DROP TRIGGER IF EXISTS trigger_validate_publish_flow ON vehicle_publish_logs;
CREATE TRIGGER trigger_validate_publish_flow
  BEFORE INSERT ON vehicle_publish_logs
  FOR EACH ROW
  EXECUTE FUNCTION validate_publish_flow_completeness();

-- Prevent bypass: Require publish log entry to list vehicle
CREATE OR REPLACE FUNCTION require_publish_log_before_listing()
RETURNS TRIGGER AS $$
BEGIN
  -- Check if listing is being marked as published
  IF NEW.status = 'published' AND OLD.status != 'published' THEN
    -- Ensure publish log exists
    IF NOT EXISTS (
      SELECT 1 FROM vehicle_publish_logs
      WHERE vehicle_id = NEW.id
      AND published_at >= NEW.updated_at - INTERVAL '5 minutes'
    ) THEN
      RAISE EXCEPTION 'Vehicle must go through publish flow before listing';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply publish log requirement trigger
DROP TRIGGER IF EXISTS trigger_require_publish_log ON vehicle_listings;
CREATE TRIGGER trigger_require_publish_log
  BEFORE UPDATE ON vehicle_listings
  FOR EACH ROW
  EXECUTE FUNCTION require_publish_log_before_listing();

-- Lock condition fields after publish
CREATE OR REPLACE FUNCTION lock_condition_fields_after_publish()
RETURNS TRIGGER AS $$
BEGIN
  -- If vehicle is published, prevent condition changes without re-review
  IF OLD.status = 'published' AND (
    OLD.running IS DISTINCT FROM NEW.running
    OR OLD.inspection_uploaded IS DISTINCT FROM NEW.inspection_uploaded
    OR OLD.issue_severity IS DISTINCT FROM NEW.issue_severity
    OR OLD.road_readiness_state IS DISTINCT FROM NEW.road_readiness_state
  ) THEN
    -- Check if there's an approved condition update request
    IF NOT EXISTS (
      SELECT 1 FROM vehicle_condition_update_requests
      WHERE vehicle_id = NEW.id
      AND status = 'approved'
      AND approved_at > OLD.updated_at
    ) THEN
      RAISE EXCEPTION 'Condition-related fields are locked after publish. Submit update request for review.';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply field lock trigger
DROP TRIGGER IF EXISTS trigger_lock_condition_fields ON vehicle_listings;
CREATE TRIGGER trigger_lock_condition_fields
  BEFORE UPDATE ON vehicle_listings
  FOR EACH ROW
  EXECUTE FUNCTION lock_condition_fields_after_publish();

-- Condition update requests (for post-publish changes)
CREATE TABLE IF NOT EXISTS vehicle_condition_update_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL,
  seller_id UUID NOT NULL,
  
  -- Requested changes
  current_state JSONB NOT NULL, -- Current condition fields
  proposed_state JSONB NOT NULL, -- Proposed changes
  change_reason TEXT NOT NULL,
  
  -- Review
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID,
  review_notes TEXT,
  approved_at TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  FOREIGN KEY (vehicle_id) REFERENCES vehicle_listings(id) ON DELETE CASCADE,
  FOREIGN KEY (seller_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_condition_update_requests_vehicle ON vehicle_condition_update_requests(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_condition_update_requests_status ON vehicle_condition_update_requests(status);

-- Comments
COMMENT ON TABLE vehicle_publish_logs IS 'Audit trail for all marketplace publications';
COMMENT ON TABLE vehicle_condition_update_requests IS 'Requests to update condition after publish (requires review)';
COMMENT ON COLUMN vehicle_publish_logs.acknowledgement_confirmed IS 'User confirmed accuracy statement';
COMMENT ON COLUMN vehicle_publish_logs.assigned_road_readiness_state IS 'Server-assigned state (cannot be overridden by user)';
