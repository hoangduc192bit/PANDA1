create index if not exists content_items_user_id_idx on content_items (user_id);
create index if not exists key_points_content_item_id_idx on key_points (content_item_id);
create index if not exists flashcards_content_item_id_idx on flashcards (content_item_id);
create index if not exists quiz_questions_content_item_id_idx on quiz_questions (content_item_id);
create index if not exists attempts_user_id_idx on attempts (user_id);
create index if not exists attempts_content_item_id_idx on attempts (content_item_id);
create index if not exists review_schedule_user_id_idx on review_schedule (user_id);
create index if not exists review_schedule_next_review_at_idx on review_schedule (next_review_at);
create index if not exists review_schedule_content_item_id_idx on review_schedule (content_item_id);

