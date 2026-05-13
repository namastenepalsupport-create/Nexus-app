import { createClient, SupabaseClient } from '@supabase/supabase-js'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SUPABASE_URL = 'https://gbxxdjtolyqtljozmvqn.supabase.co'
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdieHhkanRvbHlxdGxqb3ptdnFuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg2NzA2NjAsImV4cCI6MjA5NDI0NjY2MH0.jmCiZ5qLLKNoJak63g7s_EDuZiZMsJQrlrCHKnGGgdU'
const SUPABASE_SERVICE_ROLE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdieHhkanRvbHlxdGxqb3ptdnFuIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3ODY3MDY2MCwiZXhwIjoyMDk0MjQ2NjYwfQ.WfvsRZuoKUq8wkOVU0aerUD_X_EIwHhgEYO-QWwadJY'
const PROJECT_REF = 'gbxxdjtolyqtljozmvqn'
const MANAGEMENT_API_BASE = 'https://api.supabase.com/v1'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TableStatus {
  name: string
  exists: boolean
}

export interface BucketStatus {
  id: string
  name: string
  public: boolean
  exists: boolean
}

export interface DatabaseStatus {
  tables: TableStatus[]
  buckets: BucketStatus[]
}

export interface SQLExecutionResult {
  success: boolean
  message: string
  errors?: string[]
}

export interface SetupResult {
  tables: SQLExecutionResult
  rls: SQLExecutionResult
  triggers: SQLExecutionResult
  indexes: SQLExecutionResult
  realtime: SQLExecutionResult
  storage: SQLExecutionResult
  overall: 'success' | 'partial' | 'failed'
  errors: string[]
}

export interface Profile {
  id: string
  email: string
  username: string
  profile_image: string | null
  bio: string | null
  followers_count: number
  following_count: number
  device_id: string | null
  created_at: string
}

// ---------------------------------------------------------------------------
// SQL Schema — Tables
// ---------------------------------------------------------------------------

const TABLES_SQL = `
-- Profiles table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  profile_image TEXT,
  bio TEXT,
  followers_count INTEGER DEFAULT 0,
  following_count INTEGER DEFAULT 0,
  device_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Posts table
CREATE TABLE IF NOT EXISTS public.posts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  media_url TEXT,
  caption TEXT,
  type TEXT DEFAULT 'text' CHECK (type IN ('image', 'video', 'text')),
  likes_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Comments table
CREATE TABLE IF NOT EXISTS public.comments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  comment_text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Likes table
CREATE TABLE IF NOT EXISTS public.likes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
  UNIQUE(user_id, post_id)
);

-- Follows table
CREATE TABLE IF NOT EXISTS public.follows (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  follower_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  following_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(follower_id, following_id)
);

-- Messages table
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  receiver_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  message TEXT NOT NULL,
  seen BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('like', 'comment', 'follow', 'message')),
  reference_id UUID,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Saved posts table
CREATE TABLE IF NOT EXISTS public.saved_posts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, post_id)
);
`

// ---------------------------------------------------------------------------
// SQL Schema — Row Level Security
// ---------------------------------------------------------------------------

const RLS_SQL = `
-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_posts ENABLE ROW LEVEL SECURITY;

-- Profiles policies (drop first to allow re-creation)
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Posts policies
DROP POLICY IF EXISTS "Posts are viewable by everyone" ON public.posts;
DROP POLICY IF EXISTS "Authenticated users can create posts" ON public.posts;
DROP POLICY IF EXISTS "Users can update their own posts" ON public.posts;
DROP POLICY IF EXISTS "Users can delete their own posts" ON public.posts;
CREATE POLICY "Posts are viewable by everyone" ON public.posts FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create posts" ON public.posts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own posts" ON public.posts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own posts" ON public.posts FOR DELETE USING (auth.uid() = user_id);

-- Comments policies
DROP POLICY IF EXISTS "Comments are viewable by everyone" ON public.comments;
DROP POLICY IF EXISTS "Authenticated users can create comments" ON public.comments;
DROP POLICY IF EXISTS "Users can delete their own comments" ON public.comments;
CREATE POLICY "Comments are viewable by everyone" ON public.comments FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create comments" ON public.comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own comments" ON public.comments FOR DELETE USING (auth.uid() = user_id);

-- Likes policies
DROP POLICY IF EXISTS "Likes are viewable by everyone" ON public.likes;
DROP POLICY IF EXISTS "Authenticated users can like" ON public.likes;
DROP POLICY IF EXISTS "Users can unlike" ON public.likes;
CREATE POLICY "Likes are viewable by everyone" ON public.likes FOR SELECT USING (true);
CREATE POLICY "Authenticated users can like" ON public.likes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can unlike" ON public.likes FOR DELETE USING (auth.uid() = user_id);

-- Follows policies
DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
DROP POLICY IF EXISTS "Authenticated users can follow" ON public.follows;
DROP POLICY IF EXISTS "Users can unfollow" ON public.follows;
CREATE POLICY "Follows are viewable by everyone" ON public.follows FOR SELECT USING (true);
CREATE POLICY "Authenticated users can follow" ON public.follows FOR INSERT WITH CHECK (auth.uid() = follower_id);
CREATE POLICY "Users can unfollow" ON public.follows FOR DELETE USING (auth.uid() = follower_id);

-- Messages policies
DROP POLICY IF EXISTS "Users can view their own messages" ON public.messages;
DROP POLICY IF EXISTS "Authenticated users can send messages" ON public.messages;
DROP POLICY IF EXISTS "Users can update messages they received" ON public.messages;
CREATE POLICY "Users can view their own messages" ON public.messages FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);
CREATE POLICY "Authenticated users can send messages" ON public.messages FOR INSERT WITH CHECK (auth.uid() = sender_id);
CREATE POLICY "Users can update messages they received" ON public.messages FOR UPDATE USING (auth.uid() = receiver_id);

-- Notifications policies
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "System can create notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can view their own notifications" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "System can create notifications" ON public.notifications FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can update their own notifications" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);

-- Saved posts policies
DROP POLICY IF EXISTS "Users can view their own saved posts" ON public.saved_posts;
DROP POLICY IF EXISTS "Authenticated users can save posts" ON public.saved_posts;
DROP POLICY IF EXISTS "Users can unsave posts" ON public.saved_posts;
CREATE POLICY "Users can view their own saved posts" ON public.saved_posts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Authenticated users can save posts" ON public.saved_posts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can unsave posts" ON public.saved_posts FOR DELETE USING (auth.uid() = user_id);
`

// ---------------------------------------------------------------------------
// SQL Schema — Triggers & Functions
// ---------------------------------------------------------------------------

const TRIGGERS_SQL = `
-- Function: auto-create profile on auth user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, username)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function: update likes count on like/unlike
CREATE OR REPLACE FUNCTION public.update_likes_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.posts SET likes_count = likes_count + 1 WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.posts SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_like_change ON public.likes;
CREATE TRIGGER on_like_change
  AFTER INSERT OR DELETE ON public.likes
  FOR EACH ROW EXECUTE FUNCTION public.update_likes_count();

-- Function: update comments count on comment add/delete
CREATE OR REPLACE FUNCTION public.update_comments_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.posts SET comments_count = comments_count + 1 WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.posts SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_comment_change ON public.comments;
CREATE TRIGGER on_comment_change
  AFTER INSERT OR DELETE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.update_comments_count();

-- Function: update followers/following count on follow/unfollow
CREATE OR REPLACE FUNCTION public.update_followers_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.profiles SET following_count = following_count + 1 WHERE id = NEW.follower_id;
    UPDATE public.profiles SET followers_count = followers_count + 1 WHERE id = NEW.following_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.profiles SET following_count = GREATEST(following_count - 1, 0) WHERE id = OLD.follower_id;
    UPDATE public.profiles SET followers_count = GREATEST(followers_count - 1, 0) WHERE id = OLD.following_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_follow_change ON public.follows;
CREATE TRIGGER on_follow_change
  AFTER INSERT OR DELETE ON public.follows
  FOR EACH ROW EXECUTE FUNCTION public.update_followers_count();
`

// ---------------------------------------------------------------------------
// SQL Schema — Indexes
// ---------------------------------------------------------------------------

const INDEXES_SQL = `
CREATE INDEX IF NOT EXISTS idx_posts_user_id ON public.posts(user_id);
CREATE INDEX IF NOT EXISTS idx_posts_created_at ON public.posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_post_id ON public.comments(post_id);
CREATE INDEX IF NOT EXISTS idx_likes_post_id ON public.likes(post_id);
CREATE INDEX IF NOT EXISTS idx_likes_user_id ON public.likes(user_id);
CREATE INDEX IF NOT EXISTS idx_follows_follower_id ON public.follows(follower_id);
CREATE INDEX IF NOT EXISTS idx_follows_following_id ON public.follows(following_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON public.messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_posts_user_id ON public.saved_posts(user_id);
`

// ---------------------------------------------------------------------------
// SQL Schema — Realtime publication
// ---------------------------------------------------------------------------

const REALTIME_SQL = `
ALTER PUBLICATION supabase_realtime ADD TABLE public.posts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.comments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.likes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.follows;
`

// ---------------------------------------------------------------------------
// SQL Schema — Storage buckets & policies
// ---------------------------------------------------------------------------

const STORAGE_SQL = `
-- Storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('images', 'images', true) ON CONFLICT DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('videos', 'videos', true) ON CONFLICT DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true) ON CONFLICT DO NOTHING;

-- Images storage policies
DROP POLICY IF EXISTS "Anyone can view images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own images" ON storage.objects;
CREATE POLICY "Anyone can view images" ON storage.objects FOR SELECT USING (bucket_id = 'images');
CREATE POLICY "Authenticated users can upload images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'images' AND auth.role() = 'authenticated');
CREATE POLICY "Users can delete their own images" ON storage.objects FOR DELETE USING (bucket_id = 'images' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Videos storage policies
DROP POLICY IF EXISTS "Anyone can view videos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload videos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own videos" ON storage.objects;
CREATE POLICY "Anyone can view videos" ON storage.objects FOR SELECT USING (bucket_id = 'videos');
CREATE POLICY "Authenticated users can upload videos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'videos' AND auth.role() = 'authenticated');
CREATE POLICY "Users can delete their own videos" ON storage.objects FOR DELETE USING (bucket_id = 'videos' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Avatars storage policies
DROP POLICY IF EXISTS "Anyone can view avatars" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own avatar" ON storage.objects;
CREATE POLICY "Anyone can view avatars" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Authenticated users can upload avatars" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');
CREATE POLICY "Users can update their own avatar" ON storage.objects FOR UPDATE USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
`

// ---------------------------------------------------------------------------
// Expected table & bucket names for status checks
// ---------------------------------------------------------------------------

const EXPECTED_TABLES = [
  'profiles',
  'posts',
  'comments',
  'likes',
  'follows',
  'messages',
  'notifications',
  'saved_posts',
] as const

const EXPECTED_BUCKETS = [
  { id: 'images', name: 'images', public: true },
  { id: 'videos', name: 'videos', public: true },
  { id: 'avatars', name: 'avatars', public: true },
] as const

// ---------------------------------------------------------------------------
// SupabaseSetup Class
// ---------------------------------------------------------------------------

export class SupabaseSetup {
  private client: SupabaseClient

  constructor() {
    this.client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  }

  // -----------------------------------------------------------------------
  // checkStatus — Inspect which tables and buckets exist
  // -----------------------------------------------------------------------

  async checkStatus(): Promise<DatabaseStatus> {
    // Check tables by attempting a select from each
    const tables: TableStatus[] = await Promise.all(
      EXPECTED_TABLES.map(async (name) => {
        const { error } = await this.client
          .from(name)
          .select('id')
          .limit(1)

        // Table doesn't exist if error code is PGRST205 or message mentions "not find" / "does not exist"
        const tableMissing = error && (
          error.code === 'PGRST205' ||
          error.message.includes('does not exist') ||
          error.message.includes('not find') ||
          error.message.includes('Could not find')
        )
        return { name, exists: !tableMissing }
      })
    )

    // Check storage buckets
    const { data: bucketData } = await this.client.storage.listBuckets()
    const existingBucketIds = new Set((bucketData ?? []).map((b) => b.id))

    const buckets: BucketStatus[] = EXPECTED_BUCKETS.map((b) => ({
      ...b,
      exists: existingBucketIds.has(b.id),
    }))

    return { tables, buckets }
  }

  // -----------------------------------------------------------------------
  // getSchemaSQL — Return the full SQL schema as a single string
  // -----------------------------------------------------------------------

  getSchemaSQL(): string {
    return [TABLES_SQL, RLS_SQL, TRIGGERS_SQL, INDEXES_SQL, REALTIME_SQL, STORAGE_SQL].join('\n')
  }

  // -----------------------------------------------------------------------
  // executeSQL — Execute SQL via Supabase Management API
  // -----------------------------------------------------------------------

  async executeSQL(personalAccessToken: string, sql: string): Promise<SQLExecutionResult> {
    try {
      const response = await fetch(
        `${MANAGEMENT_API_BASE}/projects/${PROJECT_REF}/database/query`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${personalAccessToken}`,
          },
          body: JSON.stringify({ query: sql }),
        }
      )

      if (!response.ok) {
        const body = await response.text()
        return {
          success: false,
          message: `Management API returned ${response.status}`,
          errors: [body],
        }
      }

      const result = await response.json()

      // The Management API may return an array of results; check for errors
      if (Array.isArray(result)) {
        const errors = result
          .filter((r: { error?: unknown }) => r.error)
          .map((r: { error: unknown }) => String(r.error))

        if (errors.length > 0) {
          return { success: false, message: 'SQL executed with errors', errors }
        }
      }

      return { success: true, message: 'SQL executed successfully' }
    } catch (err) {
      return {
        success: false,
        message: 'Failed to execute SQL',
        errors: [err instanceof Error ? err.message : String(err)],
      }
    }
  }

  // -----------------------------------------------------------------------
  // setupDatabase — Run the full setup (tables, RLS, triggers, indexes)
  // -----------------------------------------------------------------------

  async setupDatabase(personalAccessToken: string): Promise<SetupResult> {
    const errors: string[] = []

    const runStep = async (
      label: string,
      sql: string
    ): Promise<SQLExecutionResult> => {
      const result = await this.executeSQL(personalAccessToken, sql)
      if (!result.success) {
        errors.push(`[${label}] ${result.message}: ${(result.errors ?? []).join(', ')}`)
      }
      return result
    }

    const tables = await runStep('Tables', TABLES_SQL)
    const rls = await runStep('RLS', RLS_SQL)
    const triggers = await runStep('Triggers', TRIGGERS_SQL)
    const indexes = await runStep('Indexes', INDEXES_SQL)
    const realtime = await runStep('Realtime', REALTIME_SQL)
    const storage = await runStep('Storage', STORAGE_SQL)

    const successCount = [tables, rls, triggers, indexes, realtime, storage].filter(
      (r) => r.success
    ).length

    const overall: SetupResult['overall'] =
      successCount === 6 ? 'success' : successCount === 0 ? 'failed' : 'partial'

    return { tables, rls, triggers, indexes, realtime, storage, overall, errors }
  }

  // -----------------------------------------------------------------------
  // setupStoragePolicies — (Re-)apply storage bucket + policy SQL
  // -----------------------------------------------------------------------

  async setupStoragePolicies(personalAccessToken: string): Promise<SQLExecutionResult> {
    return this.executeSQL(personalAccessToken, STORAGE_SQL)
  }

  // -----------------------------------------------------------------------
  // createProfilesForExistingUsers — Backfill profile records for auth
  // users that don't yet have a profile row.
  // -----------------------------------------------------------------------

  async createProfilesForExistingUsers(
    personalAccessToken: string
  ): Promise<SQLExecutionResult> {
    const sql = `
      INSERT INTO public.profiles (id, email, username)
      SELECT
        u.id,
        u.email,
        COALESCE(u.raw_user_meta_data->>'username', split_part(u.email, '@', 1))
      FROM auth.users u
      LEFT JOIN public.profiles p ON p.id = u.id
      WHERE p.id IS NULL;
    `

    return this.executeSQL(personalAccessToken, sql)
  }
}

// ---------------------------------------------------------------------------
// createServerClient — Factory for a Supabase client with the service role key
// ---------------------------------------------------------------------------

let _serverClient: SupabaseClient | null = null

export function createServerClient(): SupabaseClient {
  if (_serverClient) return _serverClient

  _serverClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  return _serverClient
}

// ---------------------------------------------------------------------------
// Helper: getPublicUrl — Get the public URL for a storage object
// ---------------------------------------------------------------------------

export function getPublicUrl(bucket: string, path: string): string {
  const client = createServerClient()
  const { data } = client.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}

// ---------------------------------------------------------------------------
// Helper: getProfileByUsername — Fetch a profile by username
// ---------------------------------------------------------------------------

export async function getProfileByUsername(username: string): Promise<Profile | null> {
  const client = createServerClient()
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('username', username)
    .single()

  if (error || !data) return null
  return data as Profile
}

// ---------------------------------------------------------------------------
// Helper: getProfileById — Fetch a profile by ID
// ---------------------------------------------------------------------------

export async function getProfileById(id: string): Promise<Profile | null> {
  const client = createServerClient()
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !data) return null
  return data as Profile
}
