ALTER TABLE public.agencies ADD COLUMN logo_url text;
DROP POLICY "Accounts apply for their own agency" ON public.agencies;

CREATE FUNCTION public.admin_activate_agency(_public_id bigint, _name text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _p public.profiles;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'only a manager can activate agencies' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO _p FROM public.profiles WHERE public_id = _public_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown account' USING ERRCODE = 'P0002'; END IF;
  IF EXISTS (SELECT 1 FROM public.agency_members WHERE user_id = _p.id) THEN
    RAISE EXCEPTION 'account is a host in another agency' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.agencies (owner_id, name, status)
  VALUES (_p.id, left(COALESCE(NULLIF(btrim(_name), ''), 'وكالة ' || _p.display_name), 30), 'approved')
  ON CONFLICT (owner_id) DO UPDATE SET status = 'approved';
  DELETE FROM public.agency_requests WHERE user_id = _p.id;
  RETURN _p.display_name;
END $$;
-- The update guard lets the manager-only definer function above set the status.
REVOKE EXECUTE ON FUNCTION public.admin_activate_agency(bigint, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_activate_agency(bigint, text) TO authenticated, service_role;

CREATE FUNCTION public.agency_member_stats(_agency_id uuid, _days int DEFAULT 7)
RETURNS TABLE(user_id uuid, display_name text, avatar_url text, public_id bigint, joined_at timestamptz, moments bigint, likes bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT m.user_id, p.display_name, p.avatar_url, p.public_id, m.joined_at,
    (SELECT count(*) FROM public.moments mo WHERE mo.author_id = m.user_id AND mo.created_at > now() - make_interval(days => _days)),
    (SELECT count(*) FROM public.moment_likes l JOIN public.moments mo ON mo.id = l.moment_id WHERE mo.author_id = m.user_id AND l.created_at > now() - make_interval(days => _days)) AS likes
  FROM public.agency_members m JOIN public.profiles p ON p.id = m.user_id
  WHERE m.agency_id = _agency_id
  ORDER BY 7 DESC, 6 DESC, m.joined_at, m.user_id
$$;

-- Private messages
CREATE TABLE public.direct_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  CHECK (sender_id <> recipient_id)
);
CREATE INDEX direct_messages_sender_idx ON public.direct_messages (sender_id, created_at DESC);
CREATE INDEX direct_messages_recipient_idx ON public.direct_messages (recipient_id, created_at DESC);
REVOKE ALL ON public.direct_messages FROM anon, authenticated;
GRANT SELECT ON public.direct_messages TO authenticated;
GRANT INSERT (sender_id, recipient_id, body) ON public.direct_messages TO authenticated;
GRANT UPDATE (read_at) ON public.direct_messages TO authenticated;
GRANT ALL ON public.direct_messages TO service_role;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.can_message(_recipient uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.user_bans WHERE user_id = auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.user_blocks WHERE (blocker_id = _recipient AND blocked_id = auth.uid()) OR (blocker_id = auth.uid() AND blocked_id = _recipient))
$$;
REVOKE EXECUTE ON FUNCTION public.can_message(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_message(uuid) TO authenticated, service_role;

CREATE POLICY "Parties read their messages" ON public.direct_messages FOR SELECT TO authenticated
  USING (sender_id = (SELECT auth.uid()) OR recipient_id = (SELECT auth.uid()));
CREATE POLICY "Accounts send as themselves" ON public.direct_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = (SELECT auth.uid()) AND public.can_message(recipient_id));
CREATE POLICY "Recipients mark read" ON public.direct_messages FOR UPDATE TO authenticated
  USING (recipient_id = (SELECT auth.uid())) WITH CHECK (recipient_id = (SELECT auth.uid()));
ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;

CREATE FUNCTION public.my_conversations()
RETURNS TABLE(user_id uuid, display_name text, avatar_url text, body text, created_at timestamptz, from_me boolean, unread int)
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH mine AS (
    SELECT CASE WHEN d.sender_id = auth.uid() THEN d.recipient_id ELSE d.sender_id END AS other, d.*
    FROM public.direct_messages d WHERE d.sender_id = auth.uid() OR d.recipient_id = auth.uid()
  ), latest AS (
    SELECT DISTINCT ON (other) other, body, created_at, sender_id FROM mine ORDER BY other, created_at DESC, id
  ), waiting AS (
    SELECT other, count(*)::int AS n FROM mine WHERE recipient_id = auth.uid() AND read_at IS NULL GROUP BY other
  )
  SELECT l.other, p.display_name, p.avatar_url, l.body, l.created_at, l.sender_id = auth.uid(), COALESCE(w.n, 0)
  FROM latest l JOIN public.profiles p ON p.id = l.other LEFT JOIN waiting w ON w.other = l.other
  ORDER BY l.created_at DESC LIMIT 100
$$;

CREATE FUNCTION public.my_friends()
RETURNS TABLE(user_id uuid, display_name text, avatar_url text, public_id bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT p.id, p.display_name, p.avatar_url, p.public_id
  FROM public.user_follows f
  JOIN public.user_follows b ON b.follower_id = f.followed_id AND b.followed_id = f.follower_id
  JOIN public.profiles p ON p.id = f.followed_id
  WHERE f.follower_id = auth.uid()
  ORDER BY p.display_name, p.id LIMIT 500
$$;

-- Events shown on the «فعالية» screen
CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 60),
  art text NOT NULL DEFAULT 'winter' CHECK (art IN ('winter','arena','center','magic')),
  starts_on date NOT NULL,
  ends_on date NOT NULL CHECK (ends_on >= starts_on),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.events TO anon, authenticated;
GRANT INSERT, DELETE ON public.events TO authenticated;
GRANT ALL ON public.events TO service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read events" ON public.events FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Managers add events" ON public.events FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Managers delete events" ON public.events FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
INSERT INTO public.events (title, art, starts_on, ends_on) VALUES
  ('مغامرة سحر عيد الميلاد', 'winter', '2026-12-21', '2027-01-03'),
  ('تحدي العائلات PK', 'arena', '2026-12-17', '2026-12-27');