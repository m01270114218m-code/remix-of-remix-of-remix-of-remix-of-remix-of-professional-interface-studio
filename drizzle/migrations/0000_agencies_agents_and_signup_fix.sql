-- New accounts get a profile
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

INSERT INTO public.profiles (id, display_name, avatar_url)
SELECT u.id,
  left(COALESCE(NULLIF(u.raw_user_meta_data->>'full_name', ''), NULLIF(u.raw_user_meta_data->>'name', ''), split_part(COALESCE(u.email, ''), '@', 1), 'مستخدم'), 40),
  u.raw_user_meta_data->>'avatar_url'
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.moments ADD COLUMN topic text CHECK (topic IS NULL OR char_length(topic) <= 30);
CREATE INDEX moments_topic_idx ON public.moments (topic) WHERE topic IS NOT NULL;

-- Agencies
CREATE SEQUENCE public.agency_public_id_seq START 5001;

CREATE TABLE public.agencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 30),
  announcement text NOT NULL DEFAULT '' CHECK (char_length(announcement) <= 300),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  public_id bigint NOT NULL UNIQUE DEFAULT nextval('public.agency_public_id_seq'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.agency_members (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agency_members_agency_idx ON public.agency_members (agency_id, joined_at);
CREATE TABLE public.agency_requests (
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (agency_id, user_id)
);
CREATE INDEX agency_requests_user_idx ON public.agency_requests (user_id);
CREATE TABLE public.agency_exits (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  left_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.agencies, public.agency_members TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agencies TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.agency_members, public.agency_requests TO authenticated;
GRANT SELECT ON public.agency_exits TO authenticated;
GRANT ALL ON public.agencies, public.agency_members, public.agency_requests, public.agency_exits TO service_role;
GRANT USAGE ON SEQUENCE public.agency_public_id_seq TO authenticated, service_role;

ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_exits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Visitors see approved agencies" ON public.agencies FOR SELECT TO anon USING (status = 'approved');
CREATE POLICY "Accounts see approved or own agencies" ON public.agencies FOR SELECT TO authenticated
  USING (status = 'approved' OR owner_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Accounts apply for their own agency" ON public.agencies FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()) AND status = 'pending'
    AND NOT EXISTS (SELECT 1 FROM public.user_bans b WHERE b.user_id = (SELECT auth.uid()))
    AND NOT EXISTS (SELECT 1 FROM public.agency_members m WHERE m.user_id = (SELECT auth.uid())));
CREATE POLICY "Owners or managers update agency" ON public.agencies FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK (owner_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Owners or managers delete agency" ON public.agencies FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Anyone can read agency members" ON public.agency_members FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Owners accept requesters" ON public.agency_members FOR INSERT TO authenticated
  WITH CHECK (agency_id IN (SELECT a.id FROM public.agencies a WHERE a.owner_id = (SELECT auth.uid()) AND a.status = 'approved')
    AND EXISTS (SELECT 1 FROM public.agency_requests r WHERE r.agency_id = agency_members.agency_id AND r.user_id = agency_members.user_id));
CREATE POLICY "Hosts leave, owners remove, managers remove" ON public.agency_members FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid())
    OR agency_id IN (SELECT a.id FROM public.agencies a WHERE a.owner_id = (SELECT auth.uid()))
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Requester and owner read agency requests" ON public.agency_requests FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR agency_id IN (SELECT a.id FROM public.agencies a WHERE a.owner_id = (SELECT auth.uid())));
CREATE POLICY "Accounts request to join an agency" ON public.agency_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid())
    AND agency_id IN (SELECT a.id FROM public.agencies a WHERE a.status = 'approved' AND a.owner_id <> (SELECT auth.uid()))
    AND NOT EXISTS (SELECT 1 FROM public.agency_members m WHERE m.user_id = (SELECT auth.uid()))
    AND NOT EXISTS (SELECT 1 FROM public.agencies o WHERE o.owner_id = (SELECT auth.uid()) AND o.status = 'approved')
    AND NOT EXISTS (SELECT 1 FROM public.user_bans b WHERE b.user_id = (SELECT auth.uid())));
CREATE POLICY "Requester and owner remove agency requests" ON public.agency_requests FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR agency_id IN (SELECT a.id FROM public.agencies a WHERE a.owner_id = (SELECT auth.uid())));

CREATE POLICY "Accounts read own agency exit" ON public.agency_exits FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- Only a manager changes an agency's status; identity columns never change.
CREATE FUNCTION public.agency_update_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.id := OLD.id; NEW.owner_id := OLD.owner_id; NEW.public_id := OLD.public_id; NEW.created_at := OLD.created_at;
  IF NOT public.has_role(auth.uid(), 'admin') THEN NEW.status := OLD.status; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER agencies_update_guard BEFORE UPDATE ON public.agencies FOR EACH ROW EXECUTE FUNCTION public.agency_update_guard();

-- After leaving an agency, another one can be requested from the next day (Cairo time).
CREATE FUNCTION public.agency_request_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.agency_exits e WHERE e.user_id = NEW.user_id
      AND (now() AT TIME ZONE 'Africa/Cairo')::date <= (e.left_at AT TIME ZONE 'Africa/Cairo')::date) THEN
    RAISE EXCEPTION 'wait until the day after leaving' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER agency_requests_guard BEFORE INSERT ON public.agency_requests FOR EACH ROW EXECUTE FUNCTION public.agency_request_guard();

CREATE FUNCTION public.agency_member_joined() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.agency_requests WHERE user_id = NEW.user_id;
  RETURN NEW;
END $$;
CREATE TRIGGER agency_members_joined AFTER INSERT ON public.agency_members FOR EACH ROW EXECUTE FUNCTION public.agency_member_joined();

CREATE FUNCTION public.agency_member_left() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.agency_exits (user_id, left_at)
  SELECT OLD.user_id, now() WHERE EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = OLD.user_id)
  ON CONFLICT (user_id) DO UPDATE SET left_at = now();
  RETURN OLD;
END $$;
CREATE TRIGGER agency_members_left AFTER DELETE ON public.agency_members FOR EACH ROW EXECUTE FUNCTION public.agency_member_left();

-- Recharge agents
CREATE TABLE public.recharge_agents (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  contact text NOT NULL DEFAULT '' CHECK (char_length(contact) <= 60),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.agent_balances (
  user_id uuid PRIMARY KEY REFERENCES public.recharge_agents(user_id) ON DELETE CASCADE,
  balance bigint NOT NULL DEFAULT 0 CHECK (balance >= 0)
);
CREATE TABLE public.agent_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  coins bigint NOT NULL CHECK (coins > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agent_transfers_agent_idx ON public.agent_transfers (agent_id, created_at DESC);
CREATE INDEX agent_transfers_recipient_idx ON public.agent_transfers (recipient_id, created_at DESC);

GRANT SELECT, UPDATE ON public.recharge_agents TO authenticated;
GRANT SELECT ON public.agent_balances, public.agent_transfers TO authenticated;
GRANT ALL ON public.recharge_agents, public.agent_balances, public.agent_transfers TO service_role;

ALTER TABLE public.recharge_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_transfers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Accounts see active agents" ON public.recharge_agents FOR SELECT TO authenticated
  USING (active OR user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Agents edit own contact" ON public.recharge_agents FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Agent and managers read balance" ON public.agent_balances FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Parties and managers read transfers" ON public.agent_transfers FOR SELECT TO authenticated
  USING (agent_id = (SELECT auth.uid()) OR recipient_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE FUNCTION public.agent_update_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.user_id := OLD.user_id; NEW.created_at := OLD.created_at;
  IF current_user = 'authenticated' THEN NEW.active := OLD.active; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER recharge_agents_guard BEFORE UPDATE ON public.recharge_agents FOR EACH ROW EXECUTE FUNCTION public.agent_update_guard();

CREATE FUNCTION public.admin_set_agent(_public_id bigint, _active boolean) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _p public.profiles;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'only a manager can set agents' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO _p FROM public.profiles WHERE public_id = _public_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown account' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.recharge_agents (user_id, active) VALUES (_p.id, _active)
  ON CONFLICT (user_id) DO UPDATE SET active = EXCLUDED.active;
  INSERT INTO public.agent_balances (user_id) VALUES (_p.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN _p.display_name;
END $$;

CREATE FUNCTION public.admin_fund_agent(_user_id uuid, _coins bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _balance bigint;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'only a manager can fund agents' USING ERRCODE = '42501';
  END IF;
  IF _coins IS NULL OR _coins <= 0 OR _coins > 1000000000 THEN
    RAISE EXCEPTION 'invalid amount' USING ERRCODE = '22023';
  END IF;
  UPDATE public.agent_balances SET balance = balance + _coins WHERE user_id = _user_id RETURNING balance INTO _balance;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown agent' USING ERRCODE = 'P0002'; END IF;
  RETURN _balance;
END $$;

CREATE FUNCTION public.agent_transfer(_public_id bigint, _coins bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _to uuid; _balance bigint;
BEGIN
  IF _uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.recharge_agents WHERE user_id = _uid AND active)
     OR EXISTS (SELECT 1 FROM public.user_bans WHERE user_id = _uid) THEN
    RAISE EXCEPTION 'not an active agent' USING ERRCODE = '42501';
  END IF;
  IF _coins IS NULL OR _coins <= 0 OR _coins > 1000000000 THEN
    RAISE EXCEPTION 'invalid amount' USING ERRCODE = '22023';
  END IF;
  SELECT id INTO _to FROM public.profiles WHERE public_id = _public_id;
  IF _to IS NULL THEN RAISE EXCEPTION 'unknown account' USING ERRCODE = 'P0002'; END IF;
  SELECT balance INTO _balance FROM public.agent_balances WHERE user_id = _uid FOR UPDATE;
  IF _balance IS NULL OR _balance < _coins THEN
    RAISE EXCEPTION 'insufficient balance' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.agent_balances SET balance = balance - _coins WHERE user_id = _uid;
  INSERT INTO public.wallets (user_id, coins) VALUES (_to, _coins)
  ON CONFLICT (user_id) DO UPDATE SET coins = public.wallets.coins + EXCLUDED.coins, updated_at = now();
  INSERT INTO public.agent_transfers (agent_id, recipient_id, coins) VALUES (_uid, _to, _coins);
  RETURN _balance - _coins;
END $$;

REVOKE EXECUTE ON FUNCTION public.admin_set_agent(bigint, boolean), public.admin_fund_agent(uuid, bigint), public.agent_transfer(bigint, bigint), public.agency_request_guard(), public.agency_member_joined(), public.agency_member_left() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_agent(bigint, boolean), public.admin_fund_agent(uuid, bigint), public.agent_transfer(bigint, bigint) TO authenticated, service_role;