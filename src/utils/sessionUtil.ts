'use client';

import { getLatestCartBySessionId } from '@/apis/carts/cartApi';
import { createSession, getOrCreateSessionIdByAnonKey, getSession } from '@/apis/sessions/sessionApi';
import { CART_STATUS } from '@/enums/carts/cartEnums';
import { getAnonKey } from './appsInTossUtil';
import { localStorageUtil } from './storageUtil';

const SESSION_ID_KEY = 'sessionId';

/** anonKey로 세션 ID를 가져온다. 앱인토스 환경이 아니거나 실패하면 undefined */
const getAnonKeySessionId = async (): Promise<string | undefined> => {
  const anonKey = await getAnonKey();
  if (!anonKey) return undefined;

  try {
    return await getOrCreateSessionIdByAnonKey(anonKey);
  } catch {
    return undefined;
  }
};

/**
 * 앱인토스 사용자의 세션에서 해당 상태의 최근 장바구니 ID를 찾는다.
 * 앱 재설치나 기기 변경으로 localStorage가 비어 있을 때 복원하는 용도
 */
export const findAnonKeyCartId = async (status: CART_STATUS): Promise<number | undefined> => {
  const sessionId = await getAnonKeySessionId();
  if (!sessionId) return undefined;

  const cart = await getLatestCartBySessionId(sessionId, status);
  return cart?.id;
};

/**
 * 익명 세션 ID를 가져오거나 새로 생성한다.
 * - 앱인토스 환경이면 anonKey에 연결된 세션을 사용하고, 실패하면 아래 방식으로 대체
 * - localStorage에 sessionId가 있으면 DB에서 검증 후 반환
 * - 없거나 DB에 존재하지 않으면 새로 생성
 */
export const getOrCreateSessionId = async (): Promise<string> => {
  const anonKeySessionId = await getAnonKeySessionId();
  if (anonKeySessionId) return anonKeySessionId;

  const storedId = localStorageUtil.get(SESSION_ID_KEY);

  if (storedId) {
    try {
      const session = await getSession(storedId);
      if (session) return session.id;
    } catch {
      // 저장된 세션이 DB에 없으면 새로 생성
    }
  }

  const newSession = await createSession();
  localStorageUtil.set(SESSION_ID_KEY, newSession.id);
  return newSession.id;
};
