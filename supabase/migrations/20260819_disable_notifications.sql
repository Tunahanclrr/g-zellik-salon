-- Disable only PWA/web-push delivery. In-app notifications remain enabled.
-- Existing notification history and browser subscriptions are retained.
DROP TRIGGER IF EXISTS notify_push_on_notification_insert_trigger ON notifications;
DROP TRIGGER IF EXISTS trg_push_on_notification_insert ON notifications;
