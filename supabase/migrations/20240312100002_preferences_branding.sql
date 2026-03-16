-- Task 10: Add branding columns to preferences (logo, accent colors)
alter table public.preferences
  add column if not exists logo_url text,
  add column if not exists accent_primary text default '#2563eb',
  add column if not exists accent_secondary text default '#64748b';
