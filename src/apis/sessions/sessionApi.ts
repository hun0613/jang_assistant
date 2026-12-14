import { supabase } from '@/utils/supabaseUtil';

export const createSession = async () => {
  const { data, error } = await supabase.from('sessions').insert({}).select().single();

  if (error) throw new Error(error.message);
  return data;
};

export const getSession = async (sessionId: string) => {
  const { data, error } = await supabase.from('sessions').select('*').eq('id', sessionId).single();

  if (error) throw new Error(error.message);
  return data;
};

/** anonKey에 연결된 세션 ID를 반환한다. 연결된 세션이 없으면 생성 후 연결한다. */
export const getOrCreateSessionIdByAnonKey = async (anonKey: string): Promise<string> => {
  const { data, error } = await supabase.rpc('get_or_create_session_by_anon_key', { p_anon_key: anonKey });

  if (error) throw new Error(error.message);
  return data;
};
