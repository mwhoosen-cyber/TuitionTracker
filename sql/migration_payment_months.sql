-- ===== Migration: Payment months + multiple lessons per day =====
-- Run this ONCE in your Supabase SQL Editor (safe to re-run).

-- 1. Payments: track which month a payment is FOR (may differ from date received)
ALTER TABLE payments ADD COLUMN IF NOT EXISTS for_month TEXT NOT NULL DEFAULT '';

-- One-off fix: all payments logged so far were for June 2026
UPDATE payments SET for_month = '2026-06';

-- Update the matching ledger descriptions to mention June 2026
UPDATE student_ledger
SET description = description || ' — for June 2026'
WHERE ref_type = 'payment'
  AND description NOT LIKE '%for June 2026%';

-- 2. Attendance: allow multiple lessons per class per day
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS lesson_no INTEGER NOT NULL DEFAULT 1;
ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_class_id_student_id_date_key;
ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_unique_lesson;
ALTER TABLE attendance ADD CONSTRAINT attendance_unique_lesson UNIQUE (class_id, student_id, date, lesson_no);

-- 3. Ledger: tag attendance charges with the lesson number so lessons
--    on the same day don't overwrite each other
ALTER TABLE student_ledger ADD COLUMN IF NOT EXISTS lesson_no INTEGER NOT NULL DEFAULT 1;
