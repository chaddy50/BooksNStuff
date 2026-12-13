INSERT INTO media_item_creators (media_item_id, creator_id, position)
SELECT id, creator_id, 0 FROM media_items WHERE creator_id IS NOT NULL
ON CONFLICT (media_item_id, creator_id) DO NOTHING;
