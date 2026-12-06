ALTER TABLE scans RENAME COLUMN image_url TO image_key;

UPDATE scans
SET image_key = regexp_replace(image_key, '^.*/', '')
WHERE image_key IS NOT NULL;