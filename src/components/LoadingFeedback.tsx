'use client';

import { useEffect, useState } from 'react';
import { observeMediaLoading } from '@/lib/mediaLoading';
import DiceLoader from './DiceLoader';

export default function LoadingFeedback() {
  const [active, setActive] = useState(true);
  useEffect(() => {
    // The shell is hydrated; heavy scenes and lazy media retain their own states.
    setActive(false);
    return observeMediaLoading(document.body);
  }, []);
  return <DiceLoader active={active} scope="initial" label="Загрузка сайта" />;
}
