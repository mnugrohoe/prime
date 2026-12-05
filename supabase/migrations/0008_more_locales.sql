-- 0008 More languages (owner request 2026-12-05): Korean, Japanese, Simplified and Traditional
-- Chinese join English and Indonesian. Keep in step with `locales` in lib/i18n/config.ts.

alter table public.users drop constraint if exists users_locale_check;
alter table public.users
  add constraint users_locale_check check (locale in ('en', 'id', 'ko', 'ja', 'zh-Hans', 'zh-Hant'));
