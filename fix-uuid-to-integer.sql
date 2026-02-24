-- Quick Fix: Convert UUID org_id columns to INTEGER
-- This fixes the "invalid input syntax for type uuid: '183'" error
-- Run this in Supabase SQL Editor

-- First, check what types you currently have:
SELECT 
    table_name,
    column_name, 
    data_type,
    udt_name
FROM information_schema.columns 
WHERE table_name IN ('orders', 'menu_items', 'inventory', 'users')
  AND column_name = 'org_id';

-- If the columns are UUID type, run the conversion below
-- If they're already INTEGER, you can skip this script

-- IMPORTANT: This assumes your organizations.id is INTEGER (serial)
-- If organizations.id is UUID, you'll need a different approach

-- Fix orders.org_id: Convert UUID to INTEGER
-- This preserves existing data by matching UUID strings to organization IDs
ALTER TABLE orders 
ALTER COLUMN org_id TYPE INTEGER 
USING (
    CASE 
        WHEN org_id::text ~ '^[0-9]+$' THEN org_id::text::INTEGER
        ELSE (SELECT id FROM organizations WHERE id::text = org_id::text LIMIT 1)
    END
);

-- Fix menu_items.org_id
ALTER TABLE menu_items 
ALTER COLUMN org_id TYPE INTEGER 
USING (
    CASE 
        WHEN org_id::text ~ '^[0-9]+$' THEN org_id::text::INTEGER
        ELSE (SELECT id FROM organizations WHERE id::text = org_id::text LIMIT 1)
END
);

-- Fix inventory.org_id
ALTER TABLE inventory 
ALTER COLUMN org_id TYPE INTEGER 
USING (
    CASE 
        WHEN org_id::text ~ '^[0-9]+$' THEN org_id::text::INTEGER
        ELSE (SELECT id FROM organizations WHERE id::text = org_id::text LIMIT 1)
    END
);

-- Note: users.org_id should already be INTEGER (183), so it might not need changing
-- But if it's UUID, uncomment below:
-- ALTER TABLE users 
-- ALTER COLUMN org_id TYPE INTEGER 
-- USING (
--     CASE 
--         WHEN org_id::text ~ '^[0-9]+$' THEN org_id::text::INTEGER
--         ELSE (SELECT id FROM organizations WHERE id::text = org_id::text LIMIT 1)
--     END
-- );

-- Verify the fix
SELECT 
    table_name,
    column_name, 
    data_type,
    udt_name
FROM information_schema.columns 
WHERE table_name IN ('orders', 'menu_items', 'inventory', 'users')
  AND column_name = 'org_id';

-- All org_id columns should now be "integer" type

