'use client';

import { getWindow } from './domUtil';

/**
 * 앱인토스(토스앱 WebView) 환경인지 판별한다.
 * - dev:ait 실행 시에는 devtools mock을 사용하므로 항상 앱인토스 환경으로 취급한다
 */
export const isAppsInToss = (): boolean => {
  if (process.env.NEXT_PUBLIC_AIT_DEVTOOLS === 'true') return true;

  const currentWindow = getWindow() as (Window & { ReactNativeWebView?: unknown }) | undefined;
  return !!currentWindow?.ReactNativeWebView;
};

/**
 * 앱인토스 사용자 식별키(anonKey)를 가져온다.
 * - 앱인토스 환경이 아니거나, 토스앱 버전 미지원(5.232.0 미만) / 호출 실패 시 undefined
 * - 웹 번들에 SDK가 포함되지 않도록 필요한 시점에만 불러온다
 */
export const getAnonKey = async (): Promise<string | undefined> => {
  if (!isAppsInToss()) return undefined;

  try {
    const { User } = await import('@apps-in-toss/web-framework');
    const { hash } = await User.getAnonymousKey();
    return hash || undefined;
  } catch {
    return undefined;
  }
};
