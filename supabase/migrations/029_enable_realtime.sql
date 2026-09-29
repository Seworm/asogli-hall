BEGIN;

-- ============================================================
-- ENABLE SUPABASE REALTIME ON KEY TABLES
-- ============================================================

-- Enable realtime for beds (allocation availability)
ALTER PUBLICATION supabase_realtime ADD TABLE beds;

-- Enable realtime for allocations (student assignments)
ALTER PUBLICATION supabase_realtime ADD TABLE allocations;

-- Enable realtime for problem_reports (support status)
ALTER PUBLICATION supabase_realtime ADD TABLE problem_reports;

-- Enable realtime for problem_report_messages (live chat)
ALTER PUBLICATION supabase_realtime ADD TABLE problem_report_messages;

-- Enable realtime for rooms (capacity changes)
ALTER PUBLICATION supabase_realtime ADD TABLE rooms;

-- Enable realtime for students (profile changes)
ALTER PUBLICATION supabase_realtime ADD TABLE students;

COMMIT;