import { topbarCopy, viewerCopy } from '@/content/common';
import CubeOutline from './CubeOutline';

export default function DiceLoader({ active, scope = 'scene', label = viewerCopy.loadingLabel }: {
  active: boolean; scope?: 'scene' | 'initial' | 'page'; label?: string;
}) {
  return <div className="dice-loader" data-active={active} data-scope={scope}
    data-initial-loader={scope === 'initial' ? '' : undefined}
    role={active ? 'progressbar' : undefined}
    aria-label={active ? label : undefined}
    aria-hidden={active ? undefined : true}>
    <div className="dice-loader-content" aria-hidden="true">
      <CubeOutline />
      {scope === 'initial' && <strong className="dice-loader-brand">{topbarCopy.brand}</strong>}
      <span>{scope === 'scene' ? viewerCopy.loading : label}</span>
    </div>
  </div>;
}
