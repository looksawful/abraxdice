'use client';

import { diePhotoBackgrounds, type DiePhotoBackground } from '@/lib/diePhotoBackground';
import styles from './DiePhotoBackgrounds.module.css';

export default function DiePhotoBackgrounds({ value, onChange }: {
  value: DiePhotoBackground;
  onChange: (background: DiePhotoBackground) => void;
}) {
  return <div className={styles.controls} role="group" aria-label="Фон фотографии">
    {diePhotoBackgrounds.map(option => <button key={option.id} type="button"
      aria-pressed={option.id === value} onClick={() => onChange(option.id)}>{option.label}</button>)}
  </div>;
}
