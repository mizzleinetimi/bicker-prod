/*
  # Add missing increment_views function

  The application is failing because the increment_views function is missing from the database.
  This function is called when viewing clips to increment the view count.
*/

-- Create function to increment views (if it doesn't exist)
CREATE OR REPLACE FUNCTION increment_views(clip_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE clips 
  SET views = views + 1 
  WHERE id = clip_id AND is_flagged = false;
END;
$$ LANGUAGE plpgsql;

-- Also ensure the clips_search_vector function exists for full-text search
CREATE OR REPLACE FUNCTION clips_search_vector(title text, tags text[])
RETURNS tsvector AS $$
BEGIN
  RETURN to_tsvector('english', title || ' ' || COALESCE(array_to_string(tags, ' '), ''));
END;
$$ LANGUAGE plpgsql IMMUTABLE;