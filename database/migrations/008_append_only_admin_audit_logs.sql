BEGIN;

-- Audit history must not be editable or removable through ordinary SQL operations.
-- Keep the admin identity referenced by historical records.
ALTER TABLE admin_audit_logs
  DROP CONSTRAINT IF EXISTS admin_audit_logs_admin_id_fkey;

ALTER TABLE admin_audit_logs
  ADD CONSTRAINT admin_audit_logs_admin_id_fkey
  FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION prevent_admin_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admin_audit_logs is append-only'
    USING ERRCODE = '55000';
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS admin_audit_logs_prevent_row_mutation ON admin_audit_logs;
CREATE TRIGGER admin_audit_logs_prevent_row_mutation
  BEFORE UPDATE OR DELETE ON admin_audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION prevent_admin_audit_log_mutation();

DROP TRIGGER IF EXISTS admin_audit_logs_prevent_truncate ON admin_audit_logs;
CREATE TRIGGER admin_audit_logs_prevent_truncate
  BEFORE TRUNCATE ON admin_audit_logs
  FOR EACH STATEMENT
  EXECUTE FUNCTION prevent_admin_audit_log_mutation();

COMMIT;
