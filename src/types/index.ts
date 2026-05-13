export interface UserProfile {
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

export interface Post {
  id: string
  user_id: string
  media_url: string | null
  caption: string | null
  type: 'image' | 'video' | 'text'
  likes_count: number
  comments_count: number
  created_at: string
  user?: UserProfile
  is_liked?: boolean
  is_saved?: boolean
}

export interface Comment {
  id: string
  post_id: string
  user_id: string
  comment_text: string
  created_at: string
  user?: UserProfile
}

export interface Like {
  id: string
  user_id: string
  post_id: string
}

export interface Message {
  id: string
  sender_id: string
  receiver_id: string
  message: string
  seen: boolean
  created_at: string
  sender?: UserProfile
}

export interface Notification {
  id: string
  user_id: string
  type: 'like' | 'comment' | 'follow' | 'message'
  reference_id: string | null
  actor_id: string | null
  read: boolean
  created_at: string
  actor?: UserProfile
}

export interface SavedPost {
  id: string
  user_id: string
  post_id: string
  post?: Post
}

export interface Follow {
  id: string
  follower_id: string
  following_id: string
}

export interface ChatUser {
  user: UserProfile
  lastMessage: Message | null
  unreadCount: number
}

// Story types - Instagram-like
export interface Story {
  id: string
  user_id: string
  media_url: string
  media_type: 'image' | 'video'
  caption: string | null
  music_title: string | null
  music_artist: string | null
  music_url: string | null
  music_thumbnail: string | null
  duration: number // seconds, default 5 for images
  created_at: string
  expires_at: string
  user?: UserProfile
  reactions?: StoryReaction[]
  is_viewed?: boolean
}

export interface StoryReaction {
  id: string
  story_id: string
  user_id: string
  emoji: string
  created_at: string
  user?: UserProfile
}

export interface StoryGroup {
  user: UserProfile
  stories: Story[]
  has_unviewed: boolean
}

export type AppPage = 'home' | 'reels' | 'upload' | 'notifications' | 'profile' | 'search' | 'messages' | 'settings' | 'admin' | 'post-detail' | 'user-profile' | 'edit-profile' | 'comments' | 'setup' | 'story-create' | 'story-view'
