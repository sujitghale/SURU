-- Add phone column to users table
-- Run this in Supabase SQL Editor

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS phone TEXT;

-- Add a comment to document the column
COMMENT ON COLUMN users.phone IS 'Optional phone number for staff members';

