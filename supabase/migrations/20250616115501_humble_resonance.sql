/*
  # Add MP3 URL column to clips table

  1. Changes
    - Add `file_url_mp3` column to store MP3 file URLs
    - Column is optional (nullable) for backward compatibility
    - Add policy to allow view count updates for MP3 downloads

  2. Security
    - Update existing policies to handle MP3 URLs
*/

-- Add MP3 URL column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clips' AND column_name = 'file_url_mp3'
  ) THEN
    ALTER TABLE clips ADD COLUMN file_url_mp3 text;
  END IF;
END $$;

-- Allow view count updates (ensure this policy exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'clips' AND policyname = 'Allow view count updates'
  ) THEN
    CREATE POLICY "Allow view count updates"
      ON clips
      FOR UPDATE
      TO public
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;