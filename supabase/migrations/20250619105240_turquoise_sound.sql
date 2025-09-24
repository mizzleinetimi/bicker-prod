/*
  # Add username and user_id columns to clips table

  1. Changes
    - Add `user_id` column to store the ID of the user who created the clip
    - Add `username` column to store the username of the creator
    - Both columns are optional (nullable) for backward compatibility with anonymous clips

  2. Security
    - No changes to existing policies needed
    - Anonymous clips will have null values for these fields
*/

-- Add user_id column to reference the user who created the clip
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clips' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE clips ADD COLUMN user_id uuid REFERENCES auth.users(id);
  END IF;
END $$;

-- Add username column to store the creator's username
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clips' AND column_name = 'username'
  ) THEN
    ALTER TABLE clips ADD COLUMN username text;
  END IF;
END $$;

-- Create index for user_id lookups
CREATE INDEX IF NOT EXISTS clips_user_id_idx ON clips (user_id);

-- Create index for username searches
CREATE INDEX IF NOT EXISTS clips_username_idx ON clips (username);