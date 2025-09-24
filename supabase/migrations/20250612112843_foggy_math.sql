/*
  # Create clips table for Bickqr

  1. New Tables
    - `clips`
      - `id` (uuid, primary key)
      - `slug` (text, unique)
      - `title` (text)
      - `tags` (text array)
      - `file_url` (text)
      - `duration_s` (integer)
      - `created_at` (timestamptz)
      - `views` (integer, default 0)
      - `is_flagged` (boolean, default false)

  2. Security
    - Enable RLS on `clips` table
    - Add policy for public read access to non-flagged clips
    - Add policy for authenticated users to create clips

  3. Functions
    - Create function to increment views
    - Create immutable function for full-text search
    - Create full-text search index for title and tags
*/

CREATE TABLE IF NOT EXISTS clips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  tags text[] DEFAULT '{}',
  file_url text NOT NULL,
  duration_s integer NOT NULL CHECK (duration_s > 0 AND duration_s <= 10),
  created_at timestamptz DEFAULT now(),
  views integer DEFAULT 0,
  is_flagged boolean DEFAULT false
);

ALTER TABLE clips ENABLE ROW LEVEL SECURITY;

-- Allow public read access to non-flagged clips
CREATE POLICY "Public can read non-flagged clips"
  ON clips
  FOR SELECT
  TO public
  USING (is_flagged = false);

-- Allow anyone to create clips (for now - in production you might want authentication)
CREATE POLICY "Anyone can create clips"
  ON clips
  FOR INSERT
  TO public
  WITH CHECK (true);

-- Create function to increment views
CREATE OR REPLACE FUNCTION increment_views(clip_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE clips 
  SET views = views + 1 
  WHERE id = clip_id AND is_flagged = false;
END;
$$ LANGUAGE plpgsql;

-- Create immutable function for full-text search
CREATE OR REPLACE FUNCTION clips_search_vector(title text, tags text[])
RETURNS tsvector AS $$
BEGIN
  RETURN to_tsvector('english', title || ' ' || COALESCE(array_to_string(tags, ' '), ''));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Create full-text search index using the immutable function
CREATE INDEX IF NOT EXISTS clips_fulltext_idx
  ON clips USING GIN (clips_search_vector(title, tags));

-- Create index for slug lookups
CREATE INDEX IF NOT EXISTS clips_slug_idx ON clips (slug);

-- Create index for tag searches
CREATE INDEX IF NOT EXISTS clips_tags_idx ON clips USING GIN (tags);

-- Create index for created_at ordering
CREATE INDEX IF NOT EXISTS clips_created_at_idx ON clips (created_at DESC);

-- Create index for views ordering (for trending)
CREATE INDEX IF NOT EXISTS clips_views_idx ON clips (views DESC);