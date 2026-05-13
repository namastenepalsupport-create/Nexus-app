import { NextResponse } from 'next/server'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

export async function GET() {
  try {
    // Create tables using Supabase SQL via REST API
    const sql = `
      -- Users table (extends Supabase auth.users)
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

      -- Enable RLS
      ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.saved_posts ENABLE ROW LEVEL SECURITY;

      -- Profiles policies
      CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
      CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
      CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

      -- Posts policies
      CREATE POLICY "Posts are viewable by everyone" ON public.posts FOR SELECT USING (true);
      CREATE POLICY "Authenticated users can create posts" ON public.posts FOR INSERT WITH CHECK (auth.uid() = user_id);
      CREATE POLICY "Users can update their own posts" ON public.posts FOR UPDATE USING (auth.uid() = user_id);
      CREATE POLICY "Users can delete their own posts" ON public.posts FOR DELETE USING (auth.uid() = user_id);

      -- Comments policies
      CREATE POLICY "Comments are viewable by everyone" ON public.comments FOR SELECT USING (true);
      CREATE POLICY "Authenticated users can create comments" ON public.comments FOR INSERT WITH CHECK (auth.uid() = user_id);
      CREATE POLICY "Users can delete their own comments" ON public.comments FOR DELETE USING (auth.uid() = user_id);

      -- Likes policies
      CREATE POLICY "Likes are viewable by everyone" ON public.likes FOR SELECT USING (true);
      CREATE POLICY "Authenticated users can like" ON public.likes FOR INSERT WITH CHECK (auth.uid() = user_id);
      CREATE POLICY "Users can unlike" ON public.likes FOR DELETE USING (auth.uid() = user_id);

      -- Follows policies
      CREATE POLICY "Follows are viewable by everyone" ON public.follows FOR SELECT USING (true);
      CREATE POLICY "Authenticated users can follow" ON public.follows FOR INSERT WITH CHECK (auth.uid() = follower_id);
      CREATE POLICY "Users can unfollow" ON public.follows FOR DELETE USING (auth.uid() = follower_id);

      -- Messages policies
      CREATE POLICY "Users can view their own messages" ON public.messages FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);
      CREATE POLICY "Authenticated users can send messages" ON public.messages FOR INSERT WITH CHECK (auth.uid() = sender_id);
      CREATE POLICY "Users can update messages they received" ON public.messages FOR UPDATE USING (auth.uid() = receiver_id);

      -- Notifications policies
      CREATE POLICY "Users can view their own notifications" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
      CREATE POLICY "System can create notifications" ON public.notifications FOR INSERT WITH CHECK (true);
      CREATE POLICY "Users can update their own notifications" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);

      -- Saved posts policies
      CREATE POLICY "Users can view their own saved posts" ON public.saved_posts FOR SELECT USING (auth.uid() = user_id);
      CREATE POLICY "Authenticated users can save posts" ON public.saved_posts FOR INSERT WITH CHECK (auth.uid() = user_id);
      CREATE POLICY "Users can unsave posts" ON public.saved_posts FOR DELETE USING (auth.uid() = user_id);

      -- Create indexes for performance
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

      -- Function to handle new user signup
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

      -- Trigger for new user signup
      DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
      CREATE TRIGGER on_auth_user_created
        AFTER INSERT ON auth.users
        FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

      -- Function to update likes count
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

      -- Function to update comments count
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

      -- Function to update followers count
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

      -- Enable Realtime
      ALTER PUBLICATION supabase_realtime ADD TABLE public.posts;
      ALTER PUBLICATION supabase_realtime ADD TABLE public.comments;
      ALTER PUBLICATION supabase_realtime ADD TABLE public.likes;
      ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
      ALTER PUBLICATION supabase_realtime ADD TABLE public.follows;

      -- Storage buckets
      INSERT INTO storage.buckets (id, name, public) VALUES ('images', 'images', true) ON CONFLICT DO NOTHING;
      INSERT INTO storage.buckets (id, name, public) VALUES ('videos', 'videos', true) ON CONFLICT DO NOTHING;
      INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true) ON CONFLICT DO NOTHING;

      -- Storage policies
      CREATE POLICY "Anyone can view images" ON storage.objects FOR SELECT USING (bucket_id = 'images');
      CREATE POLICY "Authenticated users can upload images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'images' AND auth.role() = 'authenticated');
      CREATE POLICY "Users can delete their own images" ON storage.objects FOR DELETE USING (bucket_id = 'images' AND auth.uid()::text = (storage.foldername(name))[1]);

      CREATE POLICY "Anyone can view videos" ON storage.objects FOR SELECT USING (bucket_id = 'videos');
      CREATE POLICY "Authenticated users can upload videos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'videos' AND auth.role() = 'authenticated');
      CREATE POLICY "Users can delete their own videos" ON storage.objects FOR DELETE USING (bucket_id = 'videos' AND auth.uid()::text = (storage.foldername(name))[1]);

      CREATE POLICY "Anyone can view avatars" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
      CREATE POLICY "Authenticated users can upload avatars" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');
      CREATE POLICY "Users can update their own avatar" ON storage.objects FOR UPDATE USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
    `

    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/pgmeta`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SERVICE_KEY,
        'Authorization': `Bearer ${SERVICE_KEY}`,
      },
      body: JSON.stringify({ query: sql }),
    })

    // If the RPC method doesn't work, try alternative approach
    if (!response.ok) {
      // Try using the query endpoint
      const queryResponse = await fetch(`${SUPABASE_URL}/rest/v1/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': SERVICE_KEY,
          'Authorization': `Bearer ${SERVICE_KEY}`,
          'Prefer': 'return=representation',
        },
        body: JSON.stringify({ query: sql }),
      })
      
      if (!queryResponse.ok) {
        // Use the Supabase client to execute SQL directly
        const { createClient } = await import('@supabase/supabase-js')
        const supabase = createClient(SUPABASE_URL, SERVICE_KEY)
        
        // Execute SQL in parts
        const statements = sql.split(';').filter(s => s.trim())
        const errors = []
        
        for (const stmt of statements) {
          if (stmt.trim()) {
            try {
              const { error } = await supabase.rpc('exec_sql', { sql: stmt + ';' })
              if (error) errors.push({ statement: stmt.substring(0, 50), error: error.message })
            } catch (e) {
              errors.push({ statement: stmt.substring(0, 50), error: String(e) })
            }
          }
        }
        
        if (errors.length > 0) {
          return NextResponse.json({ 
            message: 'Database initialization attempted with some errors (tables may already exist)',
            errors: errors.slice(0, 5),
            note: 'Run the SQL manually in Supabase SQL Editor for full setup'
          }, { status: 207 })
        }
      }
    }

    return NextResponse.json({ message: 'Database initialized successfully' })
  } catch (error) {
    console.error('DB init error:', error)
    return NextResponse.json({ 
      error: 'Failed to initialize database',
      note: 'Please run the SQL schema manually in Supabase SQL Editor',
      sql_available: true
    }, { status: 500 })
  }
}
