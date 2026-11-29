/**
 * Application-facing records for the production schema.
 *
 * Keep these aligned with the versioned `supabase/migrations` schema.
 * They are deliberately independent of generated Supabase types until the new
 * project exists and its database types can be generated from the live schema.
 */

export type AppRole = 'pastor' | 'admin' | 'editor' | 'member';
export type ContentStatus = 'draft' | 'published' | 'archived';
export type PrayerRequestStatus = 'pending' | 'reviewed' | 'closed';
export type ReadingPlanEnrollmentMode = 'required' | 'optional';
export type ReadingPlanMembershipStatus = 'active' | 'left';

export interface Profile {
  id: string;
  name: string | null;
  surname: string | null;
  location: string | null;
  bio: string | null;
  avatar_path: string | null;
  current_streak: number;
  last_completed_at: string | null;
  text_scale: 'standard' | 'large' | 'extraLarge';
  high_contrast: boolean;
  notifications_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserRole {
  user_id: string;
  role: AppRole;
  created_at: string;
  updated_at: string;
}

export interface ReadingPlan {
  id: string;
  name: string;
  plan_year: number;
  description: string | null;
  status: ContentStatus;
  enrollment_mode: ReadingPlanEnrollmentMode;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReadingPlanMembership {
  plan_id: string;
  user_id: string;
  status: ReadingPlanMembershipStatus;
  joined_at: string;
  left_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DailyReading {
  id: string;
  plan_id: string;
  day_number: number;
  scheduled_date: string;
  scripture_ref: string;
  reflection: string | null;
  audio_url: string | null;
  status: ContentStatus;
  published_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  reading_plans?: Pick<ReadingPlan, 'id' | 'name' | 'plan_year' | 'status' | 'enrollment_mode'> | null;
}

export type BibleHighlightColor = 'gold' | 'green' | 'blue' | 'pink';

export interface BibleVerseSave {
  id: string;
  user_id: string;
  translation: 'KJV';
  book: string;
  chapter: number;
  verse: number;
  highlight_color: BibleHighlightColor | null;
  is_bookmarked: boolean;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface BibleStudy {
  id: string;
  study_name: string;
  scripture_ref: string | null;
  study_date: string;
  expires_on: string | null;
  start_time: string | null;
  end_time: string | null;
  description: string | null;
  location_or_url: string | null;
  status: ContentStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type StudyCommentStatus = 'visible' | 'hidden';

export interface StudyComment {
  id: string;
  study_id: string;
  author_name: string;
  body: string;
  created_at: string;
  is_own: boolean;
  is_hidden: boolean;
}

export interface StudyCommentModerationItem {
  id: string;
  study_id: string;
  study_name: string;
  study_date: string;
  author_name: string;
  body: string;
  status: StudyCommentStatus;
  created_at: string;
}

export interface StudyMedia {
  upload_pending: boolean;
  id: string;
  study_id: string;
  storage_path: string;
  sort_order: number;
  created_by: string | null;
  created_at: string;
}

export interface ReadingCompletion {
  id: string;
  user_id: string;
  reading_id: string;
  completed_at: string;
  created_at: string;
}

export interface PrayerReply {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export const prayerStatusLabel: Record<PrayerRequestStatus, string> = {
  pending: 'Needs reply', reviewed: 'Replied', closed: 'Closed',
};

export interface PrayerRequest {
  prayer_replies?: PrayerReply[];
  id: string;
  user_id: string;
  description: string;
  status: PrayerRequestStatus;
  is_public: boolean;
  moderated_at: string | null;
  moderated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrayerRequestPrayer {
  prayer_request_id: string;
  user_id: string;
  prayed_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  action_label: string | null;
  action_url: string | null;
  status: ContentStatus;
  published_at: string | null;
  expires_at: string | null;
  send_push: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AnnouncementRead {
  announcement_id: string;
  user_id: string;
  read_at: string;
}

export interface LiveStream {
  id: string;
  platform: string;
  stream_url: string;
  is_live: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MinistryLink {
  id: string;
  label: string;
  url: string;
  sort_order: number;
  is_visible: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PushToken {
  id: string;
  user_id: string;
  token: string;
  platform: string | null;
  ministry_alerts: boolean;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}
