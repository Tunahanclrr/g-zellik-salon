-- =========================================================
-- COMPLETE PUSH NOTIFICATIONS
-- Adds complaint notifications and ensures every reservation update is
-- recorded. The notification INSERT trigger then delivers the web push.
-- =========================================================

-- Keep a link to the complaint so the app can open the related screen.
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS complaint_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'notifications_complaint_id_fkey'
      AND conrelid = 'public.notifications'::regclass
  ) THEN
    ALTER TABLE notifications
      ADD CONSTRAINT notifications_complaint_id_fkey
      FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE SET NULL;
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_notifications_complaint_id
  ON notifications(complaint_id);

-- A complaint is an independently created business event, so it is created
-- in the database rather than relying on an open browser tab.
CREATE OR REPLACE FUNCTION create_complaint_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_name TEXT;
BEGIN
  SELECT full_name INTO v_customer_name
  FROM customers
  WHERE id = NEW.customer_id;

  INSERT INTO notifications (type, message, customer_name, complaint_id, is_read)
  VALUES (
    'complaint_created',
    'Yeni müşteri şikayeti geldi: ' || COALESCE(v_customer_name, 'Müşteri'),
    v_customer_name,
    NEW.id,
    false
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_complaint_notification_insert ON complaints;
CREATE TRIGGER trg_complaint_notification_insert
  AFTER INSERT ON complaints
  FOR EACH ROW
  EXECUTE FUNCTION create_complaint_notification();

-- The existing function already gives meaningful labels for status/time/etc.
-- For any other reservation change it falls back to reservation_updated.
-- Remove the column filter so every successful UPDATE creates a notification.
DROP TRIGGER IF EXISTS trg_appointment_notification_update ON reservations;
CREATE TRIGGER trg_appointment_notification_update
  AFTER UPDATE ON reservations
  FOR EACH ROW
  EXECUTE FUNCTION create_appointment_notification();

-- Include complaint destinations in payloads sent to the edge function.
CREATE OR REPLACE FUNCTION notify_push_on_notification_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payload JSONB;
  v_url TEXT;
  v_api_key TEXT;
BEGIN
  IF NEW.reservation_id IS NOT NULL THEN
    v_url := '/reservations?highlight=' || NEW.reservation_id;
  ELSIF NEW.complaint_id IS NOT NULL THEN
    v_url := '/complaints?highlight=' || NEW.complaint_id;
  ELSE
    v_url := '/notifications';
  END IF;

  -- Store the server-only key in Supabase Vault with this exact name.
  SELECT decrypted_secret INTO v_api_key
  FROM vault.decrypted_secrets
  WHERE name = 'push_function_api_key'
  LIMIT 1;

  IF v_api_key IS NULL OR v_api_key = '' THEN
    RAISE WARNING 'Push notification was not sent: Vault secret push_function_api_key is not configured';
    RETURN NEW;
  END IF;

  v_payload := jsonb_build_object(
    'title', COALESCE(NEW.customer_name, 'Güzellik Salonu'),
    'body', NEW.message,
    'url', v_url,
    'notificationId', NEW.id
  );

  PERFORM net.http_post(
    url := 'https://xpbfrlgbxcxqeavadxty.supabase.co/functions/v1/rapid-function',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', v_api_key
    ),
    body := v_payload
  );

  RETURN NEW;
END;
$$;
