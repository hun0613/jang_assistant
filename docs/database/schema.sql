-- ========================================
-- 장비서 (Jang-Assistant) DB Schema
-- 최초 작성: #34 (2026-03-25)
-- 리전 이전 시 재사용: #50
-- ========================================

-- 1. sessions (익명 세션 관리)
CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. carts (장바구니)
CREATE TABLE IF NOT EXISTS carts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  title text NOT NULL,
  memo text,
  status text NOT NULL DEFAULT 'CREATED',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. cart_items (품목)
CREATE TABLE IF NOT EXISTS cart_items (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cart_id bigint NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  name text NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  price integer,
  status text NOT NULL DEFAULT 'IN_LIST',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 인덱스
CREATE INDEX IF NOT EXISTS idx_carts_session_id ON carts(session_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id ON cart_items(cart_id);

-- ========================================
-- 세션 식별 함수 (#66)
-- 앱은 모든 요청의 x-session-id 헤더에 세션 ID를 담아 보낸다
-- ========================================
-- 요청 헤더의 세션 ID를 반환한다. 헤더가 없거나 uuid 형식이 아니면 NULL
CREATE OR REPLACE FUNCTION public.request_session_id()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN h.value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN h.value::uuid
  END
  FROM (SELECT nullif(current_setting('request.headers', true), '')::json ->> 'x-session-id' AS value) AS h;
$$;

-- 웹 익명 세션을 생성하고 ID를 반환한다
CREATE OR REPLACE FUNCTION public.create_session()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO public.sessions DEFAULT VALUES RETURNING id;
$$;

REVOKE ALL ON FUNCTION public.request_session_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_session() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_session_id() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_session() TO anon, authenticated;

-- ========================================
-- RLS (Row Level Security) (#66)
-- 요청 헤더의 세션이 소유한 데이터만 접근할 수 있다
-- 세션 생성은 함수로만 가능하고, 수정 / 삭제는 허용하지 않는다
-- ========================================
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_sessions" ON public.sessions;
DROP POLICY IF EXISTS "own_session_select" ON public.sessions;
CREATE POLICY "own_session_select" ON public.sessions FOR SELECT TO anon
  USING (id = (SELECT public.request_session_id()));

ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_carts" ON public.carts;
DROP POLICY IF EXISTS "own_carts" ON public.carts;
CREATE POLICY "own_carts" ON public.carts FOR ALL TO anon
  USING (session_id = (SELECT public.request_session_id()))
  WITH CHECK (session_id = (SELECT public.request_session_id()));

ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_cart_items" ON public.cart_items;
DROP POLICY IF EXISTS "own_cart_items" ON public.cart_items;
CREATE POLICY "own_cart_items" ON public.cart_items FOR ALL TO anon
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.session_id = (SELECT public.request_session_id())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.session_id = (SELECT public.request_session_id())));

-- ========================================
-- 앱인토스 사용자 식별키(anonKey) ↔ 세션 매핑 (#59)
-- 식별키 노출을 막기 위해 테이블 직접 접근은 차단하고 아래 함수로만 사용한다
-- ========================================
CREATE TABLE IF NOT EXISTS public.anon_key_sessions (
  anon_key text PRIMARY KEY,
  session_id uuid NOT NULL UNIQUE REFERENCES public.sessions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.anon_key_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.anon_key_sessions FROM PUBLIC, anon, authenticated;

-- anonKey에 연결된 세션 ID를 반환하고, 없으면 세션을 생성하여 연결한다
CREATE OR REPLACE FUNCTION public.get_or_create_session_by_anon_key(p_anon_key text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_session_id uuid;
  v_new_id uuid;
BEGIN
  IF p_anon_key IS NULL OR length(trim(p_anon_key)) = 0 OR length(p_anon_key) > 512 THEN
    RAISE EXCEPTION 'invalid anon key';
  END IF;

  SELECT session_id INTO v_session_id FROM public.anon_key_sessions WHERE anon_key = p_anon_key;
  IF v_session_id IS NOT NULL THEN
    RETURN v_session_id;
  END IF;

  INSERT INTO public.sessions DEFAULT VALUES RETURNING id INTO v_new_id;
  INSERT INTO public.anon_key_sessions (anon_key, session_id)
  VALUES (p_anon_key, v_new_id)
  ON CONFLICT (anon_key) DO NOTHING;

  IF FOUND THEN
    RETURN v_new_id;
  END IF;

  -- 동시 요청이 먼저 연결한 경우: 방금 만든 세션을 지우고 기존 세션을 사용한다
  DELETE FROM public.sessions WHERE id = v_new_id;
  SELECT session_id INTO v_session_id FROM public.anon_key_sessions WHERE anon_key = p_anon_key;
  RETURN v_session_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_or_create_session_by_anon_key(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_or_create_session_by_anon_key(text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
