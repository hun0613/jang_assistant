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

-- RLS (Row Level Security)
-- 현재: anon 전체 허용 (로그인 미구현)
-- TODO: 로그인 구현 시 세션/유저 기반 정책으로 교체
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anon_sessions" ON sessions FOR ALL TO anon USING (true) WITH CHECK (true);

ALTER TABLE carts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anon_carts" ON carts FOR ALL TO anon USING (true) WITH CHECK (true);

ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anon_cart_items" ON cart_items FOR ALL TO anon USING (true) WITH CHECK (true);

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
