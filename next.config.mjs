/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  // 앱인토스 WebView 미니앱은 정적 번들 업로드 방식 → 정적 export (out/)
  output: 'export',
  // 정적 export에서는 Next 이미지 최적화 서버를 사용할 수 없음
  images: {
    unoptimized: true,
  },
  // /shopping → /shopping/index.html 구조로 생성하여 정적 호스팅 호환성 확보
  trailingSlash: true,
  // dev:ait 실행 시에만 앱인토스 SDK를 devtools mock으로 대체
  webpack: (config, { dev }) => {
    if (dev && process.env.NEXT_PUBLIC_AIT_DEVTOOLS === 'true') {
      config.resolve.alias['@apps-in-toss/web-framework$'] = '@apps-in-toss/devtools/mock/3x';
      // dev와 webpack 캐시를 공유하면 이전 실행의 SDK/mock이 그대로 로드되므로 캐시를 사용하지 않는다
      config.cache = false;
    }
    return config;
  },
};

export default nextConfig;
