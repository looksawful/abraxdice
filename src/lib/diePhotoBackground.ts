import { launchDiePhotos } from '../content/launchDiePhotos.ts';

export const diePhotoBackgrounds = [
  { id: 'original', label: 'Оригинал' },
  { id: 'transparent', label: 'Прозрачный' },
  { id: 'white', label: 'Белый' },
  { id: 'black', label: 'Чёрный' },
] as const;

export type DiePhotoBackground = (typeof diePhotoBackgrounds)[number]['id'];

const cutouts = new Map(launchDiePhotos.map(({ src }) => [
  src, src.replace('/dice/', '/dice-cutouts/'),
]));

/** Only the individually photographed launch dice have a verified cutout. */
export function diePhotoSource(src: string, background: DiePhotoBackground) {
  const cutout = background === 'original' ? undefined : cutouts.get(src);
  return cutout ? { src: cutout, background } : { src, background: 'original' as const };
}

export const hasDiePhotoCutout = (src: string): boolean => cutouts.has(src);
