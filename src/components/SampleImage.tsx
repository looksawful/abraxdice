'use client';

import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from 'react';

type Props = Omit<ComponentPropsWithoutRef<'img'>, 'src' | 'onError'> & {
  src: string;
  onUnavailable?: () => void;
};

/** The local client file may be absent on a checkout. An error can happen before hydration. */
export default function SampleImage({ src, onUnavailable, ...props }: Props) {
  const image = useRef<HTMLImageElement>(null);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const markUnavailable = () => {
    setFailedSource(src);
    onUnavailable?.();
  };
  useEffect(() => {
    const node = image.current;
    if (node?.complete && node.naturalWidth === 0) markUnavailable();
  });
  if (failedSource === src) return null;
  return <img ref={image} src={src} {...props} onError={markUnavailable} />;
}
