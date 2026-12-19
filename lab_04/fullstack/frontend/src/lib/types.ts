export type UserRole = "citizen" | "admin";

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  phone?: string | null;
  neighborhood?: string | null;
  department?: string | null;
  avatar_color: string;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export type IssuePriority = "Critical" | "High" | "Medium" | "Low";
export type IssueStatus =
  | "Submitted"
  | "Triaged"
  | "Assigned"
  | "In Progress"
  | "Resolved"
  | "Rejected"
  | "Duplicate";

export interface DuplicateCandidate {
  issue_id: number;
  tracking_code: string;
  title: string;
  category: string;
  status: IssueStatus;
  priority: IssuePriority;
  address: string;
  distance_meters: number;
  similarity_score: number;
  combined_match_score: number;
  upvotes_count: number;
  created_at: string;
}

export interface AIAnalyzeResponse {
  predicted_category: string;
  confidence: number;
  suggested_department: string;
  priority: IssuePriority;
  priority_score: number;
  tags: string[];
  reasoning: string;
  potential_duplicates: DuplicateCandidate[];
}

export interface TimelineEntry {
  id: number;
  actor_id?: number | null;
  actor_name: string;
  actor_role: string;
  event_type: string;
  old_value?: string | null;
  new_value?: string | null;
  note?: string | null;
  created_at: string;
}

export interface IssueComment {
  id: number;
  issue_id: number;
  user_id: number;
  author_name: string;
  author_role: string;
  author_avatar_color: string;
  content: string;
  is_official: boolean;
  created_at: string;
}

export interface Issue {
  id: number;
  tracking_code: string;
  reporter_id: number;
  reporter_name: string;
  reporter_avatar_color: string;
  title: string;
  description: string;
  category: string;
  ai_confidence: number;
  ai_reasoning?: string | null;
  ai_tags: string[];
  suggested_department: string;
  assigned_department?: string | null;
  priority: IssuePriority;
  priority_score: number;
  status: IssueStatus;
  latitude: number;
  longitude: number;
  address: string;
  neighborhood?: string | null;
  image_url?: string | null;
  image_analysis?: {
    resolution?: string;
    mean_brightness?: number;
    is_low_light?: boolean;
    dominant_tone?: string;
  } | null;
  duplicate_of_id?: number | null;
  upvotes_count: number;
  duplicate_reports_count: number;
  user_has_upvoted: boolean;
  admin_notes?: string | null;
  resolved_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface IssueDetail extends Issue {
  timeline: TimelineEntry[];
  comments: IssueComment[];
  similar_issues: DuplicateCandidate[];
}

export interface AppNotification {
  id: number;
  user_id: number;
  issue_id?: number | null;
  title: string;
  message: string;
  notif_type: string;
  is_read: boolean;
  created_at: string;
}

export interface AnalyticsOverview {
  kpis: {
    total_issues: number;
    open_issues: number;
    resolved_issues: number;
    critical_high_open: number;
    resolution_rate: number;
    avg_resolution_hours: number;
    avg_ai_confidence: number;
    total_upvotes: number;
    duplicates_detected: number;
    registered_citizens: number;
  };
  by_status: { name: string; count: number }[];
  by_priority: { name: string; count: number }[];
  by_category: { name: string; count: number }[];
  by_neighborhood: { name: string; count: number }[];
  by_department: { department: string; total: number; resolved: number; open: number }[];
  trend: { date: string; submitted: number; resolved: number }[];
}
