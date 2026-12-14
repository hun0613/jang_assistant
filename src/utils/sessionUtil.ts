'use client';

import { getLatestCartBySessionId } from '@/apis/carts/cartApi';
import { createSession, getOrCreateSessionIdByAnonKey, getSession } from '@/apis/sessions/sessionApi';
import { CART_STATUS } from '@/enums/carts/cartEnums';
import { getAnonKey } from './appsInTossUtil';
import { localStorageUtil } from './storageUtil';
import { setRequestSessionId } from './supabaseUtil';

const SESSION_ID_KEY = 'sessionId';

let anonKeySessionPromise: Promise<string | undefined> | undefined;

/**
 * anonKey로 세션 ID를 가져온다. 앱인토스 환경이 아니거나 실패하면 undefined
 * - 동시 호출과 페이지 이동 시 중복 요청을 막기 위해 결과를 공유하고, 실패하면 다음 호출에서 다시 시도한다
 */
const getAnonKeySessionId = (): Promise<string | undefined> => {
  if (!anonKeySessionPromise) {
    anonKeySessionPromise = (async () => {
      try {
        const anonKey = await getAnonKey();
        return anonKey ? await getOrCreateSessionIdByAnonKey(anonKey) : undefined;
      } catch {
        return undefined;
      }
    })().then((sessionId) => {
      if (!sessionId) anonKeySessionPromise = undefined;
      return sessionId;
    });
  }
  return anonKeySessionPromise;
};

/**
 * 기존 세션을 찾아 요청에 적용한다. 새로 생성하지는 않으며, 없으면 undefined
 * - 저장된 장바구니를 조회하기 전에 반드시 호출해야 한다
 */
export const restoreSessionId = async (): Promise<string | undefined> => {
  const sessionId = (await getAnonKeySessionId()) ?? localStorageUtil.get(SESSION_ID_KEY) ?? undefined;
  if (sessionId) setRequestSessionId(sessionId);
  return sessionId;
};

/**
 * 앱인토스 사용자의 세션에서 해당 상태의 최근 장바구니 ID를 찾는다.
 * 앱 재설치나 기기 변경으로 localStorage가 비어 있을 때 복원하는 용도
 */
export const findAnonKeyCartId = async (status: CART_STATUS): Promise<number | undefined> => {
  const sessionId = await getAnonKeySessionId();
  if (!sessionId) return undefined;

  setRequestSessionId(sessionId);
  const cart = await getLatestCartBySessionId(sessionId, status);
  return cart?.id;
};

/**
 * 익명 세션 ID를 가져오거나 새로 생성하고 요청에 적용한다.
 * - 앱인토스 환경이면 anonKey에 연결된 세션을 사용하고, 실패하면 아래 방식으로 대체
 * - localStorage에 sessionId가 있으면 DB에서 검증 후 반환
 * - 없거나 DB에 존재하지 않으면 새로 생성
 */
export const getOrCreateSessionId = async (): Promise<string> => {
  const restoredId = await restoreSessionId();

  if (restoredId) {
    // anonKey 세션은 DB 함수가 반환한 값이므로 다시 검증하지 않는다
    if (restoredId === (await anonKeySessionPromise)) return restoredId;

    try {
      const session = await getSession(restoredId);
      if (session) return session.id;
    } catch {
      // 저장된 세션이 DB에 없으면 새로 생성
    }
  }

  const newSessionId = await createSession();
  localStorageUtil.set(SESSION_ID_KEY, newSessionId);
  setRequestSessionId(newSessionId);
  return newSessionId;
};
