-- Fix Schema Type Mismatch: Convert UUID columns to INTEGER
-- This fixes the "invalid input syntax for type uuid" error
-- Run this in Supabase SQL Editor

-- IMPORTANT: This will only work if your columns are UUID type
-- If they're already INTEGER, this will fail - that's okay, skip those commands

-- Step 1: Check current types (run this first to see what you have)
SELECT 
    table_name,
    column_name, 
    data_type, 
    udt_name
FROM information_schema.columns 
WHERE table_name IN ('organizations', 'users', 'orders', 'menu_items', 'inventory')
  AND column_name IN ('id', 'org_id')
ORDER BY table_name, ordinal_position;

-- Step 2: If org_id columns are UUID, convert them to INTEGER
-- This will only work if the columns are UUID type

-- Fix orders.org_id (if it's UUID)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'orders' 
        AND column_name = 'org_id' 
        AND udt_name = 'uuid'
    ) THEN
        -- Convert UUID to INTEGER by creating a new column, copying data, dropping old, renaming
        ALTER TABLE orders ADD COLUMN org_id_new INTEGER;
        UPDATE orders SET org_id_new = (SELECT id FROM organizations WHERE organizations.id::text = orders.org_id::text LIMIT 1);
        ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_org_id_fkey;
        ALTER TABLE orders DROP COLUMN org_id;
        ALTER TABLE orders RENAME COLUMN org_id_new TO org_id;
        ALTER TABLE orders ADD CONSTRAINT orders_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id);
    END IF;
END $$;

-- Fix menu_items.org_id (if it's UUID)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'menu_items' 
        AND column_name = 'org_id' 
        AND udt_name = 'uuid'
    ) THEN
        ALTER TABLE menu_items ADD COLUMN org_id_new INTEGER;
        UPDATE menu_items SET org_id_new = (SELECT id FROM organizations WHERE organizations.id::text = menu_items.org_id::text LIMIT 1);
        ALTER TABLE menu_items DROP CONSTRAINT IF EXISTS menu_items_org_id_fkey;
        ALTER TABLE menu_items DROP COLUMN org_id;
        ALTER TABLE menu_items RENAME COLUMN org_id_new TO org_id;
        ALTER TABLE menu_items ADD CONSTRAINT menu_items_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id);
    END IF;
END $$;

-- Fix inventory.org_id (if it's UUID)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'inventory' 
        AND column_name = 'org_id' 
        AND udt_name = 'uuid'
    ) THEN
        ALTER TABLE inventory ADD COLUMN org_id_new INTEGER;
        UPDATE inventory SET org_id_new = (SELECT id FROM organizations WHERE organizations.id::text = inventory.org_id::text LIMIT 1);
        ALTER TABLE inventory DROP CONSTRAINT IF EXISTS inventory_org_id_fkey;
        ALTER TABLE inventory DROP COLUMN org_id;
        ALTER TABLE inventory RENAME COLUMN org_id_new TO org_id;
        ALTER TABLE inventory ADD CONSTRAINT inventory_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id);
    END IF;
END $$;

-- Fix users.org_id (if it's UUID)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'users' 
        AND column_name = 'org_id' 
        AND udt_name = 'uuid'
    ) THEN
        ALTER TABLE users ADD COLUMN org_id_new INTEGER;
        UPDATE users SET org_id_new = (SELECT id FROM organizations WHERE organizations.id::text = users.org_id::text LIMIT 1);
        ALTER TABLE users DROP CONSTRAINT IF EXISTS users_org_id_fkey;
        ALTER TABLE users DROP COLUMN org_id;
        ALTER TABLE users RENAME COLUMN org_id_new TO org_id;
        ALTER TABLE users ADD CONSTRAINT users_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id);
    END IF;
END $$;

-- Step 3: Verify the fix
SELECT 
    table_name,
    column_name, 
    data_type, 
    udt_name
FROM information_schema.columns 
WHERE table_name IN ('organizations', 'users', 'orders', 'menu_items', 'inventory')
  AND column_name IN ('id', 'org_id')
ORDER BY table_name, ordinal_position;

-- Expected result: All org_id columns should be "integer" type, not "uuid"

