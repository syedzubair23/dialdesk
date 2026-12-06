-- Optional receipt photo per payment: the private Vercel Blob pathname, set only when the payment is inserted.
-- Payments stay append-only; this column is never updated.
ALTER TABLE payments ADD COLUMN receipt_path TEXT;
