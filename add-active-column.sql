-- Add active column to users table
-- Run this in Supabase SQL Editor

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true NOT NULL;

-- Update existing users to be active by default
UPDATE users SET active = true WHERE active IS NULL;

-- Add a comment to document the column
COMMENT ON COLUMN users.active IS 'User active status - can be toggled by admin';

