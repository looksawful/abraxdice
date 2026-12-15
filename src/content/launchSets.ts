// ABRAX launch album, 15 December 2026. Prices are in kopecks.
export const launchSets = [
  {
    "id": "red",
    "title": "Красный",
    "accent": "red",
    "priceKopecks": 140000,
    "hasPercentile": true,
    "photo": {
      "src": "/photos/launch-2026/red.jpg",
      "width": 2560,
      "height": 1583,
      "source": {
        "name": "photo_1_2026-12-15_13-11-57.jpg",
        "sha256": "04063f7b29534da5ad10e7bb8ffa639e38afe311ef856b46df15fc4d473888a6"
      }
    }
  },
  {
    "id": "green",
    "title": "Зелёный",
    "accent": "green",
    "priceKopecks": 140000,
    "hasPercentile": true,
    "photo": {
      "src": "/photos/launch-2026/green.jpg",
      "width": 2560,
      "height": 1816,
      "source": {
        "name": "photo_2_2026-12-15_13-11-57.jpg",
        "sha256": "da884f67507f4719088720a8659f9399ca7a7beab9cd872c296a540901d8baaf"
      }
    }
  },
  {
    "id": "amber",
    "title": "Янтарный",
    "accent": "amber",
    "priceKopecks": 140000,
    "hasPercentile": true,
    "photo": {
      "src": "/photos/launch-2026/amber.jpg",
      "width": 2560,
      "height": 2019,
      "source": {
        "name": "photo_3_2026-12-15_13-11-57.jpg",
        "sha256": "3f92fe58415c8b9bdfbc96b734cf38ad1b57d5c36eeb6de131c10789f25c3018"
      }
    }
  },
  {
    "id": "black",
    "title": "Чёрный",
    "accent": "black",
    "priceKopecks": 140000,
    "hasPercentile": true,
    "photo": {
      "src": "/photos/launch-2026/black.jpg",
      "width": 2560,
      "height": 1775,
      "source": {
        "name": "photo_4_2026-12-15_13-11-57.jpg",
        "sha256": "607454df6a515feb8d5d57daa425b1e87c9c867c228fce7c2afad242a3ea0407"
      }
    }
  },
  {
    "id": "blue",
    "title": "Синий",
    "accent": "blue",
    "priceKopecks": 140000,
    "hasPercentile": true,
    "photo": {
      "src": "/photos/launch-2026/blue.jpg",
      "width": 2560,
      "height": 1473,
      "source": {
        "name": "photo_5_2026-12-15_13-11-57.jpg",
        "sha256": "096b503bc2c599da50c248761585e86e331827f33b12681ae42bd7cf10091a93"
      }
    }
  },
  {
    "id": "red-green",
    "title": "Красно-зелёный",
    "accent": "green",
    "priceKopecks": 140000,
    "hasPercentile": true,
    "photo": {
      "src": "/photos/launch-2026/red-green.jpg",
      "width": 2560,
      "height": 2029,
      "source": {
        "name": "photo_6_2026-12-15_13-11-57.jpg",
        "sha256": "40bf6efe067361608f163535e3b2105fd037d8ebd6d55dc5267c99b9dd5be115"
      }
    }
  },
  {
    "id": "red-white",
    "title": "Красно-белый",
    "accent": "red",
    "priceKopecks": 120000,
    "hasPercentile": false,
    "photo": {
      "src": "/photos/launch-2026/red-white.jpg",
      "width": 2560,
      "height": 1920,
      "source": {
        "name": "photo_7_2026-12-15_13-11-57.jpg",
        "sha256": "3643c96f1ca06768b1e3dd57f9e48c1bdf1695fec2f41992e11fc0f518493969"
      }
    }
  }
] as const;

export const launchPackagingPhoto = {
  "id": "pouches",
  "title": "Фирменные мешочки ABRAX",
  "src": "/photos/launch-2026/pouches.jpg",
  "width": 1072,
  "height": 960,
  "source": {
    "name": "photo_8_2026-12-15_13-11-57.jpg",
    "sha256": "8c9c1a5236d076d89a8f18b611fb6c7b1f2d46dd28a8f4f26f2da1ff0e3d9056"
  }
} as const;

/** Only confirmed white-background photos of the actual launch sets belong here. */
export type LaunchSetHoverPhoto = Readonly<{
  setId: (typeof launchSets)[number]['id'];
  format: 'single' | 'group';
  src: string;
  width: number;
  height: number;
  source: { name: string; sha256: string };
}>;

export const launchSetHoverPhotos: readonly LaunchSetHoverPhoto[] = [];
