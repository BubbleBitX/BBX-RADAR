-- One-click "mark as read" links inside alert emails.
-- Stores only a SHA-256 hash of the token embedded in the email link.
ALTER TABLE `notification_deliveries` ADD `action_token_hash` text;
