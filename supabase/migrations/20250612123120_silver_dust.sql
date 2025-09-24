-- Ensure the increment_views function exists
CREATE OR REPLACE FUNCTION increment_views(clip_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE clips 
  SET views = views + 1 
  WHERE id = clip_id AND is_flagged = false;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission to public (anon users)
GRANT EXECUTE ON FUNCTION increment_views(uuid) TO public;
GRANT EXECUTE ON FUNCTION increment_views(uuid) TO anon;