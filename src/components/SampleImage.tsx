'use client';

import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from 'react';

type Props = Omit<ComponentPropsWithoutRef<'img'>, 'src' | 'onError'> & {
  src: string;
  onUnavailable?: () => void;
  onAvailable?: () => void;
};

/** The local client file may be absent on a checkout. An error can happen before hydration. */
export default function SampleImage({ src, onUnavailable, onAvailable, onLoad, ...props }: Props) {
  const image = useRef<HTMLImageElement>(null);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const markUnavailable = () => {
    setFailedSource(src);
    onUnavailable?.();
  };
  useEffect(() => {
    const node = image.current;
    if (!node?.complete) return;
    if (node.naturalWidth === 0) markUnavailable();
    else onAvailable?.();
  });
  if (failedSource === src) return null;
  return <img ref={image} src={src} {...props} onLoad={event => { onAvailable?.(); onLoad?.(event); }} onError={markUnavailable} />;
}
