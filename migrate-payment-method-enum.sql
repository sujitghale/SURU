-- Migration script to update payment_method enum to only include 'cash' and 'khalti'
-- Run this in Supabase SQL Editor

-- Step 1: Create a new enum with only the values we want
CREATE TYPE payment_method_new AS ENUM ('cash', 'khalti');

-- Step 2: Update the orders table to use the new enum
-- First, convert any old payment methods to NULL or a default value
-- (This handles any existing orders with old payment methods)
UPDATE orders 
SET payment_method = NULL 
WHERE payment_method NOT IN ('cash', 'khalti');

-- Step 3: Alter the column to use the new enum type
ALTER TABLE orders 
  ALTER COLUMN payment_method TYPE payment_method_new 
  USING CASE 
    WHEN payment_method::text = 'cash' THEN 'cash'::payment_method_new
    WHEN payment_method::text = 'khalti' THEN 'khalti'::payment_method_new
    ELSE NULL
  END;

-- Step 4: Drop the old enum type
DROP TYPE payment_method;

-- Step 5: Rename the new enum to the original name
ALTER TYPE payment_method_new RENAME TO payment_method;

-- Step 6: Verify the migration
SELECT enumlabel 
FROM pg_enum 
WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'payment_method')
ORDER BY enumsortorder;

-- Expected output should show:
-- cash
-- khalti

