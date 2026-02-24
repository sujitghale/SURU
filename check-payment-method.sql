-- Check if payment_method column exists in orders table
-- Run this in Supabase SQL Editor to verify

-- Check if the enum type exists
SELECT 
    typname as enum_name,
    typtype as type_type
FROM pg_type 
WHERE typname = 'payment_method';

-- Check if the column exists in orders table
SELECT 
    column_name, 
    data_type, 
    udt_name,
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'orders' 
  AND column_name = 'payment_method';

-- If both queries return results, the payment method is set up correctly
-- If they return empty, you need to run add-payment-method.sql

