/*
  # Add bookmarks feature for signed-in users

  1. New Tables
    - `bookmarks`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `clip_id` (uuid, foreign key to clips)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on `bookmarks` table
    - Add policy for users to manage their own bookmarks

  3. Indexes
    - Create indexes for efficient lookups
    - Unique constraint to prevent duplicate bookmarks
*/

-- Create bookmarks table
CREATE TABLE IF NOT EXISTS bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  clip_id uuid NOT NULL REFERENCES clips(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, clip_id)
);

-- Enable RLS
ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;

-- Allow users to manage their own bookmarks
CREATE POLICY "Users can manage their own bookmarks"
  ON bookmarks
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create indexes for efficient lookups
CREATE INDEX IF NOT EXISTS bookmarks_user_id_idx ON bookmarks (user_id);
CREATE INDEX IF NOT EXISTS bookmarks_clip_id_idx ON bookmarks (clip_id);
CREATE INDEX IF NOT EXISTS bookmarks_created_at_idx ON bookmarks (created_at DESC);

-- Function to toggle bookmark
CREATE OR REPLACE FUNCTION toggle_bookmark(p_clip_id uuid)
RETURNS boolean AS $$
DECLARE
  bookmark_exists boolean;
BEGIN
  -- Check if bookmark already exists
  SELECT EXISTS(
    SELECT 1 FROM bookmarks 
    WHERE user_id = auth.uid() AND clip_id = p_clip_id
  ) INTO bookmark_exists;
  
  IF bookmark_exists THEN
    -- Remove bookmark
    DELETE FROM bookmarks 
    WHERE user_id = auth.uid() AND clip_id = p_clip_id;
    RETURN false;
  ELSE
    -- Add bookmark
    INSERT INTO bookmarks (user_id, clip_id) 
    VALUES (auth.uid(), p_clip_id);
    RETURN true;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION toggle_bookmark(uuid) TO authenticated;