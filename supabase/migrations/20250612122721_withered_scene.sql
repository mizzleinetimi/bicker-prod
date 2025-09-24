/*
  # Fix missing database function and search functionality

  1. Functions
    - Create increment_views function (missing from current schema)
    - Create clips_search_vector function for full-text search
    - Add missing indexes

  2. Storage
    - Instructions for storage bucket setup
*/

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

-- Ensure all required indexes exist
CREATE INDEX IF NOT EXISTS clips_fulltext_idx
  ON clips USING GIN (clips_search_vector(title, tags));

CREATE INDEX IF NOT EXISTS clips_slug_idx ON clips (slug);
CREATE INDEX IF NOT EXISTS clips_tags_idx ON clips USING GIN (tags);
CREATE INDEX IF NOT EXISTS clips_created_at_idx ON clips (created_at DESC);
CREATE INDEX IF NOT EXISTS clips_views_idx ON clips (views DESC);