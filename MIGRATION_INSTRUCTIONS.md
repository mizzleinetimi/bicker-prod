# Database Migration Instructions

The application is failing because the `clips` table doesn't exist in your Supabase database yet. You need to apply the migration manually.

## Steps to Apply the Migration:

1. **Go to your Supabase Dashboard**
   - Visit https://supabase.com/dashboard
   - Select your project

2. **Open the SQL Editor**
   - Click on "SQL Editor" in the left sidebar
   - Click "New query"

3. **Copy and paste the following SQL code:**

```sql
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

-- Create full-text search index
CREATE INDEX IF NOT EXISTS clips_fulltext_idx
  ON clips USING GIN (
    to_tsvector('english', title || ' ' || array_to_string(tags, ' '))
  );

-- Create index for slug lookups
CREATE INDEX IF NOT EXISTS clips_slug_idx ON clips (slug);

-- Create index for tag searches
CREATE INDEX IF NOT EXISTS clips_tags_idx ON clips USING GIN (tags);

-- Create index for created_at ordering
CREATE INDEX IF NOT EXISTS clips_created_at_idx ON clips (created_at DESC);
```

4. **Run the query**
   - Click the "Run" button to execute the SQL
   - You should see a success message

5. **Verify the table was created**
   - Go to "Table Editor" in the left sidebar
   - You should now see the `clips` table listed

Once you've completed these steps, refresh your application and the error should be resolved. The `clips` table will exist and your application will be able to fetch data successfully.