BEGIN;

-- Extend the append-only audit vocabulary for the singleton public website settings record.
ALTER TABLE admin_audit_logs DROP CONSTRAINT IF EXISTS admin_audit_logs_action_check;
ALTER TABLE admin_audit_logs DROP CONSTRAINT IF EXISTS admin_audit_logs_entity_type_check;
ALTER TABLE admin_audit_logs DROP CONSTRAINT IF EXISTS admin_audit_logs_entity_action_check;

ALTER TABLE admin_audit_logs
  ADD CONSTRAINT admin_audit_logs_action_check
  CHECK (action IN (
    'order.status_changed',
    'payment.reviewed',
    'service.created',
    'service.updated',
    'service.disabled',
    'payment_account.created',
    'payment_account.updated',
    'payment_account.disabled',
    'site_settings.updated'
  ));

ALTER TABLE admin_audit_logs
  ADD CONSTRAINT admin_audit_logs_entity_type_check
  CHECK (entity_type IN ('order', 'payment', 'service', 'payment_account', 'site_settings'));

ALTER TABLE admin_audit_logs
  ADD CONSTRAINT admin_audit_logs_entity_action_check
  CHECK (
    (action = 'order.status_changed' AND entity_type = 'order')
    OR (action = 'payment.reviewed' AND entity_type = 'payment')
    OR (action LIKE 'service.%' AND entity_type = 'service')
    OR (action LIKE 'payment_account.%' AND entity_type = 'payment_account')
    OR (action = 'site_settings.updated' AND entity_type = 'site_settings')
  );

COMMIT;
