CREATE TABLE IF NOT EXISTS `affiliate_clicks` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text,
  `product_id` text,
  `provider` text DEFAULT 'none' NOT NULL,
  `source` text DEFAULT 'product_page' NOT NULL,
  `destination_url` text NOT NULL,
  `created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE set null
);
CREATE INDEX IF NOT EXISTS `affiliate_clicks_created_idx` ON `affiliate_clicks` (`created_at`);
CREATE INDEX IF NOT EXISTS `affiliate_clicks_user_idx` ON `affiliate_clicks` (`user_id`);
CREATE INDEX IF NOT EXISTS `affiliate_clicks_provider_idx` ON `affiliate_clicks` (`provider`);
