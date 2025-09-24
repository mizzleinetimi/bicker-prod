/*
  # Add bookmarks table and functions

  1. New Tables
    - `bookmarks`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `clip_id` (uuid, foreign key to clips)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on `bookmarks` table
    - Add policies for authenticated users to manage their own bookmarks

  3. Functions
    - `toggle_bookmark` function to add/remove bookmarks
    - Returns boolean indicating if clip is now bookmarked
*/

-- Create bookmarks table if it doesn't exist
CREATE TABLE IF NOT EXISTS bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  clip_id uuid NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, clip_id)
);

-- Add foreign key constraints
DO $$
BEGIN
  -- Add foreign key to auth.users if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'bookmarks_user_id_fkey'
  ) THEN
    ALTER TABLE bookmarks ADD CONSTRAINT bookmarks_user_id_fkey 
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;

  -- Add foreign key to clips if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'bookmarks_clip_id_fkey'
  ) THEN
    ALTER TABLE bookmarks ADD CONSTRAINT bookmarks_clip_id_fkey 
    FOREIGN KEY (clip_id) REFERENCES clips(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Enable RLS
ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can read their own bookmarks" ON bookmarks;
DROP POLICY IF EXISTS "Users can create bookmarks" ON bookmarks;
DROP POLICY IF EXISTS "Users can delete their own bookmarks" ON bookmarks;
DROP POLICY IF EXISTS "Users can manage their own bookmarks" ON bookmarks;

-- Create comprehensive RLS policies
CREATE POLICY "Users can read their own bookmarks"
  ON bookmarks
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create bookmarks"
  ON bookmarks
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own bookmarks"
  ON bookmarks
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own bookmarks"
  ON bookmarks
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS bookmarks_user_id_idx ON bookmarks(user_id);
CREATE INDEX IF NOT EXISTS bookmarks_clip_id_idx ON bookmarks(clip_id);
CREATE INDEX IF NOT EXISTS bookmarks_created_at_idx ON bookmarks(created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS bookmarks_user_id_clip_id_key ON bookmarks(user_id, clip_id);

-- Create or replace toggle_bookmark function
CREATE OR REPLACE FUNCTION toggle_bookmark(p_clip_id uuid)
RETURNS boolean AS $$
DECLARE
  v_user_id uuid;
  v_is_bookmarked boolean;
BEGIN
  -- Get the current user ID
  v_user_id := auth.uid();
  
  -- Check if user is authenticated
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated to bookmark clips';
  END IF;

  -- Check if the clip is already bookmarked
  SELECT EXISTS (
    SELECT 1
    FROM bookmarks
    WHERE user_id = v_user_id AND clip_id = p_clip_id
  ) INTO v_is_bookmarked;

  -- Toggle bookmark status
  IF v_is_bookmarked THEN
    -- Remove bookmark
    DELETE FROM bookmarks
    WHERE user_id = v_user_id AND clip_id = p_clip_id;
    RETURN FALSE;
  ELSE
    -- Add bookmark
    INSERT INTO bookmarks (user_id, clip_id)
    VALUES (v_user_id, p_clip_id)
    ON CONFLICT (user_id, clip_id) DO NOTHING;
    RETURN TRUE;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION toggle_bookmark(uuid) TO authenticated;