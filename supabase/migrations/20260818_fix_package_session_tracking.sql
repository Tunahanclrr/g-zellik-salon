-- =========================================================
-- FIX: customer_package_summary view exposes a proper `id`
-- =========================================================
-- The "Geçersiz customer_package_id: <NULL>" error happens because
-- the summary view did not expose the customer_packages.id as `id`,
-- so frontend code sent NULL to package_sessions.customer_package_id.

CREATE OR REPLACE VIEW customer_package_summary AS
SELECT
    cp.id,                             -- ALWAYS the customer_packages.id
    cp.id AS customer_package_id,      -- kept for backward compatibility
    cp.customer_id,
    cp.package_id,
    cp.created_at,
    cp.expires_at,

    c.full_name  AS customer_name,
    c.phone      AS customer_phone,

    p.name        AS package_name,
    p.service_id,
    p.price,
    p.validity_days,
    p.total_sessions AS sessions_total,

    -- Used = number of rows in package_sessions for this customer package
    COALESCE(COUNT(ps.id) FILTER (WHERE ps.id IS NOT NULL), 0) AS sessions_used,

    -- Remaining = total - used (never negative)
    GREATEST(p.total_sessions - COALESCE(COUNT(ps.id), 0), 0) AS sessions_remaining,

    -- Status
    CASE
        WHEN p.total_sessions - COALESCE(COUNT(ps.id), 0) <= 0 THEN 'completed'
        WHEN cp.expires_at IS NOT NULL AND cp.expires_at < NOW() THEN 'expired'
        ELSE 'active'
    END AS status,

    CASE
        WHEN cp.expires_at IS NOT NULL AND cp.expires_at < NOW() THEN TRUE
        ELSE FALSE
    END AS is_expired,

    COUNT(ps.id) AS session_count

FROM customer_packages cp
JOIN customers c            ON c.id = cp.customer_id
JOIN packages p             ON p.id = cp.package_id
LEFT JOIN package_sessions ps ON ps.customer_package_id = cp.id

GROUP BY
    cp.id,
    cp.customer_id,
    cp.package_id,
    cp.created_at,
    cp.expires_at,
    c.full_name,
    c.phone,
    p.name,
    p.service_id,
    p.price,
    p.validity_days,
    p.total_sessions;


-- =========================================================
-- FIX: package_sessions insert must guarantee a valid
-- customer_package_id and enforce "not more than total"
-- =========================================================

-- Guard trigger: reject NULL / invalid customer_package_id
-- and prevent over-consumption.
CREATE OR REPLACE FUNCTION validate_package_session_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_total_sessions   INTEGER;
    v_used_sessions    INTEGER;
    v_current_remaining INTEGER;
    v_status           TEXT;
BEGIN
    IF NEW.customer_package_id IS NULL THEN
        RAISE EXCEPTION 'Geçersiz customer_package_id: NULL';
    END IF;

    -- Ensure the customer package actually exists
    IF NOT EXISTS (
        SELECT 1 FROM customer_packages
        WHERE id = NEW.customer_package_id
    ) THEN
        RAISE EXCEPTION 'Geçersiz customer_package_id: %', NEW.customer_package_id;
    END IF;

    -- Load package totals from the linked package
    SELECT
        p.total_sessions,
        COUNT(ps.id) + 1  -- +1 for the row being inserted
    INTO
        v_total_sessions,
        v_used_sessions
    FROM customer_packages cp
    JOIN packages p ON p.id = cp.package_id
    LEFT JOIN package_sessions ps ON ps.customer_package_id = cp.id
    WHERE cp.id = NEW.customer_package_id
    GROUP BY p.total_sessions;

    -- Prevent over-consumption
    IF v_total_sessions IS NOT NULL AND v_used_sessions > v_total_sessions THEN
        RAISE EXCEPTION 'Pakette kalan seans yok (toplam: %, kullanılan: %)',
            v_total_sessions, v_used_sessions - 1;
    END IF;

    RETURN NEW;
END;
$$;


DROP TRIGGER IF EXISTS validate_package_session_insert_trigger
ON package_sessions;

CREATE TRIGGER validate_package_session_insert_trigger
BEFORE INSERT ON package_sessions
FOR EACH ROW
EXECUTE FUNCTION validate_package_session_insert();


-- =========================================================
-- RLS: package_sessions must allow authenticated inserts
-- =========================================================

ALTER TABLE package_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "package_sessions_authenticated_all"
ON package_sessions;

CREATE POLICY "package_sessions_authenticated_all"
ON package_sessions
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);


-- =========================================================
-- RLS: customer_packages must allow authenticated access
-- =========================================================

ALTER TABLE customer_packages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "customer_packages_authenticated_all"
ON customer_packages;

CREATE POLICY "customer_packages_authenticated_all"
ON customer_packages
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);