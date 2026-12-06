-- One receipt photo belongs to one payment.
CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_receipt ON payments(receipt_path) WHERE receipt_path IS NOT NULL;
