-- Custom SQL migration file, put your code below! --
-- One-time backfill: most podcasts are free, so podcast items still sitting
-- at the default purchase status move to 'free'. A podcast a user already
-- marked want_to_buy/purchased is left as their deliberate choice.
UPDATE media_items
SET purchase_status = 'free'
WHERE type = 'podcast'
  AND purchase_status = 'not_purchased';