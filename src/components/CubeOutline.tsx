import type { Ref } from 'react';
import { cubeOutlinePaths } from '@/lib/cubeOutline';

export default function CubeOutline({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return <svg ref={ref} viewBox="0 0 48 48" width="45" height="48" fill="none" stroke="currentColor"
    strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
    {cubeOutlinePaths.map(d => <path key={d} d={d} />)}
  </svg>;
}
