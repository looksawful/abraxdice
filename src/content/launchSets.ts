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
  registered?: { src: string; width: number; height: number; sha256: string };
}>;

export const launchSetHoverPhotos: readonly LaunchSetHoverPhoto[] = [
  {
    "setId": "red",
    "format": "group",
    "src": "/photos/launch-2026/hover/red.jpg",
    "width": 1296,
    "height": 800,
    "source": {
      "name": "photo_4_2026-12-15_13-12-58.jpg",
      "sha256": "d8495e45204fb076d85fa5512af43889265eb1298a37bd28634e0b1ce559eae5"
    },
    "registered": {
      "src": "/photos/launch-2026/hover/aligned/red.jpg",
      "width": 2560,
      "height": 1583,
      "sha256": "6b48f8407b35b0d02b00fcc1a5d5018801ab53f156669cccb2447febe2ea84f4"
    }
  },
  {
    "setId": "green",
    "format": "group",
    "src": "/photos/launch-2026/hover/green.jpg",
    "width": 1200,
    "height": 848,
    "source": {
      "name": "photo_6_2026-12-15_13-12-58.jpg",
      "sha256": "14103cf47b723444772c4169c9f3d0506c47282f96ba3548b89076dab229b7ac"
    },
    "registered": {
      "src": "/photos/launch-2026/hover/aligned/green.jpg",
      "width": 2560,
      "height": 1816,
      "sha256": "02d91b0b54068ded670cd9d283aabfc24081c70dce9f3ffd213ae50845054a2f"
    }
  },
  {
    "setId": "amber",
    "format": "group",
    "src": "/photos/launch-2026/hover/amber.jpg",
    "width": 1152,
    "height": 896,
    "source": {
      "name": "photo_8_2026-12-15_13-12-58.jpg",
      "sha256": "3cfb43ecb3bcb0a88d4ac7a365780210dd2658ad16759b34fc81043f34f2f8eb"
    },
    "registered": {
      "src": "/photos/launch-2026/hover/aligned/amber.jpg",
      "width": 2560,
      "height": 2019,
      "sha256": "0294e8dbb6e87f1aba9266c05ad20a9d5d95ec438759c92dc413e545640a10e1"
    }
  },
  {
    "setId": "black",
    "format": "group",
    "src": "/photos/launch-2026/hover/black.jpg",
    "width": 1216,
    "height": 848,
    "source": {
      "name": "photo_10_2026-12-15_13-12-58.jpg",
      "sha256": "a7890cb31bd954411551c0f9f960a63ae59d89f52e96e5a529fc94276a9824f9"
    },
    "registered": {
      "src": "/photos/launch-2026/hover/aligned/black.jpg",
      "width": 2560,
      "height": 1775,
      "sha256": "59eba3c6c83c226ca1c13a07738bf5b5f5bd7e9d08542452ea04d52639da7477"
    }
  },
  {
    "setId": "blue",
    "format": "group",
    "src": "/photos/launch-2026/hover/blue.jpg",
    "width": 1344,
    "height": 768,
    "source": {
      "name": "photo_12_2026-12-15_13-12-58.jpg",
      "sha256": "88f5eb866e5fbe9c6708fee54328ae1816ee3ae88c2ec109bc7480a81c701ac4"
    },
    "registered": {
      "src": "/photos/launch-2026/hover/aligned/blue.jpg",
      "width": 2560,
      "height": 1473,
      "sha256": "f19943b3c8f64f48dc7087d8fdc5692e5e9f5e11cffd5cac2ac1fdae805a15fe"
    }
  },
  {
    "setId": "red-green",
    "format": "group",
    "src": "/photos/launch-2026/hover/red-green.jpg",
    "width": 1136,
    "height": 896,
    "source": {
      "name": "photo_2_2026-12-15_13-12-58.jpg",
      "sha256": "3c17565c793aa22f0f190c429d8bf599ce3fc14609a892894f4b2e6b8726839e"
    },
    "registered": {
      "src": "/photos/launch-2026/hover/aligned/red-green.jpg",
      "width": 2560,
      "height": 2029,
      "sha256": "ac60cd8b64d473e98e46ed5551a0eaefbbe49ac3739f786b44d5e29f877fdf51"
    }
  },
  {
    "setId": "red-white",
    "format": "group",
    "src": "/photos/launch-2026/hover/red-white.jpg",
    "width": 1152,
    "height": 864,
    "source": {
      "name": "photo_14_2026-12-15_13-12-58.jpg",
      "sha256": "ce83f04926de859c6eb74462c01b6faf8f07087cb30e3d4cf0558ea7c1141120"
    },
    "registered": {
      "src": "/photos/launch-2026/hover/aligned/red-white.jpg",
      "width": 2560,
      "height": 1920,
      "sha256": "06845ec98609591872a9caa64216b8567dd7eb081abc13d83d7017c68883b16f"
    }
  }
];
