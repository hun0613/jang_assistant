import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const SESSION_ID_HEADER = 'x-session-id';

let requestSessionId: string | undefined;

/** 이후 모든 요청에 담아 보낼 세션 ID를 지정한다. DB는 이 세션이 소유한 데이터만 허용한다. */
export const setRequestSessionId = (sessionId: string) => {
  requestSessionId = sessionId;
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: {
    fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (requestSessionId) headers.set(SESSION_ID_HEADER, requestSessionId);
      return fetch(input, { ...init, headers });
    },
  },
});
