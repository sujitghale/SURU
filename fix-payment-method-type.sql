-- Fix payment_method column to use enum type instead of varchar
-- Run this in Supabase SQL Editor

-- Step 1: Create the payment_method enum type (if it doesn't exist)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
        CREATE TYPE payment_method AS ENUM ('cash', 'card', 'qr');
    END IF;
END $$;

-- Step 2: Convert the existing varchar column to enum type
-- First, we need to handle any invalid values (if any exist)
-- Then convert the column type

DO $$
BEGIN
    -- Check if column exists and is varchar
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'orders' 
        AND column_name = 'payment_method'
        AND udt_name = 'varchar'
    ) THEN
        -- Convert varchar to enum
        -- First, update any invalid values to NULL
        UPDATE orders 
        SET payment_method = NULL 
        WHERE payment_method IS NOT NULL 
        AND payment_method NOT IN ('cash', 'card', 'qr');
        
        -- Now convert the column type
        ALTER TABLE orders 
        ALTER COLUMN payment_method TYPE payment_method 
        USING payment_method::payment_method;
        
        RAISE NOTICE 'Column payment_method converted to enum type';
    ELSE
        RAISE NOTICE 'Column payment_method is already enum type or does not exist';
    END IF;
END $$;

-- Step 3: Verify the column type
SELECT 
    column_name, 
    data_type, 
    udt_name
FROM information_schema.columns 
WHERE table_name = 'orders' 
  AND column_name = 'payment_method';

-- Expected result: udt_name should be 'payment_method' (not 'varchar')

