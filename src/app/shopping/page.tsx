import { Suspense } from 'react';
import { Metadata } from 'next';
import ShoppingContainerComp from '@/components/shoppings/ShoppingContainerComp';

export const metadata: Metadata = {
  title: '장비서:슬기로운 장보기 생활 | 장보기',
  description: '오프라인 장보기 맞춤 서비스',
  icons: {
    icon: [
      {
        url: '/images/logo.png',
        href: '/images/logo.png',
      },
    ],
  },
  openGraph: {
    title: '장비서:슬기로운 장보기 생활 | 장보기',
    description: '오프라인 장보기 맞춤 서비스',
    url: 'https://jang-assistant.vercel.app/',
    siteName: 'Jang-Assistant',
    images: [
      {
        url: 'https://jang-assistant.vercel.app/images/brandImage.jpg',
        width: 1280,
        height: 832,
      },
    ],
  },
};

const ShoppingPage = () => {
  return (
    <Suspense>
      <ShoppingContainerComp />
    </Suspense>
  );
};

export default ShoppingPage;
