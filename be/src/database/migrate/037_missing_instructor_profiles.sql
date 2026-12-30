INSERT INTO instructor_profiles (user_id, approval_status)
SELECT id, 1
FROM users
WHERE role = 2 AND deleted_at IS NULL
ON CONFLICT (user_id) DO NOTHING;
