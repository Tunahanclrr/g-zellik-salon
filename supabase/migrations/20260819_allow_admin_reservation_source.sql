-- The admin panel creates manual reservations with source = 'admin'.
-- Keep the database constraint aligned with the source options in the UI.
ALTER TABLE reservations
  DROP CONSTRAINT IF EXISTS reservations_source_check;

ALTER TABLE reservations
  ADD CONSTRAINT reservations_source_check
  CHECK (source IN ('admin', 'phone', 'website', 'walk_in'));
