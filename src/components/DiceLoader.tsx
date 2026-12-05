import CubeOutline from './CubeOutline';

export default function DiceLoader({ active }: { active: boolean }) {
  return <div className="dice-loader" data-active={active}
    role={active ? 'progressbar' : undefined}
    aria-label={active ? 'Загрузка 3D-модели' : undefined}
    aria-hidden={active ? undefined : true}>
    <div className="dice-loader-content" aria-hidden="true">
      <CubeOutline />
      <span>Загрузка</span>
    </div>
  </div>;
}
