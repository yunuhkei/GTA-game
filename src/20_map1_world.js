'use strict';
/* ===== the county: terrain function, road network (plan view only; heights follow the land), carving, ground colours =====
   x = east, z = south, y = up, metres. Everything here is deterministic. */
const W = {
  half: 5120,
  T: 5,
  N: 2048,
  sea: 0,
  hmin: -60,
  hrange: 720,
  hm: null,
  col: null,
  CN: 1536,
  city: null
}; /* 10.2 km square heightmap, 5 m cells; the sea is to the west and south, the land runs out to the north and east */
W.size = W.half * 2;
/* ---- the county's districts (San Francisco / California inspired). All coordinates in metres. ---- */
const CITY = {
  x0: -1330,
  z0: -170,
  x1: -470,
  z1: 700
}; /* the downtown box (two street grids meeting at Market Street), ringed by a boulevard */
const MARKET = {
  x0: -1240,
  z0: 700,
  x1: -470,
  z1: -6,
  hw: 13
}; /* the diagonal avenue that splits the two grids (corner to corner of the box) */
const PARK = {x0: -1450, z0: 392, x1: -1010, z1: 453}; /* Golden Gate Park style green strip with a lake, between two edge streets */
const VALLEY = {x0: 230, z0: 520, x1: 1050, z1: 1290}; /* LA style: wide boulevards, low buildings, palms */
const BEACH = {x0: -520, z0: 2540, x1: -130, z1: 2780}; /* Santa Cruz style beach town on the south coast, boardwalk + pier */
const RESORT = {x0: 1380, z0: 1420, x1: 1860, z1: 1900}; /* Palm Springs style desert resort: wide palm boulevards, pools, golf */
const HILLS = [
  [-860, 0, 40, 230],
  [-1100, -90, 52, 210],
  [-640, 790, 56, 250],
  [-520, 850, 40, 190],
  [-1390, 250, 22, 150]
]; /* Nob Hill, Russian Hill, Twin Peaks */
const LAKES = [
  [-1235, 412, 22, -3],
  [4100, 650, 420, -3],
  [-1950, -2500, 200, -3]
]; /* Golden Gate Park, the desert lake, the farm lake */
const RIDGES = [[1580, -250, 560, -70, 74, 130]]; /* the Mulholland ridge: x0,z0,x1,z1,height,half-width */
const PEAKS = [
  [1950, -1950, 330, 900],
  [2550, -1000, 200, 600],
  /* the northern range (snow above about 360 m) and the north-east mountains */
  [-300, -4150, 440, 700],
  [1000, -4200, 490, 720],
  [2300, -3950, 430, 700],
  [3500, -3700, 390, 700],
  [-1500, -3950, 330, 700],
  [600, -3750, 300, 500],
  [4300, -2700, 370, 750],
  /* hills on the new north-west peninsula, the south-west headland and the west island */
  [-3150, -1900, 150, 480],
  [-2750, 2350, 90, 380],
  [-3500, 350, 70, 260]
];
/* the mesa and its canyon in the north-east desert: a plateau with a winding trench cut through it (the canyon road follows the trench) */
const MESA = {x0: 2900, z0: -3100, x1: 4700, z1: 300, h: 75};
const CANYON = [
  [3000, 350],
  [3250, -100],
  [3500, -350],
  [3550, -800],
  [3800, -1200],
  [4000, -1700],
  [3900, -2300],
  [3600, -2700]
];
function canyonDist(x, z) {
  let d = 1e9;
  for (let i = 0; i < CANYON.length - 1; i++) {
    const a = CANYON[i],
      b = CANYON[i + 1],
      ex = b[0] - a[0],
      ez = b[1] - a[1];
    let t = ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const q = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t);
    if (q < d) d = q;
  }
  return d;
}
/* the new towns and industrial areas that fill the gaps (each a street grid ringed by a boulevard) */
const TOWN_PAC = {x0: -1800, z0: 1380, x1: -1480, z1: 1640}; /* Pacifica: a coastal village on the coast road */
const TOWN_FRE = {x0: -1650, z0: -2250, x1: -1350, z1: -2030}; /* Fresno: the farm town */
const TOWN_BAR = {x0: 3500, z0: 1250, x1: 3860, z1: 1560}; /* Barstow: a desert town */
const TOWN_BIG = {x0: -350, z0: -3250, x1: -30, z1: -3000}; /* Big Pines: a mountain village in the northern foothills */
const IND_HAR = {x0: 900, z0: 2560, x1: 1500, z1: 2760}; /* the harbour industrial area on the south coast */
const IND_MOJ = {x0: 3150, z0: 2150, x1: 3600, z1: 2420}; /* Mojave Works: a desert refinery and warehouses */
/* three more cities, each with its own look (world 1c) */
const CITY_VEG = {x0: 3960, z0: 1820, x1: 4480, z1: 2400}; /* Las Vegas: a neon casino strip in the south-east desert */
const CITY_SAC = {x0: 70, z0: -2240, x1: 540, z1: -1800}; /* Sacramento: a brick capital city with a domed capitol, north of the ring */
const CITY_SJ = {
  x0: -380,
  z0: -930,
  x1: 240,
  z1: -450
}; /* San Jose: glass tech campuses round a ring-shaped headquarters, inside the ring */
/* four more towns on the long empty highways (each joined to the network at two points, so the highway runs through a town instead of past nothing) */
const TOWN_GIL = {x0: -900, z0: 1750, x1: -560, z1: 2050}; /* Gilroy: a farm town between the ring and the coast road */
const TOWN_IND = {x0: 1950, z0: 1950, x1: 2250, z1: 2250}; /* Indio: a desert town between the southern highway and the east loop */
const TOWN_HES = {x0: 2380, z0: -300, x1: 2720, z1: 40}; /* Hesperia: on the east highway to Barstow, on a levelled shelf */
const TOWN_TAH = {
  x0: 500,
  z0: -3000,
  x1: 820,
  z1: -2720
}; /* Tahoe: a pine village in the northern foothills, between Big Pines and the pass */
const TOWN_BIS = {
  x0: 1850,
  z0: -3050,
  x1: 2150,
  z1: -2800
}; /* Bishop: a mountain town on the new northern highway from Tahoe to the canyon rim */
const TERRACES = [
  [-190, -3125, 380, 85],
  [2550, -130, 380, 18],
  [660, -2860, 360, 70],
  [2000, -2925, 330, 155]
]; /* flattened sites: x,z,radius,height */
const ZONES = [
  {b: TOWN_PAC, c: [0.3, 0.27, 0.22]},
  {b: TOWN_FRE, c: [0.26, 0.24, 0.19]},
  {b: TOWN_BAR, c: [0.33, 0.27, 0.19]},
  {b: TOWN_BIG, c: [0.2, 0.2, 0.19]},
  {b: IND_HAR, c: [0.2, 0.2, 0.2]},
  {b: IND_MOJ, c: [0.25, 0.23, 0.2]},
  {b: CITY_VEG, c: [0.3, 0.25, 0.19], d: 0.85},
  {b: CITY_SAC, c: [0.19, 0.2, 0.17], d: 0.8},
  {b: CITY_SJ, c: [0.2, 0.22, 0.2], d: 0.8},
  {b: TOWN_GIL, c: [0.27, 0.25, 0.19], d: 0.7},
  {b: TOWN_IND, c: [0.33, 0.28, 0.2], d: 0.7},
  {b: TOWN_HES, c: [0.29, 0.26, 0.2], d: 0.7},
  {b: TOWN_TAH, c: [0.2, 0.2, 0.19], d: 0.7},
  {b: TOWN_BIS, c: [0.22, 0.21, 0.19], d: 0.7}
]; /* ground colour (linear) inside each */
const FIELDS = []; /* farm fields: {b,c:[[r,g,b],[r,g,b]]} (filled in with the farm roads) */
const FARMS = []; /* {x,z,cs,sn}: a barn, silo, house and shed */
const SAFEHOUSES = [],
  REPAIRS = [],
  RSTOPS = []; /* RSTOPS: roadside stops on the long empty roads: gas stations, diners, motels, a few houses */
// /* REPAIRS: the drive-through repair shops, picked beside the main roads by pickRepairs */ /* {id,name,x,z,yaw} filled in by defineWorld */
const inBox = (x, z, B, m) => x > B.x0 - m && x < B.x1 + m && z > B.z0 - m && z < B.z1 + m && (!B.pl || polySd(B.pl, x, z) > -m);
/* the old districts get an irregular outline: the box with its corners cut at different angles and an edge or two pushed out (convex, so the street grids still clip
   with planes). B.poly: the corners, clockwise from the north-west; B.pl: the planes [nx,nz,c] (outward normal). Every point where a road joins stays on an uncut stretch of the edge. */
function polyPlanes(V) {
  let ax = 0,
    az = 0;
  for (const v of V) {
    ax += v[0] / V.length;
    az += v[1] / V.length;
  }
  return V.map((a, i) => {
    const b = V[(i + 1) % V.length];
    let nx = b[1] - a[1],
      nz = -(b[0] - a[0]);
    const l = Math.hypot(nx, nz);
    nx /= l;
    nz /= l;
    if (nx * (ax - a[0]) + nz * (az - a[1]) > 0) {
      nx = -nx;
      nz = -nz;
    }
    return [nx, nz, nx * a[0] + nz * a[1]];
  });
}
function polySd(pl, x, z) {
  let m = 1e9;
  for (const p of pl) {
    const d = p[2] - (p[0] * x + p[1] * z);
    if (d < m) m = d;
  }
  return m;
} /* how far inside (negative: outside, roughly) */
function setPoly(B, V) {
  B.poly = V;
  B.pl = polyPlanes(V);
}
setPoly(CITY, [
  [-1180, -170],
  [-900, -202],
  [-640, -170],
  [-470, -60],
  [-470, 430],
  [-520, 700],
  [-1290, 700],
  [-1330, 650],
  [-1330, 168]
]);
setPoly(VALLEY, [
  [420, 520],
  [860, 520],
  [1050, 680],
  [1050, 1000],
  [905, 1290],
  [400, 1290],
  [230, 1150],
  [205, 925],
  [230, 700]
]);
setPoly(BEACH, [
  [-450, 2540],
  [-200, 2540],
  [-130, 2602],
  [-130, 2780],
  [-520, 2780],
  [-520, 2618]
]);
setPoly(RESORT, [
  [1525, 1420],
  [1765, 1420],
  [1860, 1515],
  [1860, 1775],
  [1752, 1900],
  [1500, 1900],
  [1380, 1810],
  [1380, 1565]
]);
/* the coastline: the shore's distance from the middle of the land (1250, -900) every half degree (in 5 m units), designed so that every road, town and
   garage keeps at least 260 m of land round it and the beach town and the harbour stay on the shore: a peninsula to the north-west, a cove on the west coast,
   a headland to the south-west, a long point to the south, bays in the east, a fjord and a bay in the north, the corners rounded off. Plus three islands. */
const COAST_C = [1250, -900],
  COAST_R = [
    879, 888, 898, 906, 915, 922, 928, 934, 939, 944, 947, 951, 954, 957, 959, 962, 964, 966, 967, 968, 970, 972, 973, 975, 978, 982, 985,
    988, 992, 995, 997, 999, 1002, 1004, 1007, 1009, 1010, 1011, 1011, 1010, 1008, 1006, 1002, 996, 990, 983, 975, 963, 945, 921, 898, 882,
    884, 896, 903, 899, 891, 882, 873, 864, 856, 848, 841, 835, 829, 824, 819, 815, 811, 807, 804, 801, 799, 796, 794, 792, 791, 789, 788,
    787, 787, 788, 790, 790, 791, 792, 794, 796, 795, 792, 787, 783, 779, 776, 772, 768, 763, 756, 749, 743, 739, 738, 740, 744, 749, 756,
    764, 773, 783, 795, 808, 819, 830, 839, 848, 855, 862, 869, 874, 877, 878, 877, 874, 869, 863, 857, 850, 842, 835, 827, 820, 814, 808,
    804, 798, 793, 789, 784, 778, 773, 767, 760, 753, 746, 738, 729, 720, 709, 698, 687, 674, 662, 650, 640, 629, 619, 610, 603, 598, 595,
    591, 589, 590, 592, 595, 599, 604, 610, 615, 620, 626, 633, 641, 649, 657, 665, 673, 679, 684, 688, 690, 691, 692, 694, 694, 694, 694,
    694, 694, 694, 694, 694, 694, 694, 693, 690, 686, 683, 680, 677, 673, 669, 665, 660, 656, 651, 646, 642, 638, 634, 631, 630, 630, 630,
    631, 633, 637, 642, 647, 653, 659, 667, 676, 686, 695, 705, 714, 723, 731, 739, 746, 753, 758, 761, 763, 765, 766, 768, 769, 768, 767,
    766, 765, 762, 759, 757, 756, 755, 753, 752, 751, 751, 750, 750, 750, 752, 755, 761, 767, 773, 778, 783, 788, 792, 797, 800, 804, 808,
    814, 821, 829, 837, 842, 842, 838, 831, 821, 809, 799, 791, 784, 776, 770, 765, 763, 762, 761, 758, 757, 755, 754, 753, 751, 748, 744,
    738, 731, 724, 717, 711, 706, 702, 698, 696, 695, 695, 696, 699, 702, 706, 709, 711, 714, 718, 721, 724, 726, 728, 730, 732, 732, 733,
    733, 733, 733, 732, 730, 729, 728, 726, 723, 720, 716, 712, 708, 704, 699, 693, 687, 681, 674, 667, 660, 654, 647, 640, 634, 630, 627,
    624, 622, 620, 618, 616, 616, 616, 616, 618, 619, 622, 625, 629, 632, 636, 639, 642, 644, 645, 647, 648, 650, 651, 651, 651, 651, 652,
    653, 653, 653, 653, 654, 654, 655, 656, 657, 658, 660, 662, 663, 666, 668, 670, 673, 677, 680, 683, 686, 690, 692, 693, 691, 687, 681,
    676, 670, 665, 659, 654, 647, 634, 615, 603, 616, 651, 684, 703, 715, 725, 730, 735, 741, 747, 750, 753, 755, 758, 760, 762, 765, 768,
    770, 776, 801, 852, 858, 864, 870, 876, 882, 888, 894, 900, 908, 914, 920, 928, 936, 942, 950, 960, 968, 974, 972, 968, 963, 956, 948,
    941, 934, 927, 920, 913, 907, 900, 894, 888, 882, 878, 876, 877, 882, 887, 893, 901, 909, 917, 926, 936, 946, 954, 961, 969, 978, 986,
    994, 1001, 1008, 1014, 1020, 1024, 1027, 1028, 1029, 1030, 1030, 1029, 1026, 1024, 1021, 1018, 1013, 1005, 997, 990, 981, 971, 959, 946,
    932, 918, 902, 885, 868, 851, 834, 818, 802, 787, 773, 763, 756, 751, 749, 748, 747, 747, 747, 748, 748, 746, 744, 744, 744, 744, 744,
    744, 744, 744, 746, 748, 747, 748, 748, 748, 748, 747, 748, 748, 748, 748, 748, 750, 752, 752, 752, 752, 754, 756, 756, 757, 760, 762,
    764, 766, 768, 769, 770, 771, 772, 773, 774, 776, 777, 779, 781, 784, 786, 788, 790, 792, 791, 792, 796, 798, 802, 808, 812, 814, 816,
    820, 824, 828, 832, 834, 836, 840, 844, 848, 852, 856, 861, 866, 870, 874, 879, 884, 891, 898, 906, 914, 923, 933, 945, 957, 971, 985,
    1001, 1018, 1037, 1055, 1074, 1093, 1111, 1127, 1140, 1149, 1154, 1157, 1157, 1156, 1153, 1147, 1140, 1131, 1122, 1112, 1103, 1093,
    1082, 1070, 1057, 1042, 1026, 1010, 992, 974, 956, 939, 922, 905, 888, 873, 860, 850, 841, 833, 827, 822, 817, 812, 804, 798, 792, 786,
    780, 772, 751, 739, 736, 735, 733, 732, 730, 729, 727, 725, 722, 721, 718, 716, 714, 712, 709, 706, 704, 702, 700, 698, 696, 694, 693,
    692, 691, 689, 687, 686, 686, 687, 690, 695, 700, 704, 709, 714, 719, 725, 732, 741, 750, 760, 770, 780, 790, 801, 812, 823, 835, 846,
    857, 868
  ];
const ISLES = [
  [-3500, 350, 460],
  [-2750, 3500, 260],
  [800, 4150, 360]
];
function coastD(x, z) {
  const dx = x - COAST_C[0],
    dz = z - COAST_C[1],
    r = Math.hypot(dx, dz),
    a = ((Math.atan2(dz, dx) + Math.PI) / (2 * Math.PI)) * 720,
    k = Math.floor(a),
    f = a - k,
    n = COAST_R.length;
  let d = (COAST_R[((k % n) + n) % n] * (1 - f) + COAST_R[(k + 1) % n] * f) * 5 - r;
  for (const q of ISLES) {
    const ex = x - q[0],
      ez = z - q[1],
      ri = Math.hypot(ex, ez);
    if (ri < q[2] * 1.6) {
      const t = Math.atan2(ez, ex);
      d = Math.max(d, q[2] * (1 + 0.25 * Math.sin(3 * t + q[0]) + 0.12 * Math.sin(5 * t + q[1])) - ri);
    }
  }
  return d + (fbm(x * 0.0035, z * 0.0035, 29, 3) - 0.5) * 110;
}
function baseH(x, z) {
  let h = 9 + (fbm(x * 0.0011, z * 0.0011, 3, 4) - 0.5) * 15;
  const hm = sstep(-300, 1500, x) * sstep(500, -1000, z) + 0.2 * sstep(-1800, -800, z);
  h += hm * 38 * (0.25 + 0.75 * fbm(x * 0.0012 + 3, z * 0.0012, 5, 4)) * (1.2 * (fbm(x * 0.0021, z * 0.0021, 6, 2) - 0.2));
  for (let i = 0; i < PEAKS.length; i++) {
    const p = PEAKS[i],
      dx = x - p[0],
      dz = z - p[1],
      r2 = (dx * dx + dz * dz) / (p[3] * p[3]);
    if (r2 < 9) h += p[2] * Math.exp(-r2) * (0.72 + 0.42 * ridge(x * 0.0016, z * 0.0016, 9 + i, 3));
  }
  /* the city hills: the street grid is laid over them like San Francisco's */
  for (let i = 0; i < HILLS.length; i++) {
    const q = HILLS[i],
      dx = x - q[0],
      dz = z - q[1],
      r2 = (dx * dx + dz * dz) / (q[3] * q[3]);
    if (r2 < 6) h += q[2] * Math.exp(-r2 * 1.2);
  }
  for (let i = 0; i < RIDGES.length; i++) {
    const q = RIDGES[i],
      ex = q[2] - q[0],
      ez = q[3] - q[1],
      l2 = ex * ex + ez * ez;
    let t = ((x - q[0]) * ex + (z - q[1]) * ez) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - (q[0] + ex * t), z - (q[1] + ez * t)),
      w = d / q[5];
    if (w < 3) h += q[4] * Math.exp(-w * w) * (0.55 + 0.9 * fbm(x * 0.004, z * 0.004, 41, 3)) * sstep(0, 0.4, t) * (1 - sstep(0.6, 1, t));
  }
  /* THE COAST: one natural outline all round instead of the old straight cuts (the land was a square): coastD gives the distance inland from the shore;
     a sandy slope where the shore is gentle, a short steep drop (cliffs) where cliffNoise says so, then the sea bed */
  {
    const dc = coastD(x, z);
    if (dc < 340) {
      const cl = sstep(0.52, 0.66, fbm(x * 0.0016 + 11, z * 0.0016, 23, 3)),
        bw = lerp(170, 55, cl),
        lo = Math.min(h, 1.6);
      if (dc >= 0) h = lerp(lo, h, sstep(0, bw, dc));
      else {
        const t = sstep(-600, 0, dc);
        h = lerp(-40, lo, t * t);
      }
    }
  }
  for (let i = 0; i < TERRACES.length; i++) {
    const q = TERRACES[i],
      d = Math.hypot(x - q[0], z - q[1]);
    if (d < q[2]) h = lerp(h, q[3], 1 - sstep(q[2] * 0.55, q[2], d));
  }
  /* lakes: a bowl dipping below sea level (the water plane then shows) */
  for (let i = 0; i < LAKES.length; i++) {
    const q = LAKES[i],
      d = Math.hypot(x - q[0], z - q[1]);
    if (d < q[2]) h = lerp(h, q[3], 1 - sstep(q[2] * 0.55, q[2], d));
  }
  /* the mesa: a 75 m plateau with the canyon cut through it */
  {
    const m =
      sstep(MESA.x0 - 250, MESA.x0 + 150, x) *
      (1 - sstep(MESA.x1 - 150, MESA.x1 + 250, x)) *
      sstep(MESA.z0 - 250, MESA.z0 + 150, z) *
      (1 - sstep(MESA.z1 - 150, MESA.z1 + 250, z));
    if (m > 0) {
      const d = canyonDist(x, z);
      h += m * MESA.h * (0.85 + 0.3 * fbm(x * 0.003, z * 0.003, 61, 3)) * sstep(38, 98, d);
    }
  }
  /* the land ends in sea: the west coast is above, the south coast here, cliffs on the east coast, a beach to the north */
  return h;
}
