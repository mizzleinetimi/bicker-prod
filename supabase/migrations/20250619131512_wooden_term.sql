-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create users table (extends auth.users)
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  username text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Users policies (with existence checks)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'users' 
    AND policyname = 'Users can read own data'
  ) THEN
    CREATE POLICY "Users can read own data"
      ON users
      FOR SELECT
      TO authenticated
      USING (auth.uid() = id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'users' 
    AND policyname = 'Users can update own data'
  ) THEN
    CREATE POLICY "Users can update own data"
      ON users
      FOR UPDATE
      TO authenticated
      USING (auth.uid() = id)
      WITH CHECK (auth.uid() = id);
  END IF;
END $$;

-- Create clips table
CREATE TABLE IF NOT EXISTS clips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  tags text[] DEFAULT '{}',
  file_url text NOT NULL,
  file_url_mp3 text,
  file_mp4_url text,
  thumb_url text,
  duration_s integer NOT NULL CHECK (duration_s > 0 AND duration_s <= 10),
  created_at timestamptz DEFAULT now(),
  views integer DEFAULT 0,
  is_flagged boolean DEFAULT false,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  username text
);

ALTER TABLE clips ENABLE ROW LEVEL SECURITY;

-- Clips policies (with existence checks)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'clips' 
    AND policyname = 'Public can read non-flagged clips'
  ) THEN
    CREATE POLICY "Public can read non-flagged clips"
      ON clips
      FOR SELECT
      TO public
      USING (is_flagged = false);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'clips' 
    AND policyname = 'Anyone can create clips'
  ) THEN
    CREATE POLICY "Anyone can create clips"
      ON clips
      FOR INSERT
      TO public
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'clips' 
    AND policyname = 'Allow view count updates'
  ) THEN
    CREATE POLICY "Allow view count updates"
      ON clips
      FOR UPDATE
      TO public
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

-- Create bookmarks table
CREATE TABLE IF NOT EXISTS bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  clip_id uuid NOT NULL REFERENCES clips(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, clip_id)
);

ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;

-- Bookmarks policies (with existence checks)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'bookmarks' 
    AND policyname = 'Users can read their own bookmarks'
  ) THEN
    CREATE POLICY "Users can read their own bookmarks"
      ON bookmarks
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'bookmarks' 
    AND policyname = 'Users can create bookmarks'
  ) THEN
    CREATE POLICY "Users can create bookmarks"
      ON bookmarks
      FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'bookmarks' 
    AND policyname = 'Users can delete their own bookmarks'
  ) THEN
    CREATE POLICY "Users can delete their own bookmarks"
      ON bookmarks
      FOR DELETE
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'bookmarks' 
    AND policyname = 'Users can manage their own bookmarks'
  ) THEN
    CREATE POLICY "Users can manage their own bookmarks"
      ON bookmarks
      FOR ALL
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS clips_created_at_idx ON clips (created_at DESC);
CREATE INDEX IF NOT EXISTS clips_slug_idx ON clips (slug);
CREATE INDEX IF NOT EXISTS clips_tags_idx ON clips USING GIN (tags);
CREATE INDEX IF NOT EXISTS clips_views_idx ON clips (views DESC);
CREATE INDEX IF NOT EXISTS clips_user_id_idx ON clips (user_id);
CREATE INDEX IF NOT EXISTS clips_username_idx ON clips (username);

CREATE INDEX IF NOT EXISTS bookmarks_user_id_idx ON bookmarks (user_id);
CREATE INDEX IF NOT EXISTS bookmarks_clip_id_idx ON bookmarks (clip_id);
CREATE INDEX IF NOT EXISTS bookmarks_created_at_idx ON bookmarks (created_at DESC);

-- Create full-text search function
CREATE OR REPLACE FUNCTION clips_search_vector(title text, tags text[])
RETURNS tsvector AS $$
BEGIN
  RETURN to_tsvector('english', title || ' ' || array_to_string(tags, ' '));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Create full-text search index
CREATE INDEX IF NOT EXISTS clips_fulltext_idx ON clips USING GIN (clips_search_vector(title, tags));

-- Create increment_views function
CREATE OR REPLACE FUNCTION increment_views(clip_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE clips 
  SET views = views + 1 
  WHERE id = clip_id AND is_flagged = false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create toggle_bookmark function
CREATE OR REPLACE FUNCTION toggle_bookmark(p_clip_id uuid)
RETURNS boolean AS $$
DECLARE
  bookmark_exists boolean;
  current_user_id uuid;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  -- Check if user is authenticated
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated to bookmark clips';
  END IF;
  
  -- Check if bookmark exists
  SELECT EXISTS(
    SELECT 1 FROM bookmarks 
    WHERE user_id = current_user_id AND clip_id = p_clip_id
  ) INTO bookmark_exists;
  
  IF bookmark_exists THEN
    -- Remove bookmark
    DELETE FROM bookmarks 
    WHERE user_id = current_user_id AND clip_id = p_clip_id;
    RETURN false;
  ELSE
    -- Add bookmark
    INSERT INTO bookmarks (user_id, clip_id) 
    VALUES (current_user_id, p_clip_id);
    RETURN true;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create handle_new_clip function (placeholder for future use)
CREATE OR REPLACE FUNCTION handle_new_clip()
RETURNS trigger AS $$
BEGIN
  -- Future: Add any post-processing logic here
  -- For now, just return the new record
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for new clips (drop first to avoid conflicts)
DROP TRIGGER IF EXISTS on_new_clip ON clips;
CREATE TRIGGER on_new_clip
  AFTER INSERT ON clips
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_clip();

-- Create storage bucket (if not exists)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'clips', 
  'clips', 
  true, 
  52428800, -- 50MB limit
  ARRAY['audio/webm', 'audio/mp3', 'audio/mpeg', 'video/mp4']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for clips bucket (using DROP IF EXISTS approach)
-- This approach is safer as it doesn't rely on checking system tables

-- Drop existing policies if they exist (no error if they don't exist)
DROP POLICY IF EXISTS "Public can read clips" ON storage.objects;
DROP POLICY IF EXISTS "Public can upload clips" ON storage.objects;
DROP POLICY IF EXISTS "Public can update clips" ON storage.objects;
DROP POLICY IF EXISTS "Public can delete clips" ON storage.objects;

-- Create storage policies
CREATE POLICY "Public can read clips" ON storage.objects
FOR SELECT TO public
USING (bucket_id = 'clips');

CREATE POLICY "Public can upload clips" ON storage.objects
FOR INSERT TO public
WITH CHECK (bucket_id = 'clips');

CREATE POLICY "Public can update clips" ON storage.objects
FOR UPDATE TO public
USING (bucket_id = 'clips')
WITH CHECK (bucket_id = 'clips');

CREATE POLICY "Public can delete clips" ON storage.objects
FOR DELETE TO public
USING (bucket_id = 'clips');

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;

-- Insert some sample data for testing (optional)
DO $$
BEGIN
  -- Only insert if no clips exist
  IF NOT EXISTS (SELECT 1 FROM clips LIMIT 1) THEN
    INSERT INTO clips (slug, title, tags, file_url, duration_s, views) VALUES
    ('sample-clip-1', 'Welcome to Bickqr', ARRAY['welcome', 'intro'], 'https://example.com/sample.webm', 5, 10),
    ('sample-clip-2', 'Test Audio Clip', ARRAY['test', 'demo'], 'https://example.com/test.webm', 3, 25);
  END IF;
END $$;