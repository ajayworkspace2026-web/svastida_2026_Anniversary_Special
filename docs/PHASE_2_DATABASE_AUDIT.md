# Phase 2 database audit — 2026-12-15

Read-only SQL verified products 2, collections 1, orders 2, customers 2, profiles 1, settings 1. All 13 public tables report RLS enabled. Policy review: active catalogue public reads; customer reads and order management admin only; profiles self-read or admin, mutations admin only. private.is_admin() checks auth.uid() against profiles.role, not user metadata. Effective role tests and application server guards still pending.

Storage: product-images and collection-images each contain four objects; about-images, ai-uploads and ai-designs have no objects reported. AI uploads private; AI designs public with anonymous read policy. Archive privacy change requires reference review. Leaked password protection disabled per advisor.

Checkout currently uses separate writes and compensating deletes. Client in-flight guard is not durable idempotency. Required next: service-role-only SECURITY INVOKER transactional RPC with explicit grants, atomic rate-limit counters, unique idempotency key and payload binding, replay-safe notifications, staging concurrency and rollback tests. Do not deploy until migration and tests are verified. No live data or schema changed.
