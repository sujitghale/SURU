-- Add esewa_merchant_code column to organizations table
-- Run this in Supabase SQL Editor

ALTER TABLE organizations 
ADD COLUMN IF NOT EXISTS esewa_merchant_code TEXT;

-- Add a comment to document the column
COMMENT ON COLUMN organizations.esewa_merchant_code IS 'eSewa merchant code for this organization. Each cafe can have its own merchant code.';

