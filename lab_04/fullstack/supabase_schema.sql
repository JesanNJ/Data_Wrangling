-- ============================================================================
-- CivicPulse AI – Smart Community Problem Solver
-- PostgreSQL / Supabase Database Schema
-- ============================================================================
-- Note: The FastAPI backend also automatically creates these tables on startup
-- via SQLAlchemy Base.metadata.create_all(). You can run this script directly
-- in the Supabase SQL Editor if you want to pre-provision tables and indexes.
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'citizen',
    phone VARCHAR(30),
    neighborhood VARCHAR(120),
    department VARCHAR(120),
    avatar_color VARCHAR(32) NOT NULL DEFAULT '#2563eb',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

CREATE TABLE IF NOT EXISTS issues (
    id SERIAL PRIMARY KEY,
    tracking_code VARCHAR(32) NOT NULL UNIQUE,
    reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(80) NOT NULL,
    ai_confidence DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    ai_reasoning TEXT,
    ai_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    suggested_department VARCHAR(120) NOT NULL,
    assigned_department VARCHAR(120),
    priority VARCHAR(20) NOT NULL DEFAULT 'Medium',
    priority_score INTEGER NOT NULL DEFAULT 50,
    status VARCHAR(30) NOT NULL DEFAULT 'Submitted',
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    address VARCHAR(300) NOT NULL,
    neighborhood VARCHAR(120),
    image_url VARCHAR(500),
    image_analysis JSONB,
    duplicate_of_id INTEGER REFERENCES issues(id) ON DELETE SET NULL,
    upvotes_count INTEGER NOT NULL DEFAULT 1,
    duplicate_reports_count INTEGER NOT NULL DEFAULT 0,
    admin_notes TEXT,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_issues_tracking_code ON issues (tracking_code);
CREATE INDEX IF NOT EXISTS idx_issues_category ON issues (category);
CREATE INDEX IF NOT EXISTS idx_issues_priority ON issues (priority);
CREATE INDEX IF NOT EXISTS idx_issues_status ON issues (status);
CREATE INDEX IF NOT EXISTS idx_issues_created_at ON issues (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_issues_geo ON issues (latitude, longitude);

CREATE TABLE IF NOT EXISTS issue_upvotes (
    id SERIAL PRIMARY KEY,
    issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_issue_user_upvote UNIQUE (issue_id, user_id)
);

CREATE TABLE IF NOT EXISTS issue_comments (
    id SERIAL PRIMARY KEY,
    issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    is_official BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_issue_id ON issue_comments (issue_id);

CREATE TABLE IF NOT EXISTS issue_timeline (
    id SERIAL PRIMARY KEY,
    issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(120) NOT NULL,
    actor_role VARCHAR(20) NOT NULL,
    event_type VARCHAR(40) NOT NULL,
    old_value VARCHAR(120),
    new_value VARCHAR(120),
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_timeline_issue_id ON issue_timeline (issue_id);

CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    issue_id INTEGER REFERENCES issues(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    notif_type VARCHAR(40) NOT NULL DEFAULT 'status_update',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications (user_id, is_read);
