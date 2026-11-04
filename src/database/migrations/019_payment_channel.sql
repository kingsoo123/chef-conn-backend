ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS payment_channel TEXT;
