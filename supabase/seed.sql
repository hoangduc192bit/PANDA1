insert into content_items (
  id,
  user_id,
  source_type,
  raw_text,
  word_count,
  title,
  summary,
  status
) values (
  '10000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000001',
  'text',
  'Spaced repetition improves long-term memory by reviewing material at increasing intervals. Active recall strengthens retrieval because learners must produce an answer before seeing feedback.',
  22,
  'Spaced repetition basics',
  'Spaced repetition schedules reviews across increasing intervals. Active recall improves retention by making learners retrieve answers before feedback. Combining both methods makes short study sessions more effective.',
  'ready'
) on conflict (id) do nothing;

insert into key_points (id, content_item_id, text, importance) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Spaced repetition reviews material at increasing intervals.', 5),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Active recall strengthens memory by requiring retrieval before feedback.', 5),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'Combining spaced repetition and active recall improves retention.', 4)
on conflict (id) do nothing;

insert into flashcards (id, content_item_id, related_kp_id, front, back) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'What is spaced repetition?', 'A review method that revisits material at increasing intervals.'),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'Why does active recall help?', 'It forces retrieval before feedback, strengthening memory.'),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', 'What is the benefit of combining both?', 'Short study sessions become more effective for retention.')
on conflict (id) do nothing;

insert into quiz_questions (
  id,
  content_item_id,
  related_kp_id,
  question,
  options,
  correct_index,
  explanation,
  difficulty
) values
  (
    '40000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    'Which schedule best matches spaced repetition?',
    '["Review once immediately", "Review at increasing intervals", "Review only before an exam", "Review unrelated examples"]',
    1,
    'Spaced repetition works by increasing the interval between reviews.',
    'easy'
  ),
  (
    '40000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000002',
    'Why is active recall different from rereading?',
    '["It avoids feedback", "It requires retrieving an answer", "It removes review sessions", "It only works with videos"]',
    1,
    'Active recall asks the learner to produce an answer before seeing feedback.',
    'medium'
  )
on conflict (id) do nothing;

insert into review_schedule (
  user_id,
  content_item_id,
  next_review_at,
  interval_stage,
  repetition_count
) values (
  '00000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  now() - interval '1 hour',
  0,
  1
) on conflict (user_id, content_item_id) do nothing;

