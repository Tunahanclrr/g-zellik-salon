-- =========================================================
-- PWA PUSH NOTIFICATIONS
-- =========================================================
-- 1. notifications table (if not exists)
-- 2. push_subscriptions table to store browser push subscriptions
-- 3. Trigger on notifications table to call edge function
-- 4. RLS policies

-- =========================================================
-- 0. notifications table (ensure it exists)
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

-- Index for faster unread queries
CREATE INDEX IF NOT EXISTS idx_notifications_is_read
  ON notifications(is_read);

CREATE INDEX IF NOT EXISTS idx_notifications_reservation_id
  ON notifications(reservation_id);

-- RLS for notifications
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications_authenticated_all" ON notifications;
CREATE POLICY "notifications_authenticated_all"
  ON notifications
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- =========================================================
-- 1. push_subscriptions table
-- =========================================================
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for faster lookups by user
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
  ON push_subscriptions(user_id);

-- =========================================================
-- 2. RLS policies for push_subscriptions
-- =========================================================
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Users can only see their own subscriptions
DROP POLICY IF EXISTS "push_subscriptions_select_own" ON push_subscriptions;
CREATE POLICY "push_subscriptions_select_own"
  ON push_subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert their own subscriptions
DROP POLICY IF EXISTS "push_subscriptions_insert_own" ON push_subscriptions;
CREATE POLICY "push_subscriptions_insert_own"
  ON push_subscriptions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own subscriptions
DROP POLICY IF EXISTS "push_subscriptions_update_own" ON push_subscriptions;
CREATE POLICY "push_subscriptions_update_own"
  ON push_subscriptions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own subscriptions
DROP POLICY IF EXISTS "push_subscriptions_delete_own" ON push_subscriptions;
CREATE POLICY "push_subscriptions_delete_own"
  ON push_subscriptions
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Service role can access all (for edge function)
DROP POLICY IF EXISTS "push_subscriptions_service_all" ON push_subscriptions;
CREATE POLICY "push_subscriptions_service_all"
  ON push_subscriptions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- =========================================================
-- 3. Trigger: when a notification is inserted, call edge function
-- =========================================================
-- This trigger calls the smooth-responder edge function
-- via pg_net (Supabase's async HTTP extension)

-- Ensure pg_net extension is available
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Function to send push notification via edge function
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
  -- Build the URL to open when notification is clicked
  IF NEW.reservation_id IS NOT NULL THEN
    v_url := '/reservations?highlight=' || NEW.reservation_id;
  ELSE
    v_url := '/';
  END IF;

  -- Build payload for the edge function
  v_payload := jsonb_build_object(
    'title', COALESCE(NEW.customer_name, 'Güzellik Salonu'),
    'body', NEW.message,
    'url', v_url,
    'notificationId', NEW.id
  );

  -- Call the edge function asynchronously via pg_net
  PERFORM net.http_post(
    url := current_setting('app.settings.edge_function_url', true) || '/functions/v1/smooth-responder',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
    ),
    body := v_payload
  );

  RETURN NEW;
END;
$$;

-- Drop existing trigger if any
DROP TRIGGER IF EXISTS notify_push_on_notification_insert_trigger
  ON notifications;

-- Create trigger
CREATE TRIGGER notify_push_on_notification_insert_trigger
  AFTER INSERT ON notifications
  FOR EACH ROW
  EXECUTE FUNCTION notify_push_on_notification_insert();

-- =========================================================
-- 4. Trigger on reservations to create notifications
-- =========================================================
-- When a new reservation is created or status changes,
-- create a notification record. The push trigger above
-- will then send the push notification.

CREATE OR REPLACE FUNCTION create_notification_on_reservation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_name TEXT;
  v_message TEXT;
  v_type TEXT;
BEGIN
  -- Get customer name
  SELECT full_name INTO v_customer_name
  FROM customers
  WHERE id = NEW.customer_id;

  -- Determine notification type and message
  IF TG_OP = 'INSERT' THEN
    v_type := 'reservation_created';
    v_message := 'Yeni randevu oluşturuldu: ' || COALESCE(v_customer_name, 'Müşteri');
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.reservation_status = 'cancelled' AND OLD.reservation_status != 'cancelled' THEN
      v_type := 'reservation_cancelled';
      v_message := 'Randevu iptal edildi: ' || COALESCE(v_customer_name, 'Müşteri');
    ELSIF NEW.reservation_status = 'completed' AND OLD.reservation_status != 'completed' THEN
      v_type := 'reservation_completed';
      v_message := 'Randevu tamamlandı: ' || COALESCE(v_customer_name, 'Müşteri');
    ELSIF NEW.start_at != OLD.start_at THEN
      v_type := 'reservation_time_changed';
      v_message := 'Randevu saati değiştirildi: ' || COALESCE(v_customer_name, 'Müşteri');
    ELSE
      RETURN NEW;
    END IF;
  ELSE
    RETURN NEW;
  END IF;

  -- Insert notification
  INSERT INTO notifications (
    type,
    message,
    customer_name,
    reservation_id,
    is_read
  ) VALUES (
    v_type,
    v_message,
    v_customer_name,
    NEW.id,
    false
  );

  RETURN NEW;
END;
$$;

-- Drop existing trigger if any
DROP TRIGGER IF EXISTS create_notification_on_reservation_insert
  ON reservations;

DROP TRIGGER IF EXISTS create_notification_on_reservation_update
  ON reservations;

-- Create triggers
CREATE TRIGGER create_notification_on_reservation_insert
  AFTER INSERT ON reservations
  FOR EACH ROW
  EXECUTE FUNCTION create_notification_on_reservation();

CREATE TRIGGER create_notification_on_reservation_update
  AFTER UPDATE ON reservations
  FOR EACH ROW
  EXECUTE FUNCTION create_notification_on_reservation();

-- =========================================================
-- 5. Settings for edge function URL and service role key
-- =========================================================
-- These are set via:
--   SELECT set_config('app.settings.edge_function_url', 'https://YOUR_PROJECT_REF.supabase.co', false);
--   SELECT set_config('app.settings.service_role_key', 'YOUR_SERVICE_ROLE_KEY', false);
-- Or better: set them as database settings in Supabase dashboard
-- (Settings > Database > Database Settings > App Settings)
