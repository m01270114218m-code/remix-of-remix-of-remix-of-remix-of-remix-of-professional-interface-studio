CREATE VIEW public.moment_topics WITH (security_invoker = true) AS
  SELECT topic, count(*)::int AS moments FROM public.moments WHERE topic IS NOT NULL GROUP BY topic;
GRANT SELECT ON public.moment_topics TO anon, authenticated, service_role;