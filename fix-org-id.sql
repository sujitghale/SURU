-- Fix Manager Organization ID
-- Run this in Supabase SQL Editor to fix the "No Organization ID" error
-- This script will create the organization and assign it to the manager user

-- Step 1: Create organization if it doesn't exist
INSERT INTO organizations (name, address, active)
VALUES ('Smart Cafe', '123 Tech St', true)
ON CONFLICT DO NOTHING;

-- Step 2: Get the organization ID (for verification)
SELECT id, name, address FROM organizations WHERE name = 'Smart Cafe';

-- Step 3: Update manager user to have the organization ID
-- This will set org_id for manager@cafe.com
UPDATE users 
SET org_id = (SELECT id FROM organizations WHERE name = 'Smart Cafe' LIMIT 1)
WHERE email = 'manager@cafe.com';

-- Step 4: Also update staff user if needed
UPDATE users 
SET org_id = (SELECT id FROM organizations WHERE name = 'Smart Cafe' LIMIT 1)
WHERE email = 'staff@cafe.com';

-- Step 5: Verify the fix - both users should now have org_id set
SELECT 
  u.id, 
  u.name, 
  u.email, 
  u.role, 
  u.org_id,
  o.name as org_name,
  o.address as org_address
FROM users u
LEFT JOIN organizations o ON u.org_id = o.id
WHERE u.email IN ('manager@cafe.com', 'staff@cafe.com');

-- Expected result: 
-- Both users should have org_id set (not null) and org_name should be 'Smart Cafe'
-- If org_id is still null, the organization might not have been created. Check Step 2 results.

