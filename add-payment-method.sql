-- Add payment method enum and column to orders table
-- Run this in Supabase SQL Editor

-- Step 1: Create the payment_method enum type (if it doesn't exist)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
        CREATE TYPE payment_method AS ENUM ('cash', 'card', 'qr');
    END IF;
END $$;

-- Step 2: Add payment_method column to orders table (if it doesn't exist)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'orders' 
        AND column_name = 'payment_method'
    ) THEN
        ALTER TABLE orders ADD COLUMN payment_method payment_method;
    END IF;
END $$;

-- Step 3: Verify the column was added
SELECT 
    column_name, 
    data_type, 
    udt_name
FROM information_schema.columns 
WHERE table_name = 'orders' 
  AND column_name = 'payment_method';

