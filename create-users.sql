-- Run this SQL in Supabase SQL Editor to create user records in the database
-- Users already exist in Supabase Auth, we just need to add them to our database

-- First, create organization if it doesn't exist
INSERT INTO organizations (name, address, active)
VALUES ('Smart Cafe', '123 Tech St', true)
ON CONFLICT DO NOTHING;

-- Create Super Admin user (no org_id)
INSERT INTO users (name, email, password, role, org_id)
VALUES ('Super Admin', 'super@admin.com', 'admin123', 'super_admin', NULL)
ON CONFLICT (email) DO UPDATE 
SET name = 'Super Admin', role = 'super_admin', password = 'admin123';

-- Create Manager user (with org)
INSERT INTO users (name, email, password, role, org_id)
SELECT 
  'Manager', 
  'manager@cafe.com', 
  'admin123', 
  'admin', 
  o.id
FROM organizations o
WHERE o.name = 'Smart Cafe'
LIMIT 1
ON CONFLICT (email) DO UPDATE 
SET name = 'Manager', 
    role = 'admin', 
    password = 'admin123',
    org_id = (SELECT id FROM organizations WHERE name = 'Smart Cafe' LIMIT 1);

-- Create Staff user (with org)
INSERT INTO users (name, email, password, role, org_id)
SELECT 
  'Staff', 
  'staff@cafe.com', 
  'admin123', 
  'staff', 
  o.id
FROM organizations o
WHERE o.name = 'Smart Cafe'
LIMIT 1
ON CONFLICT (email) DO UPDATE 
SET name = 'Staff', 
    role = 'staff', 
    password = 'admin123',
    org_id = (SELECT id FROM organizations WHERE name = 'Smart Cafe' LIMIT 1);

-- Verify users were created
SELECT id, name, email, role, org_id FROM users ORDER BY id;

