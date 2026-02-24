-- Step 1: Check the current table structure
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'users'
ORDER BY ordinal_position;

-- Step 2: If id is not auto-incrementing, we need to fix it first
-- Check if there's a sequence for the id column
SELECT pg_get_serial_sequence('users', 'id');

-- Step 3: If the sequence doesn't exist, create it and set the default
-- First, let's see what the max id is
SELECT COALESCE(MAX(id), 0) + 1 as next_id FROM users;

-- Step 4: Create users with explicit next id values (if needed)
-- But first, let's try the simplest approach - just insert without specifying id at all

-- Create organization first
INSERT INTO organizations (name, address, active)
VALUES ('Smart Cafe', '123 Tech St', true)
ON CONFLICT DO NOTHING;

-- Try inserting users one at a time to see which one fails
-- Super Admin
INSERT INTO users (name, email, role, org_id, password)
VALUES ('Super Admin', 'super@admin.com', 'super_admin', NULL, 'admin123')
ON CONFLICT (email) DO NOTHING;

-- Manager  
INSERT INTO users (name, email, role, org_id, password)
SELECT 'Manager', 'manager@cafe.com', 'admin', o.id, 'admin123'
FROM organizations o WHERE o.name = 'Smart Cafe' LIMIT 1
ON CONFLICT (email) DO NOTHING;

-- Staff
INSERT INTO users (name, email, role, org_id, password)
SELECT 'Staff', 'staff@cafe.com', 'staff', o.id, 'admin123'
FROM organizations o WHERE o.name = 'Smart Cafe' LIMIT 1
ON CONFLICT (email) DO NOTHING;

-- Verify
SELECT id, name, email, role, org_id FROM users;

