'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { getCartById } from '@/apis/carts/cartApi';
import { getCartItemsByCartId } from '@/apis/cartItems/cartItemApi';
import { CartItemType, CartType } from '@/types/carts/cartType';
import PageTemplate from '@/templates/layouts/PageTemplate';
import NotFoundComp from '@/components/notFound/NotFoundComp';
import SpinnerAtom, { SPINNER_SIZE } from '@/atoms/spinners/SpinnerAtom';
import ShoppingComp from './ShoppingComp';
import { restoreSessionId } from '@/utils/sessionUtil';

const PAGE_TITLE_PREFIX = '장비서:슬기로운 장보기 생활';

type ShoppingDataState =
  | { status: 'loading' }
  | { status: 'notFound' }
  | { status: 'success'; cart: CartType; items: CartItemType[] };

const ShoppingContainerComp: React.FC = () => {
  const searchParams = useSearchParams();
  const cartId = Number(searchParams.get('id'));
  const isValidId = Number.isInteger(cartId) && cartId > 0;

  const [data, setData] = useState<ShoppingDataState>({ status: 'loading' });

  useEffect(() => {
    if (!isValidId) return;

    let cancelled = false;

    const fetchShoppingData = async () => {
      setData({ status: 'loading' });
      try {
        await restoreSessionId();
        const [cart, items] = await Promise.all([
          getCartById(cartId) as Promise<CartType>,
          getCartItemsByCartId(cartId) as Promise<CartItemType[]>,
        ]);
        if (cancelled) return;
        if (!cart) {
          setData({ status: 'notFound' });
          return;
        }
        setData({ status: 'success', cart, items: items ?? [] });
      } catch {
        if (!cancelled) setData({ status: 'notFound' });
      }
    };

    fetchShoppingData();

    return () => {
      cancelled = true;
    };
  }, [cartId, isValidId]);

  useEffect(() => {
    if (data.status !== 'success') return;
    document.title = `${PAGE_TITLE_PREFIX} | ${data.cart.title || ''}`;
  }, [data]);

  if (!isValidId || data.status === 'notFound') return <NotFoundComp />;

  if (data.status === 'loading') {
    return (
      <div className="fixed inset-0 z-[9999] flex justify-center items-center bg-black/40">
        <SpinnerAtom size={SPINNER_SIZE.LARGE} color="white" />
      </div>
    );
  }

  return (
    <PageTemplate title={data.cart.title || ''} titleUnderline>
      <ShoppingComp key={cartId} cartId={cartId} initialCart={data.cart} initialItems={data.items} />
    </PageTemplate>
  );
};

export default ShoppingContainerComp;
