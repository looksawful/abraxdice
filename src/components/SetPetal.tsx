'use client';

import { useId, type ComponentPropsWithoutRef } from 'react';
import styles from './SetConfiguratorPrototype.module.css';

// Preserve the original wheel.svg contours and coordinate system.
export const petalPositions = ['northWest', 'northEast', 'east', 'southEast', 'southWest', 'west'] as const;
type PetalPosition = typeof petalPositions[number];
const paths: Record<PetalPosition, string> = {
  northWest: 'M542.191 812.577L753.313 966.655C801.432 1001.77 866.655 1002.05 915.07 967.341L1092.26 840.316C1137.33 808.001 1158.68 751.841 1146.46 697.743L1090.68 450.879C1069.4 356.72 960.504 312.941 879.974 366.173L547.445 585.984C467.189 639.035 464.48 755.863 542.191 812.577Z',
  northEast: 'M1202.89 420.52L1176.2 681.265C1170.18 740.124 1201.97 796.196 1255.32 820.82L1453.71 912.383C1504.29 935.727 1563.97 926.008 1604.87 887.769L1788.46 716.103C1858.72 650.409 1842.73 534.62 1757.41 491.241L1402.12 310.598C1316.03 266.829 1212.79 323.792 1202.89 420.52Z',
  east: 'M1874.45 803.439L1637.19 910.506C1583.63 934.674 1551.37 990.473 1556.9 1049.38L1577.46 1268.42C1582.71 1324.27 1620.9 1371.54 1674.18 1388.13L1913.39 1462.64C2004.94 1491.15 2096.38 1419.29 2090.97 1323.09L2068.46 922.476C2063 825.408 1962.46 763.721 1874.45 803.439Z',
  southEast: 'M1880.81 1575.92L1669.69 1421.84C1621.57 1386.73 1556.34 1386.45 1507.93 1421.16L1330.74 1548.18C1285.66 1580.5 1264.31 1636.66 1276.54 1690.76L1332.32 1937.62C1353.6 2031.78 1462.49 2075.56 1543.02 2022.33L1875.55 1802.52C1955.81 1749.46 1958.52 1632.64 1880.81 1575.92Z',
  southWest: 'M1219.76 1961.69L1246.45 1700.94C1252.47 1642.08 1220.68 1586.01 1167.33 1561.39L968.944 1469.83C918.365 1446.48 858.676 1456.2 817.781 1494.44L634.192 1666.11C563.935 1731.8 579.924 1847.59 665.242 1890.97L1020.53 2071.61C1106.62 2115.38 1209.86 2058.42 1219.76 1961.69Z',
  west: 'M560.111 1583L797.372 1475.94C850.929 1451.77 883.188 1395.97 877.658 1337.06L857.094 1118.02C851.852 1062.17 813.661 1014.9 760.375 998.308L521.162 923.802C429.618 895.29 338.177 967.148 343.584 1063.35L366.101 1463.97C371.556 1561.03 472.096 1622.72 560.111 1583Z',
};

// Outer path bounds in the original viewBox, then the existing content anchor (%).
const frames: Record<PetalPosition, [number, number, number, number, number, number]> = {
  northWest: [485, 343, 665, 651, 28, 22],
  northEast: [1175, 295, 658, 630, 67, 21],
  east: [1556, 791, 536, 678, 84, 48],
  southEast: [1273, 1395, 665, 651, 72, 80],
  southWest: [590, 1457, 658, 630, 35, 82],
  west: [343, 917, 536, 679, 17, 55],
};
const percent = (value: number) => `${value * 100}%`;

type Props = ComponentPropsWithoutRef<'button'> & { position: PetalPosition; staticDisplay?: boolean; 'data-shape'?: string };

export default function SetPetal({ position, children, className = '', style, staticDisplay = false, type = 'button', 'data-shape': shape, ...props }: Props) {
  const id = useId();
  const pathId = `${id}-path`;
  const clipId = `${id}-clip`;
  const [x, y, width, height, contentX, contentY] = frames[position];

  const frameProps = { 'data-petal': position, 'data-shape': shape, className: `${styles.petalButton} ${className}`, style: { ...style,
      left: percent((x - 300) / 1820), top: percent((y - 275) / 1820),
      width: percent(width / 1820), height: percent(height / 1820), clipPath: `url("#${clipId}")`,
    } as React.CSSProperties };
  const content = <>
    <svg className={styles.petalSurface} viewBox={`${x} ${y} ${width} ${height}`} aria-hidden="true" focusable="false">
      <defs>
        <path id={pathId} d={paths[position]} vectorEffect="non-scaling-stroke" />
        <clipPath id={clipId} clipPathUnits="objectBoundingBox">
          <use href={`#${pathId}`} transform={`scale(${1 / width} ${1 / height}) translate(${-x} ${-y})`} />
        </clipPath>
      </defs>
      <use href={`#${pathId}`} className={styles.petalFill} />
      <use href={`#${pathId}`} className={styles.petalFocus} />
      <use href={`#${pathId}`} className={styles.petalOutline} />
    </svg>
    <span className={`${styles.slot} ${styles.petalContent}`} style={{
      left: percent((300 + contentX * 18.2 - x) / width), top: percent((275 + contentY * 18.2 - y) / height),
      width: percent(1820 * .28 / width), height: percent(1820 * .25 / height),
    }}>{children}</span>
  </>;
  return staticDisplay ? <div {...frameProps}>{content}</div> : <button {...props} type={type} {...frameProps}>{content}</button>;
}
