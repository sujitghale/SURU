# Schema Mismatch Fix

Your database uses UUIDs and references `auth.users(id)`, but our code expects integer IDs.

## Quick Fix: Create Users in Database

Since your `users` table references `auth.users(id)`, you need to:

1. Get the UUIDs from Supabase Auth for your users
2. Insert them into your `users` table with those UUIDs

Run this SQL:

```sql
-- First, get the UUIDs from auth.users for your email addresses
-- Run this to see the UUIDs:
SELECT id, email FROM auth.users 
WHERE email IN ('super@admin.com', 'manager@cafe.com', 'staff@cafe.com');

-- Then use those UUIDs to insert into your users table
-- Replace the UUIDs below with the actual ones from the query above

-- Get or create organization
INSERT INTO organizations (id, name, address, active)
VALUES ('00000000-0000-0000-0000-000000000001', 'Smart Cafe', '123 Tech St', true)
ON CONFLICT (id) DO NOTHING;

-- Insert users (replace UUIDs with actual ones from auth.users)
-- Super Admin
INSERT INTO users (id, org_id, name, email, role, active)
SELECT 
  au.id,
  NULL,
  'Super Admin',
  'super@admin.com',
  'super_admin',
  true
FROM auth.users au
WHERE au.email = 'super@admin.com'
ON CONFLICT (id) DO UPDATE 
SET name = 'Super Admin', role = 'super_admin';

-- Manager
INSERT INTO users (id, org_id, name, email, role, active)
SELECT 
  au.id,
  '00000000-0000-0000-0000-000000000001',
  'Manager',
  'manager@cafe.com',
  'admin',
  true
FROM auth.users au
WHERE au.email = 'manager@cafe.com'
ON CONFLICT (id) DO UPDATE 
SET name = 'Manager', role = 'admin', org_id = '00000000-0000-0000-0000-000000000001';

-- Staff
INSERT INTO users (id, org_id, name, email, role, active)
SELECT 
  au.id,
  '00000000-0000-0000-0000-000000000001',
  'Staff',
  'staff@cafe.com',
  'staff',
  true
FROM auth.users au
WHERE au.email = 'staff@cafe.com'
ON CONFLICT (id) DO UPDATE 
SET name = 'Staff', role = 'staff', org_id = '00000000-0000-0000-0000-000000000001';

-- Verify
SELECT u.id, u.name, u.email, u.role, u.org_id, au.email as auth_email
FROM users u
JOIN auth.users au ON u.id = au.id;
```

This will create the user records in your database using the UUIDs from Supabase Auth.

