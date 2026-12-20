-- ============================================================================
-- CivicPulse AI – Supabase / PostgreSQL Seed Script
-- ============================================================================
-- Inserts initial demo users and sample civic issues ONLY if the database
-- is currently empty (idempotent; safe to run in Supabase SQL Editor).
-- ============================================================================

DO $$
DECLARE
    v_citizen_id INTEGER;
    v_admin_id INTEGER;
    v_issue1_id INTEGER;
    v_issue2_id INTEGER;
BEGIN
    -- Only seed if users table is empty
    IF NOT EXISTS (SELECT 1 FROM users LIMIT 1) THEN
        -- Demo Citizen (password: Citizen123!) & Admin (password: Admin123!)
        INSERT INTO users (full_name, email, password_hash, role, neighborhood, department, avatar_color)
        VALUES (
            'Alex Rivera',
            'citizen@civicpulse.ai',
            '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYIv/6.u6uG',
            'citizen',
            'Downtown',
            NULL,
            '#2563eb'
        )
        RETURNING id INTO v_citizen_id;

        INSERT INTO users (full_name, email, password_hash, role, neighborhood, department, avatar_color)
        VALUES (
            'Municipal Admin',
            'admin@civicpulse.ai',
            '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYIv/6.u6uG',
            'admin',
            'City Hall',
            'Public Works',
            '#7c3aed'
        )
        RETURNING id INTO v_admin_id;

        -- Sample Issue 1
        INSERT INTO issues (
            tracking_code, reporter_id, title, description, category,
            ai_confidence, ai_reasoning, ai_tags, suggested_department, assigned_department,
            priority, priority_score, status, latitude, longitude, address, neighborhood, upvotes_count
        )
        VALUES (
            'CP-2026-0001',
            v_citizen_id,
            'Deep pothole on Main St & 4th Ave',
            'Large pothole in the right lane causing vehicles to swerve abruptly.',
            'Road & Pothole',
            0.94,
            'Keywords "pothole" and "lane" strongly match Road & Pothole.',
            '["pothole", "road", "traffic-hazard"]'::jsonb,
            'Public Works',
            'Public Works',
            'High',
            82,
            'In Progress',
            37.7749,
            -122.4194,
            '400 Main St, Downtown',
            'Downtown',
            5
        )
        RETURNING id INTO v_issue1_id;

        -- Sample Issue 2
        INSERT INTO issues (
            tracking_code, reporter_id, title, description, category,
            ai_confidence, ai_reasoning, ai_tags, suggested_department, assigned_department,
            priority, priority_score, status, latitude, longitude, address, neighborhood, upvotes_count
        )
        VALUES (
            'CP-2026-0002',
            v_citizen_id,
            'Broken streetlight near Oak Park',
            'Streetlight has been flickering and completely out for three nights.',
            'Streetlight',
            0.91,
            'Keywords "streetlight" and "out" match Streetlight maintenance.',
            '["streetlight", "safety", "night"]'::jsonb,
            'Electrical & Lighting',
            NULL,
            'Medium',
            58,
            'Submitted',
            37.7790,
            -122.4140,
            '120 Oak Ave, Oak Park',
            'Oak Park',
            2
        )
        RETURNING id INTO v_issue2_id;

        -- Sample Comment
        INSERT INTO issue_comments (issue_id, user_id, content, is_official)
        VALUES (
            v_issue1_id,
            v_admin_id,
            'Crew scheduled for asphalt patching tomorrow morning.',
            TRUE
        );

        -- Sample Timeline
        INSERT INTO issue_timeline (issue_id, actor_id, actor_name, actor_role, event_type, old_value, new_value, note)
        VALUES (
            v_issue1_id,
            v_admin_id,
            'Municipal Admin',
            'admin',
            'status_change',
            'Submitted',
            'In Progress',
            'Assigned to Public Works road crew.'
        );

        -- Sample Notification
        INSERT INTO notifications (user_id, issue_id, title, message, notif_type)
        VALUES (
            v_citizen_id,
            v_issue1_id,
            'Issue Status Updated',
            'Your report CP-2026-0001 is now In Progress.',
            'status_update'
        );
    END IF;
END $$;
