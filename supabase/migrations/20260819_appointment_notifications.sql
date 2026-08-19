-- =========================================================
-- APPOINTMENT NOTIFICATIONS + PUSH
-- =========================================================
-- 1. Ensure notifications table
-- 2. Trigger on reservations: INSERT / UPDATE (status, time) / DELETE
-- 3. Call rapid-function via pg_net
-- 4. Extend RLS

-- =========================================================
-- 0. NOTIFICATIONS TABLE (ensure exists)
-- =========================================================
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL DEFAULT 'reservation_created',
  message TEXT NOT NULL,
  customer_name TEXT,
  reservation_id UUID REFERENCES reservations(id) ON DELETE CASCADE,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_reservation_id ON notifications(reservation_id);

-- Ensure notifications table is in the realtime publication
-- so postgres_changes subscriptions work.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
  END IF;
END $$;

-- RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'notifications' AND policyname = 'notifications_authenticated_all'
  ) THEN
    CREATE POLICY "notifications_authenticated_all"
      ON notifications
      FOR ALL
      TO authenticated
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

-- =========================================================
-- 1. NOTIFICATION TRIGGER ON RESERVATIONS
--    INSERT → "reservation_created"
--    UPDATE → time changed → "reservation_time_changed"
--            → status changed → cancelled/completed/no_show
--    DELETE → "reservation_cancelled" (fallback for hard deletes)
-- =========================================================

CREATE OR REPLACE FUNCTION create_appointment_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_name TEXT;
  v_message      TEXT;
  v_type          TEXT;
  v_reservation_id UUID;
BEGIN
  -- Resolve customer name
  SELECT full_name INTO v_customer_name
  FROM customers
  WHERE id = COALESCE(NEW.customer_id, OLD.customer_id);

  -- Determine type/message based on operation
  IF TG_OP = 'INSERT' THEN
    v_type := 'reservation_created';
    v_message := 'Yeni randevu oluşturuldu: ' || COALESCE(v_customer_name, 'Müşteri');
    v_reservation_id := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN
    v_type := 'reservation_cancelled';
    v_message := 'Randevu iptal edildi: ' || COALESCE(v_customer_name, 'Müşteri');
    -- Use NULL reservation_id because the row is gone (FK cascade)
    v_reservation_id := NULL;
  ELSIF NEW.reservation_status IS DISTINCT FROM OLD.reservation_status THEN
    IF NEW.reservation_status = 'cancelled' THEN
      v_type := 'reservation_cancelled';
      v_message := 'Randevu iptal edildi: ' || COALESCE(v_customer_name, 'Müşteri');
    ELSIF NEW.reservation_status = 'confirmed' AND OLD.reservation_status = 'pending' THEN
      v_type := 'reservation_confirmed';
      v_message := 'Randevu onaylandı: ' || COALESCE(v_customer_name, 'Müşteri');
    ELSIF NEW.reservation_status = 'completed' THEN
      v_type := 'reservation_completed';
      v_message := 'Randevu tamamlandı: ' || COALESCE(v_customer_name, 'Müşteri');
    ELSIF NEW.reservation_status = 'no_show' THEN
      v_type := 'reservation_no_show';
      v_message := 'Müşteri gelmedi: ' || COALESCE(v_customer_name, 'Müşteri');
    ELSE
      -- Fallback: generic update
      v_type := 'reservation_updated';
      v_message := 'Randevu güncellendi: ' || COALESCE(v_customer_name, 'Müşteri');
    END IF;
    v_reservation_id := NEW.id;
  ELSIF NEW.start_at IS DISTINCT FROM OLD.start_at THEN
    v_type := 'reservation_time_changed';
    v_message := 'Randevu saati değiştirildi: ' || COALESCE(v_customer_name, 'Müşteri');
    v_reservation_id := NEW.id;
  ELSIF NEW.staff_id IS DISTINCT FROM OLD.staff_id
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.notes IS DISTINCT FROM OLD.notes
     OR NEW.source IS DISTINCT FROM OLD.source THEN
    v_type := 'reservation_updated';
    v_message := 'Randevu düzenlendi: ' || COALESCE(v_customer_name, 'Müşteri');
    v_reservation_id := NEW.id;
  ELSE
    -- No meaningful change, skip
    RETURN COALESCE(NEW, OLD);
  END IF;

  -- Insert notification
  INSERT INTO notifications (type, message, customer_name, reservation_id, is_read)
  VALUES (v_type, v_message, v_customer_name, v_reservation_id, false);

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Drop old triggers (from previous migration) and recreate
DROP TRIGGER IF EXISTS create_notification_on_reservation_insert ON reservations;
DROP TRIGGER IF EXISTS create_notification_on_reservation_update ON reservations;
DROP TRIGGER IF EXISTS trg_appointment_notification_insert ON reservations;
DROP TRIGGER IF EXISTS trg_appointment_notification_update ON reservations;
DROP TRIGGER IF EXISTS trg_appointment_notification_delete ON reservations;

CREATE TRIGGER trg_appointment_notification_insert
  AFTER INSERT ON reservations
  FOR EACH ROW
  EXECUTE FUNCTION create_appointment_notification();

CREATE TRIGGER trg_appointment_notification_update
  AFTER UPDATE ON reservations
  FOR EACH ROW
  WHEN (
    NEW.reservation_status IS DISTINCT FROM OLD.reservation_status
    OR NEW.start_at IS DISTINCT FROM OLD.start_at
    OR NEW.staff_id IS DISTINCT FROM OLD.staff_id
    OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
    OR NEW.notes IS DISTINCT FROM OLD.notes
    OR NEW.source IS DISTINCT FROM OLD.source
  )
  EXECUTE FUNCTION create_appointment_notification();

CREATE TRIGGER trg_appointment_notification_delete
  AFTER DELETE ON reservations
  FOR EACH ROW
  EXECUTE FUNCTION create_appointment_notification();

-- =========================================================
-- 2. PUSH: Call the rapid-function Edge Function via pg_net
-- =========================================================

-- Ensure pg_net extension exists
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Function to notify the edge function asynchronously
CREATE OR REPLACE FUNCTION notify_push_on_notification_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payload JSONB;
  v_url TEXT;
BEGIN
  -- Build URL to open in notification click
  IF NEW.reservation_id IS NOT NULL THEN
    v_url := '/reservations?highlight=' || NEW.reservation_id;
  ELSE
    v_url := '/';
  END IF;

  -- Build payload for edge function
  v_payload := jsonb_build_object(
    'title', COALESCE(NEW.customer_name, 'Güzellik Salonu'),
    'body', NEW.message,
    'url', v_url,
    'notificationId', NEW.id
  );

  -- Call async via pg_net (http_post with no wait)
  PERFORM net.http_post(
    url := current_setting('app.settings.edge_function_url', true) || '/functions/v1/rapid-function',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
    ),
    body := v_payload
  );

  RETURN NEW;
END;
$$;

-- Drop existing triggers (new + old naming)
DROP TRIGGER IF EXISTS trg_push_on_notification_insert ON notifications;
DROP TRIGGER IF EXISTS notify_push_on_notification_insert_trigger ON notifications;

-- Create trigger: after insert on notifications → send push
CREATE TRIGGER trg_push_on_notification_insert
  AFTER INSERT ON notifications
  FOR EACH ROW
  EXECUTE FUNCTION notify_push_on_notification_insert();
