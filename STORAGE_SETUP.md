# Supabase Storage Setup Instructions

The application needs a storage bucket to upload audio clips. Follow these steps to create the required storage bucket:

## Steps to Create Storage Bucket:

1. **Go to your Supabase Dashboard**
   - Visit https://supabase.com/dashboard
   - Select your project

2. **Navigate to Storage**
   - Click on "Storage" in the left sidebar
   - Click on "Buckets" tab

3. **Create a new bucket**
   - Click "New bucket"
   - Name: `clips`
   - Make it **Public** (check the "Public bucket" option)
   - Click "Create bucket"

4. **Configure bucket policies (if needed)**
   - The bucket should allow public read access and public uploads
   - If you need to set custom policies, go to "Policies" tab in Storage

## Alternative: Use SQL to create the bucket

You can also create the bucket using SQL in the SQL Editor:

```sql
-- Create the clips storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('clips', 'clips', true);

-- Allow public uploads to the clips bucket
CREATE POLICY "Public can upload clips" ON storage.objects
FOR INSERT TO public
WITH CHECK (bucket_id = 'clips');

-- Allow public read access to clips
CREATE POLICY "Public can read clips" ON storage.objects
FOR SELECT TO public
USING (bucket_id = 'clips');
```

## Verify Setup

After creating the bucket:
1. Go back to Storage > Buckets
2. You should see a bucket named "clips"
3. The bucket should be marked as "Public"

Once this is set up, the application should be able to upload audio files successfully.