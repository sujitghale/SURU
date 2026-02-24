-- Fix Manager Login: Create user record in database
-- Run this in Supabase SQL Editor if manager@cafe.com login fails

-- Step 1: Check if organization exists, create if not
INSERT INTO organizations (id, name, address, active)
VALUES ('00000000-0000-0000-0000-000000000001', 'Smart Cafe', '123 Tech St', true)
ON CONFLICT (id) DO NOTHING;

-- Step 2: Get the UUID from auth.users for manager@cafe.com
-- This will show you the UUID that should be used
SELECT id, email, created_at 
FROM auth.users 
WHERE email = 'manager@cafe.com';

-- Step 3: Insert manager user using UUID from auth.users
-- Replace the UUID below with the actual UUID from Step 2
INSERT INTO users (id, org_id, name, email, role, active)
SELECT 
  au.id,
  '00000000-0000-0000-0000-000000000001'::uuid,
  'Manager',
  'manager@cafe.com',
  'admin',
  true
FROM auth.users au
WHERE au.email = 'manager@cafe.com'
ON CONFLICT (id) DO UPDATE 
SET 
  name = 'Manager', 
  role = 'admin', 
  org_id = '00000000-0000-0000-0000-000000000001'::uuid,
  active = true;

-- Step 4: Verify the user was created
SELECT 
  u.id, 
  u.name, 
  u.email, 
  u.role, 
  u.org_id,
  o.name as org_name,
  au.email as auth_email,
  u.active
FROM users u
LEFT JOIN organizations o ON u.org_id = o.id
JOIN auth.users au ON u.id = au.id
WHERE u.email = 'manager@cafe.com';

-- If you also need to create staff user:
INSERT INTO users (id, org_id, name, email, role, active)
SELECT 
  au.id,
  '00000000-0000-0000-0000-000000000001'::uuid,
  'Staff',
  'staff@cafe.com',
  'staff',
  true
FROM auth.users au
WHERE au.email = 'staff@cafe.com'
ON CONFLICT (id) DO UPDATE 
SET 
  name = 'Staff', 
  role = 'staff', 
  org_id = '00000000-0000-0000-0000-000000000001'::uuid,
  active = true;

