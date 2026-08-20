-- Restore in-app notification creation after an older disable migration.
-- PWA/web-push delivery deliberately remains disabled.

DROP TRIGGER IF EXISTS create_notification_on_reservation_insert ON reservations;
DROP TRIGGER IF EXISTS create_notification_on_reservation_update ON reservations;
DROP TRIGGER IF EXISTS trg_appointment_notification_insert ON reservations;
DROP TRIGGER IF EXISTS trg_appointment_notification_update ON reservations;
DROP TRIGGER IF EXISTS trg_appointment_notification_delete ON reservations;
DROP TRIGGER IF EXISTS trg_complaint_notification_insert ON complaints;
DROP TRIGGER IF EXISTS notify_push_on_notification_insert_trigger ON notifications;
DROP TRIGGER IF EXISTS trg_push_on_notification_insert ON notifications;

CREATE TRIGGER trg_appointment_notification_insert
  AFTER INSERT ON reservations
  FOR EACH ROW
  EXECUTE FUNCTION create_appointment_notification();

CREATE TRIGGER trg_appointment_notification_update
  AFTER UPDATE ON reservations
  FOR EACH ROW
  EXECUTE FUNCTION create_appointment_notification();

CREATE TRIGGER trg_appointment_notification_delete
  AFTER DELETE ON reservations
  FOR EACH ROW
  EXECUTE FUNCTION create_appointment_notification();

CREATE TRIGGER trg_complaint_notification_insert
  AFTER INSERT ON complaints
  FOR EACH ROW
  EXECUTE FUNCTION create_complaint_notification();
