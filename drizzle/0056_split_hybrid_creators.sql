DO $$
DECLARE
	hybrid RECORD;
	part_name TEXT;
	resolved_creator_id INTEGER;
	first_creator_id INTEGER;
	pos INTEGER;
	linked_item RECORD;
BEGIN
	FOR hybrid IN SELECT id, user_id, name, biography FROM creators WHERE name LIKE '%,%' LOOP
		pos := 0;
		first_creator_id := NULL;

		FOR part_name IN
			SELECT trim(unnest(string_to_array(hybrid.name, ',')))
		LOOP
			CONTINUE WHEN part_name = '';

			SELECT id INTO resolved_creator_id FROM creators
				WHERE user_id = hybrid.user_id AND name = part_name;

			IF resolved_creator_id IS NULL THEN
				INSERT INTO creators (user_id, name, biography)
				VALUES (hybrid.user_id, part_name, CASE WHEN pos = 0 THEN hybrid.biography ELSE NULL END)
				RETURNING id INTO resolved_creator_id;
			END IF;

			IF first_creator_id IS NULL THEN
				first_creator_id := resolved_creator_id;
			END IF;

			FOR linked_item IN
				SELECT media_item_id FROM media_item_creators WHERE creator_id = hybrid.id
			LOOP
				INSERT INTO media_item_creators (media_item_id, creator_id, position)
				VALUES (linked_item.media_item_id, resolved_creator_id, pos)
				ON CONFLICT (media_item_id, creator_id) DO NOTHING;
			END LOOP;

			pos := pos + 1;
		END LOOP;

		UPDATE media_items SET creator_id = first_creator_id WHERE creator_id = hybrid.id;
		DELETE FROM media_item_creators WHERE creator_id = hybrid.id;
		DELETE FROM creators WHERE id = hybrid.id;
	END LOOP;
END $$;
