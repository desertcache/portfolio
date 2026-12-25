/* Paintings: the painted scenes inside the particle engine (package P2).
   build.py replaces the token below with scenes.json (a page opened from disk cannot fetch JSON).

   Each painting draws itself in by its time map, stroke by stroke in the order it was painted, and lifts off
   in the same order. The time map is lossless: R = last touch, G = first touch (0 = bare paper, there from the
   start), B = stage, with a calibration ramp in row 0. Everything is a function of the story position p, so the
   scroll, the film, the trigger points and pace.py see the same picture. The weather is the light's (motifs.js):
   a dust of the painting's own pixels was built and cut (research/build/paintings.dust.js), it read as speckle.

   A scene is decoded off the main thread in four strips and uploaded one strip a frame, a chapter before it is
   needed, and freed once it is well behind. Without the engine (no WebGL2, reduced motion, a lost context, a page
   opened from disk), the same paintings stand behind the light as ordinary images.

   The contract:
     Paintings.live                      true while the engine can draw paintings
     Paintings.scenes                    the scenes from scenes.json
     Paintings.frame(p,W,H,small)        called by the thread on every painted frame, before the light
     Paintings.warm()                    a warm-up act: false until the engine is up
     Paintings.has(id)                   true when that painting is part of this build
     Paintings.covers(id)                true when that painting is ready to be drawn
     Paintings.waiting()                 true while a painting that belongs on screen now is still on its way
     Paintings.planet(W,H,small)         where the night painting leaves its dark pool, in CSS pixels, or null
     Paintings.reach(n)                  how far right chapter n's words run, in CSS pixels
     Paintings.fit(id,W,H,tall)          {u0,v0,vw,vh}: which part of the crop the screen shows
     Paintings.upright(id)               true when an upright tablet shows that scene's phone sheet, larger
     Paintings.toScreen(id,x,y,W,H,tall) a point on the painting's sheet to CSS pixels from the top left
     Paintings.peek()                    {live,resident,fading,bytes,held,pending,calibrated,standin} for the checks */
window.Paintings=(()=>{
  'use strict';
  const SCENES={"version":1,"scenes":[{"id":"storm","chapter":5,"title":"A winter storm in sunlight, and a rainbow","sheet":[2560,1600],"focus":[0.6613,0.5831],"enter":[4.62,4.95],"leave":[5.2,5.52],"flight":{"enter":"rain","leave":"snow"},"wide":{"crop":[0,107,2560,1440],"image":{"2048":"assets/journey/day/storm-wide-2048.webp","1024":"assets/journey/day/storm-wide-1024.webp"},"time":{"1024":"assets/journey/day/storm-wide-time-1024.webp","512":"assets/journey/day/storm-wide-time-512.webp"},"calm":[0,0,0.42,1]},"tall":{"crop":[865.3333333333334,260,1695,3013.3333333333335],"image":{"720":"assets/journey/day/storm-tall-720.webp","540":"assets/journey/day/storm-tall-540.webp"},"time":{"360":"assets/journey/day/storm-tall-time-360.webp","270":"assets/journey/day/storm-tall-time-270.webp"},"calm":[0,0.45,1,0.55]},"stages":[{"name":"sky","weight":0.5},{"name":"far land"},{"name":"rain","weight":1.6},{"name":"storm","weight":0.8},{"name":"ground"},{"name":"washes"},{"name":"pools"},{"name":"rainbow","weight":1.5},{"name":"plants"},{"name":"light"},{"name":"footing"}],"palette":["#4f6c75","#85614d","#607d83","#ac997f","#b6bdad","#cfd8c6"],"features":{"washes":{"sheet":[[[1206.7,1101.3],[1258.4,1116.1],[1307.8,1131.7],[1351.2,1146.9],[1393.9,1162.1],[1447.6,1177.3],[1504,1193.8],[1533.3,1202.7]],[[1413.3,1109.3],[1427.5,1122.9],[1460.5,1137.3],[1478.8,1151.3],[1463.4,1165.3],[1526.5,1179.3],[1542.7,1194.5],[1533.3,1202.7]],[[1653.3,1104],[1670.4,1115.2],[1687,1127.2],[1701.1,1138.8],[1714,1150.4],[1730.8,1162],[1757,1174.6],[1773.3,1181.3]],[[1906.7,1112],[1888.6,1122.1],[1865.6,1132.8],[1846.5,1143.2],[1836.9,1153.6],[1827.4,1164],[1796.3,1175.3],[1773.3,1181.3]],[[2146.7,1109.3],[2143.2,1125.4],[2139.4,1142.5],[2139.2,1159.1],[2146.1,1175.7],[2167.1,1192.3],[2159.9,1210.3],[2146.7,1220]],[[2413.3,1120],[2374.7,1134.5],[2327.1,1150],[2288.6,1165],[2267.1,1180],[2221.1,1195],[2172,1211.3],[2146.7,1220]]],"wide":[[[0.4714,0.6905],[0.4916,0.7008],[0.5109,0.7116],[0.5278,0.7222],[0.5445,0.7327],[0.5655,0.7433],[0.5875,0.7547],[0.5989,0.7609]],[[0.5521,0.696],[0.5576,0.7055],[0.5705,0.7155],[0.5777,0.7252],[0.5716,0.7349],[0.5963,0.7447],[0.6026,0.7552],[0.5989,0.7609]],[[0.6458,0.6924],[0.6525,0.7001],[0.659,0.7085],[0.6645,0.7165],[0.6695,0.7246],[0.6761,0.7326],[0.6863,0.7414],[0.6927,0.746]],[[0.7448,0.6979],[0.7377,0.7049],[0.7288,0.7124],[0.7213,0.7196],[0.7175,0.7268],[0.7138,0.734],[0.7017,0.7419],[0.6927,0.746]],[[0.8386,0.696],[0.8372,0.7072],[0.8357,0.7191],[0.8356,0.7306],[0.8383,0.7422],[0.8465,0.7537],[0.8437,0.7662],[0.8386,0.7729]],[[0.9427,0.7035],[0.9276,0.7135],[0.909,0.7243],[0.894,0.7347],[0.8856,0.7451],[0.8676,0.7556],[0.8484,0.7669],[0.8386,0.7729]]],"tall":[[[0.2014,0.2792],[0.2319,0.2841],[0.261,0.2893],[0.2866,0.2943],[0.3118,0.2994],[0.3435,0.3044],[0.3768,0.3099],[0.3941,0.3128]],[[0.3233,0.2818],[0.3317,0.2864],[0.3511,0.2911],[0.3619,0.2958],[0.3528,0.3004],[0.3901,0.3051],[0.3996,0.3101],[0.3941,0.3128]],[[0.4649,0.2801],[0.475,0.2838],[0.4848,0.2878],[0.4931,0.2916],[0.5007,0.2955],[0.5106,0.2993],[0.5261,0.3035],[0.5357,0.3057]],[[0.6144,0.2827],[0.6037,0.2861],[0.5901,0.2896],[0.5789,0.2931],[0.5732,0.2965],[0.5676,0.3],[0.5492,0.3037],[0.5357,0.3057]],[[0.756,0.2818],[0.7539,0.2872],[0.7517,0.2929],[0.7515,0.2984],[0.7556,0.3039],[0.768,0.3094],[0.7638,0.3154],[0.756,0.3186]],[[0.9133,0.2854],[0.8905,0.2902],[0.8624,0.2954],[0.8397,0.3003],[0.827,0.3053],[0.7999,0.3103],[0.7709,0.3157],[0.756,0.3186]]],"note":"the six washes, far to near; they join into three (merges) and then one (main) before the pools","merges":{"sheet":[[[1533.3,1202.7],[1578.4,1214.9],[1645.8,1227.9],[1711.9,1240.5],[1760.7,1253.1],[1829.6,1265.7],[1858.6,1279.3],[1860,1286.7]],[[1773.3,1181.3],[1795.1,1196.6],[1793.8,1212.9],[1797.4,1228.7],[1833.1,1244.5],[1853.3,1260.3],[1860.2,1277.5],[1860,1286.7]],[[2146.7,1220],[2120.1,1229.7],[2088.5,1240],[2044.3,1250],[1980.5,1260],[1915.5,1270],[1873.8,1280.8],[1860,1286.7]]],"wide":[[[0.5989,0.7609],[0.6166,0.7694],[0.6429,0.7784],[0.6687,0.7872],[0.6878,0.7959],[0.7147,0.8047],[0.726,0.8141],[0.7266,0.8192]],[[0.6927,0.746],[0.7012,0.7567],[0.7007,0.768],[0.7021,0.779],[0.7161,0.7899],[0.7239,0.8009],[0.7266,0.8128],[0.7266,0.8192]],[[0.8386,0.7729],[0.8282,0.7797],[0.8158,0.7868],[0.7986,0.7937],[0.7736,0.8007],[0.7482,0.8076],[0.732,0.8151],[0.7266,0.8192]]],"tall":[[[0.3941,0.3128],[0.4207,0.3169],[0.4605,0.3212],[0.4994,0.3254],[0.5282,0.3296],[0.5689,0.3337],[0.586,0.3383],[0.5868,0.3407]],[[0.5357,0.3057],[0.5485,0.3108],[0.5478,0.3162],[0.5499,0.3215],[0.571,0.3267],[0.5829,0.332],[0.5869,0.3377],[0.5868,0.3407]],[[0.756,0.3186],[0.7403,0.3218],[0.7216,0.3252],[0.6956,0.3285],[0.6579,0.3319],[0.6196,0.3352],[0.595,0.3388],[0.5868,0.3407]]]},"main":{"sheet":[[1860,1286.7],[1862.3,1299.3],[1900.9,1312.7],[1944.2,1325.7],[1956.5,1338.7],[1936.9,1351.7],[1961.2,1364.4],[1972.2,1378.4],[1924.8,1394.7],[1989.4,1410.7],[2002.5,1426.7],[1978.3,1442.7],[1961.3,1458.7],[2006.6,1474.1],[2028,1494.2],[2022.2,1516.7],[1998.2,1538.7],[1944.8,1560.7],[1912.8,1582.7],[1946,1605.4],[2053.3,1626.7]],"wide":[[0.7266,0.8192],[0.7275,0.828],[0.7425,0.8373],[0.7595,0.8463],[0.7643,0.8553],[0.7566,0.8644],[0.7661,0.8732],[0.7704,0.8829],[0.7519,0.8942],[0.7771,0.9053],[0.7822,0.9165],[0.7728,0.9276],[0.7661,0.9387],[0.7838,0.9494],[0.7922,0.9633],[0.7899,0.979],[0.7805,0.9942],[0.7597,1.0095],[0.7472,1.0248],[0.7602,1.0406],[0.8021,1.0553]],"tall":[[0.5868,0.3407],[0.5882,0.3449],[0.611,0.3493],[0.6365,0.3537],[0.6438,0.358],[0.6322,0.3623],[0.6465,0.3665],[0.653,0.3712],[0.6251,0.3766],[0.6632,0.3819],[0.6709,0.3872],[0.6566,0.3925],[0.6466,0.3978],[0.6733,0.4029],[0.6859,0.4096],[0.6825,0.417],[0.6684,0.4243],[0.6369,0.4316],[0.618,0.4389],[0.6376,0.4465],[0.7009,0.4536]]}},"pools":{"sheet":[{"x":1936,"y":1381.3,"r":107,"ry":20,"hero":false},{"x":2033.3,"y":1544,"r":227,"ry":66.6,"hero":false},{"x":1682.7,"y":1418.7,"r":167,"ry":35.4,"hero":true}],"wide":[{"hero":false,"x":0.7562,"y":0.8849,"r":0.0418,"ry":0.0139},{"hero":false,"x":0.7943,"y":0.9979,"r":0.0887,"ry":0.0462},{"hero":true,"x":0.6573,"y":0.9109,"r":0.0652,"ry":0.0246}],"tall":[{"hero":false,"x":0.6317,"y":0.3721,"r":0.0631,"ry":0.0066},{"hero":false,"x":0.6891,"y":0.4261,"r":0.1339,"ry":0.0221},{"hero":true,"x":0.4822,"y":0.3845,"r":0.0985,"ry":0.0117}],"note":"standing water; r is the half width, ry the half height; hero holds the saguaro's reflection"},"occluders":{"sheet":[[[2424.5,1128.1],[2426.6,1045.4],[2425.2,1041.9],[2421.8,1040.4],[2418.3,1041.9],[2416.9,1045.3],[2414.7,1127.9]],[[1445.7,1120],[1434.6,1116.9],[1431.5,1113.2],[1430.8,1085.5],[1428.8,1083.3],[1425.9,1083.2],[1423.8,1085.2],[1422.8,1115.1],[1424.8,1119.5],[1430.2,1124.3],[1440.1,1127.4],[1445.4,1127.6]],[[1450.6,1165.4],[1450.4,1083.6],[1450.1,1071],[1447.4,1068.2],[1443.5,1068.1],[1440.7,1070.9],[1439.7,1151.4],[1440.4,1165.6]],[[1370.4,1163.2],[1369.6,1167.6],[1366.6,1170.9],[1362.2,1172.1],[1358.1,1171.6],[1353.2,1172.9],[1348.3,1171.6],[1344.5,1171.9],[1340.4,1170.5],[1337.8,1167.3],[1337.2,1163.1],[1338.9,1159.3],[1342.4,1156.9],[1345.7,1155.6],[1350.5,1152.7],[1356.1,1152.7],[1360.8,1155.6],[1365.3,1156.3],[1368.9,1159.1]],[[1440.4,1174.3],[1439.6,1178.5],[1436.8,1181.7],[1432.5,1182.9],[1428.6,1182.4],[1424,1183.6],[1419.3,1182.4],[1415.5,1182.7],[1411.7,1181.4],[1409.1,1178.2],[1408.6,1174.3],[1410.2,1170.6],[1421.3,1164.2],[1426.7,1164.2],[1431.3,1167.1],[1435.6,1167.7],[1439,1170.4]],[[1412.2,1126.1],[1422.8,1125.3],[1432.5,1121.7],[1437.9,1117.7],[1441.7,1112.2],[1443,1106.1],[1441.7,1060],[1441.2,1057.7],[1439.8,1055.8],[1437.7,1054.5],[1435.4,1054.2],[1433.1,1054.7],[1431.1,1056.1],[1429.9,1058.1],[1428.3,1107.1],[1421.8,1111.7],[1411.8,1113.9]],[[1421.5,1199.8],[1422.3,1113.9],[1420.7,1039.9],[1420,1036.4],[1418,1033.5],[1415,1031.5],[1411.5,1030.8],[1408,1031.6],[1405.1,1033.6],[1403.1,1036.6],[1402.4,1040.1],[1401,1126.2],[1403.2,1200.2]],[[2116.1,1243.3],[2114.9,1249.6],[2110.6,1254.5],[2104.2,1256.3],[2098.3,1255.6],[2094.9,1256.9],[2091.2,1257.3],[2087.6,1256.9],[2084.1,1255.5],[2078.5,1256],[2072.6,1254],[2068.8,1249.2],[2068,1243.2],[2070.4,1237.7],[2075.5,1234.2],[2080.3,1232.3],[2083.4,1229.7],[2087.2,1228],[2091.3,1227.5],[2095.4,1228.1],[2099.1,1229.7],[2102.3,1232.3],[2108.8,1233.3],[2113.9,1237.3]],[[1726.2,1333.4],[1728.8,1236.8],[1729.9,1140.1],[1729.2,1043.5],[1726.5,946.9],[1722.3,850.5],[1717.7,754.2],[1716.6,706],[1714,694.4],[1707.2,684.6],[1697.2,678.2],[1685.4,676.1],[1673.8,678.7],[1664,685.5],[1657.6,695.6],[1655.6,707.3],[1656.7,803.8],[1656.7,900.3],[1657.5,996.6],[1659.1,1092.8],[1661.4,1189],[1664,1285.1],[1665.2,1333.3]]],"wide":[[[0.9471,0.7091],[0.9479,0.6517],[0.9473,0.6492],[0.946,0.6482],[0.9446,0.6492],[0.9441,0.6516],[0.9432,0.709]],[[0.5647,0.7035],[0.5604,0.7013],[0.5592,0.6987],[0.5589,0.6795],[0.5581,0.678],[0.557,0.6779],[0.5562,0.6793],[0.5558,0.7001],[0.5566,0.7031],[0.5587,0.7065],[0.5625,0.7086],[0.5646,0.7087]],[[0.5666,0.735],[0.5666,0.6782],[0.5664,0.6694],[0.5654,0.6675],[0.5639,0.6674],[0.5628,0.6694],[0.5624,0.7253],[0.5627,0.7351]],[[0.5353,0.7335],[0.535,0.7365],[0.5338,0.7388],[0.5321,0.7397],[0.5305,0.7393],[0.5286,0.7402],[0.5267,0.7393],[0.5252,0.7395],[0.5236,0.7385],[0.5226,0.7363],[0.5223,0.7334],[0.523,0.7308],[0.5244,0.7291],[0.5257,0.7282],[0.5275,0.7262],[0.5297,0.7262],[0.5316,0.7282],[0.5333,0.7287],[0.5347,0.7306]],[[0.5627,0.7412],[0.5623,0.7441],[0.5613,0.7463],[0.5596,0.7472],[0.558,0.7468],[0.5563,0.7476],[0.5544,0.7468],[0.5529,0.747],[0.5514,0.7461],[0.5504,0.7439],[0.5502,0.7412],[0.5509,0.7386],[0.5552,0.7342],[0.5573,0.7342],[0.5591,0.7362],[0.5608,0.7366],[0.5621,0.7385]],[[0.5516,0.7077],[0.5558,0.7072],[0.5596,0.7047],[0.5617,0.7019],[0.5632,0.6981],[0.5637,0.6938],[0.5632,0.6618],[0.563,0.6602],[0.5624,0.6589],[0.5616,0.658],[0.5607,0.6578],[0.5598,0.6581],[0.559,0.6591],[0.5586,0.6605],[0.5579,0.6945],[0.5554,0.6977],[0.5515,0.6992]],[[0.5553,0.7589],[0.5556,0.6992],[0.555,0.6478],[0.5547,0.6454],[0.5539,0.6434],[0.5527,0.642],[0.5514,0.6415],[0.55,0.6421],[0.5489,0.6435],[0.5481,0.6456],[0.5478,0.648],[0.5473,0.7078],[0.5481,0.7592]],[[0.8266,0.7891],[0.8261,0.7935],[0.8245,0.7969],[0.822,0.7981],[0.8196,0.7976],[0.8183,0.7985],[0.8169,0.7988],[0.8155,0.7985],[0.8141,0.7976],[0.8119,0.7979],[0.8096,0.7965],[0.8081,0.7932],[0.8078,0.789],[0.8088,0.7852],[0.8107,0.7828],[0.8126,0.7815],[0.8138,0.7797],[0.8153,0.7785],[0.8169,0.7781],[0.8185,0.7785],[0.82,0.7797],[0.8212,0.7815],[0.8238,0.7822],[0.8257,0.7849]],[[0.6743,0.8517],[0.6753,0.7846],[0.6757,0.7174],[0.6755,0.6503],[0.6744,0.5833],[0.6728,0.5163],[0.671,0.4494],[0.6705,0.416],[0.6695,0.4079],[0.6669,0.4011],[0.663,0.3967],[0.6584,0.3952],[0.6538,0.397],[0.65,0.4017],[0.6475,0.4088],[0.6467,0.4169],[0.6471,0.4839],[0.6471,0.5509],[0.6475,0.6178],[0.6481,0.6846],[0.649,0.7514],[0.65,0.8181],[0.6505,0.8516]]],"tall":[[[0.9199,0.2881],[0.9211,0.2606],[0.9203,0.2595],[0.9183,0.259],[0.9162,0.2595],[0.9154,0.2606],[0.9141,0.288]],[[0.4825,0.2867],[0.4821,0.2878],[0.4807,0.2886],[0.4788,0.2889],[0.477,0.2888],[0.4747,0.2891],[0.4725,0.2888],[0.4708,0.2889],[0.469,0.2885],[0.4678,0.2877],[0.4675,0.2867],[0.4683,0.2857],[0.4735,0.284],[0.476,0.284],[0.4782,0.2847],[0.4802,0.2849],[0.4818,0.2856]],[[0.245,0.2891],[0.2446,0.2903],[0.243,0.2913],[0.2408,0.2917],[0.2387,0.2915],[0.2363,0.2919],[0.2338,0.2915],[0.2318,0.2916],[0.2298,0.2912],[0.2285,0.2903],[0.2282,0.2891],[0.229,0.288],[0.2349,0.2861],[0.2377,0.2861],[0.2402,0.287],[0.2424,0.2871],[0.2442,0.2879]],[[0.8952,0.292],[0.8948,0.2933],[0.8933,0.2942],[0.8911,0.2946],[0.889,0.2944],[0.8866,0.2948],[0.8841,0.2944],[0.8822,0.2945],[0.8801,0.2941],[0.8788,0.2932],[0.8785,0.292],[0.8793,0.2909],[0.8852,0.289],[0.888,0.289],[0.8904,0.2899],[0.8927,0.29],[0.8944,0.2908]],[[0.35,0.2946],[0.3495,0.2958],[0.348,0.2967],[0.3458,0.2971],[0.3438,0.297],[0.3413,0.2973],[0.3388,0.2969],[0.3369,0.297],[0.3348,0.2966],[0.3335,0.2957],[0.3332,0.2946],[0.334,0.2935],[0.3399,0.2916],[0.3428,0.2916],[0.3451,0.2924],[0.3474,0.2926],[0.3492,0.2934]],[[0.338,0.3082],[0.3374,0.3098],[0.3355,0.311],[0.3325,0.3115],[0.3299,0.3113],[0.3266,0.3118],[0.3234,0.3113],[0.3208,0.3114],[0.3182,0.3109],[0.3164,0.3097],[0.316,0.3081],[0.3171,0.3067],[0.3195,0.3058],[0.3216,0.3053],[0.3231,0.3047],[0.3248,0.3042],[0.3266,0.3041],[0.3285,0.3042],[0.3302,0.3047],[0.3317,0.3053],[0.3347,0.3056],[0.337,0.3066]],[[0.3226,0.2874],[0.3289,0.2872],[0.3346,0.286],[0.3378,0.2846],[0.34,0.2828],[0.3408,0.2808],[0.34,0.2655],[0.3397,0.2647],[0.3389,0.2641],[0.3377,0.2637],[0.3363,0.2636],[0.335,0.2637],[0.3338,0.2642],[0.3331,0.2649],[0.3321,0.2811],[0.3283,0.2826],[0.3224,0.2834]],[[0.3281,0.3119],[0.3286,0.2834],[0.3276,0.2588],[0.3272,0.2577],[0.3261,0.2567],[0.3243,0.256],[0.3222,0.2558],[0.3202,0.2561],[0.3184,0.2567],[0.3173,0.2577],[0.3169,0.2589],[0.316,0.2875],[0.3173,0.312]],[[0.3573,0.31],[0.3567,0.3114],[0.3549,0.3126],[0.3523,0.313],[0.3497,0.3129],[0.3468,0.3133],[0.3438,0.3129],[0.3413,0.313],[0.3389,0.3125],[0.3373,0.3114],[0.3369,0.3099],[0.338,0.3086],[0.3401,0.3078],[0.3421,0.3073],[0.3435,0.3067],[0.3451,0.3063],[0.3468,0.3062],[0.3485,0.3063],[0.3501,0.3067],[0.3514,0.3074],[0.3541,0.3076],[0.3563,0.3085]],[[0.6871,0.3344],[0.6863,0.337],[0.683,0.339],[0.6784,0.3397],[0.6741,0.3395],[0.6716,0.34],[0.6689,0.3402],[0.6663,0.34],[0.6638,0.3394],[0.6597,0.3396],[0.6554,0.3388],[0.6526,0.3368],[0.652,0.3344],[0.6538,0.3321],[0.6575,0.3307],[0.661,0.3299],[0.6633,0.3288],[0.666,0.3281],[0.669,0.3279],[0.672,0.3282],[0.6747,0.3288],[0.677,0.3299],[0.6818,0.3303],[0.6855,0.332]],[[0.5079,0.3562],[0.5094,0.3242],[0.5101,0.2921],[0.5097,0.26],[0.5081,0.228],[0.5056,0.196],[0.5029,0.164],[0.5022,0.148],[0.5007,0.1442],[0.4967,0.1409],[0.4908,0.1388],[0.4838,0.1381],[0.477,0.1389],[0.4712,0.1412],[0.4674,0.1446],[0.4662,0.1484],[0.4669,0.1805],[0.4669,0.2125],[0.4674,0.2444],[0.4683,0.2764],[0.4697,0.3083],[0.4712,0.3402],[0.4719,0.3562]]],"kinds":["saguaro","saguaro","saguaro","bush","bush","saguaro","saguaro","bush","saguaro"],"kindsTall":["saguaro","bush","bush","bush","bush","bush","saguaro","saguaro","bush","bush","saguaro"],"note":"closed outlines of what stands nearer to us than a wash it crosses. On phones use tall: the small plants stand elsewhere there, so its list is its own, not sheet's"},"rainbow":{"sheet":{"cx":3336,"cy":1346.7,"r0":1330.7,"r1":1469.3,"foot":[1936,1381.3]},"wide":{"cx":1.3031,"cy":0.8609,"r0":0.5198,"r1":0.574,"foot":[0.7562,0.8849]},"tall":{"cx":1.4576,"cy":0.3606,"r0":0.7851,"r1":0.8669,"foot":[0.6317,0.3721]},"note":"one circle: center, inner and outer radius. Red is outside (r1), blue inside (r0). Seen from foot, in the middle pool, up and over to the right edge. sheet is in sheet pixels; in wide and tall, cx and both radii are fractions of the crop's width, cy of its height"}},"notes":"words: wide: the left 42% (the storm bank and its shadow on the ground); tall: the lower 55% (the red floor in the cloud's shadow), on the tall sheet painted for phones"},{"id":"rim","chapter":6,"title":"Golden hour in the ponderosas, first snow, and a halo","sheet":[2560,1600],"focus":[0.6958,0.5625],"enter":[5.5,5.93],"leave":[6.17,6.48],"flight":{"enter":"snow","leave":"rise"},"wide":{"crop":[0,80,2560,1440],"image":{"2048":"assets/journey/day/rim-wide-2048.webp","1024":"assets/journey/day/rim-wide-1024.webp"},"time":{"1024":"assets/journey/day/rim-wide-time-1024.webp","512":"assets/journey/day/rim-wide-time-512.webp"},"calm":[0,0,0.42,1]},"tall":{"crop":[1346.6666666666667,253.33333333333334,1080,1920],"image":{"720":"assets/journey/day/rim-tall-720.webp","540":"assets/journey/day/rim-tall-540.webp"},"time":{"360":"assets/journey/day/rim-tall-time-360.webp","270":"assets/journey/day/rim-tall-time-270.webp"},"calm":[0,0.45,1,0.55]},"stages":[{"name":"sky","weight":0.6},{"name":"halo","weight":1.4},{"name":"far ranges"},{"name":"valley"},{"name":"forest edge"},{"name":"clearing"},{"name":"long shadows"},{"name":"tracks"},{"name":"mid pines"},{"name":"near pines"},{"name":"sunlight"},{"name":"glints"}],"palette":["#9cbcb0","#c8e2d3","#caebe3","#e1efe4","#f2eed9","#f4f6ec"],"features":{"sunset":{"sheet":[2106.7,799.9],"wide":[0.8229,0.4999],"tall":[0.7037,0.2847],"note":"where the sun will go down at 5:17 PM, on the skyline behind the Black Hills left of Mingus Mountain"},"sun":{"sheet":{"x":2458.7,"y":664,"r":38.7},"wide":{"x":0.9604,"y":0.4056,"r":0.0151},"tall":{"x":0.763,"y":0.2666,"r":0.0234},"note":"the sun's center and size. The phone's sheet has its own, so use tall there, not sheet"},"halo":{"sheet":{"x":2458.7,"y":664,"r":1130.7},"wide":{"x":0.9604,"y":0.4056,"r":0.4417},"tall":{"x":0.763,"y":0.2666,"r":0.7123},"note":"the painted ring: its center is the sun, r its radius at the white of the band (rose and gold inside it, mint and turquoise outside). The phone's sheet has its own, so use tall there, not sheet; r is a fraction of the crop's width"},"sundog":{"sheet":{"x":1328,"y":664,"r":50.7},"wide":{"x":0.5188,"y":0.4056,"r":0.0198},"tall":{"x":0.0506,"y":0.2666,"r":0.037},"note":"the mock sun on the ring, at the sun's height; r is about the size of its white heart. The phone's sheet has its own"},"road":{"sheet":[1781.3,899.3],"wide":[0.6958,0.569],"tall":[0.4024,0.3364],"note":"the third leg of the road up the Black Hills, where the dusk version had a car's headlights. By day nothing is painted there"}},"notes":"words: wide: the left 42% (pale sky, pale slopes, sunlit snow; dark ink); tall: the lower 55% (the quiet clearing), on the tall sheet painted for phones"},{"id":"night","chapter":7,"title":"Flagstaff under the Milky Way","sheet":[2560,1600],"focus":[0.8386,0.7333],"enter":[6.46,6.92],"leave":[7.19,7.42],"flight":{"enter":"rise","leave":"warp"},"wide":{"crop":[0,160,2560,1440],"image":{"2048":"assets/journey/night-wide-2048.webp","1024":"assets/journey/night-wide-1024.webp"},"time":{"1024":"assets/journey/night-wide-time-1024.webp","512":"assets/journey/night-wide-time-512.webp"},"calm":[0,0,0.42,1]},"tall":{"crop":[1200,384,1275,2266.6666666666665],"image":{"720":"assets/journey/night-tall-720.webp","540":"assets/journey/night-tall-540.webp"},"time":{"360":"assets/journey/night-tall-time-360.webp","270":"assets/journey/night-tall-time-270.webp"},"calm":[0,0.45,1,0.55]},"stages":[{"name":"sky","weight":0.6},{"name":"milky way"},{"name":"stars"},{"name":"peaks"},{"name":"far forest"},{"name":"mars hill"},{"name":"town"},{"name":"foreground"},{"name":"cabin"},{"name":"pines","weight":0.4},{"name":"lights"},{"name":"bright stars"}],"palette":["#050817","#080a1e","#0a102a","#0d122e","#111735","#1a2342"],"features":{"pool":{"sheet":{"x":1866.7,"y":864,"r":344},"wide":{"x":0.7292,"y":0.4889,"r":0.1344},"tall":{"x":0.5595,"y":0.23,"r":0.251},"note":"the dark pool left in the sky for the particle planet; on a phone it hangs elsewhere, so use tall there, not sheet"},"stars":{"sheet":[[1312,540],[1164,457.3],[1278.7,345.3],[1224,240],[1336,116],[2357.3,184],[1949.3,345.3],[1977.3,701.3],[1869.3,937.3],[1614.7,936],[1560,880],[494.7,212],[424,605.3],[469.3,1066.7]],"wide":[[0.5125,0.2639],[0.4547,0.2065],[0.4995,0.1287],[0.4781,0.0556],[0.5219,-0.0306],[0.9208,0.0167],[0.7614,0.1287],[0.7724,0.3759],[0.7302,0.5398],[0.6307,0.5389],[0.6094,0.5],[0.1932,0.0361],[0.1656,0.3092],[0.1833,0.6297]],"tall":[[0.0878,0.0688],[-0.0282,0.0323],[0.0617,-0.0171],[0.0188,-0.0635],[0.1067,-0.1182],[0.9077,-0.0882],[0.5877,-0.0171],[0.6096,0.14],[0.5249,0.2441],[0.3253,0.2435],[0.2824,0.2188],[-0.5532,-0.0759],[-0.6086,0.0976],[-0.5731,0.3012]],"note":"1:45 AM looking north from Flagstaff: Cassiopeia, Polaris over the mountain, Andromeda; the faint winter band rising left of the planet","names":["Caph","Schedar","Gamma Cas","Ruchbah","Segin","Polaris","Errai","Alfirk","Alderamin","Zeta Cep","Delta Cep","Almach","Mirach","Alpheratz"],"dim":[true,true,false,false,false,false,false,false,false,false,false,false,true,true],"mag":[2.3,2.2,2.2,2.7,3.4,2,3.2,3.2,2.5,3.4,4,2.1,2.1,2.1],"color":["#fff4e0","#ffe2c0","#e8eeff","#f0f2ff","#e4ecff","#fff6e6","#ffe8cc","#e4ecff","#f4f6ff","#ffd8b0","#fff0d8","#ffe0b8","#ffd0a8","#eef2ff"]}},"notes":"words: wide: the left 42% (sky and land); tall: the lower 55% (starlit snow), on the tall sheet painted for phones"},{"id":"landing","chapter":8,"title":"Another desert: the ship from Starship Explorer, landed","sheet":[2560,1600],"focus":[0.6,0.3875],"enter":[7.6,7.62],"door":[7.8,7.985],"leave":[8.3,8.66],"flight":{"enter":"settle","leave":"snow"},"wide":{"crop":[0.0,0.0,2560.0,1440.0],"image":{"2048":"assets/journey/day/landing-r6-wide-2048.webp","1024":"assets/journey/day/landing-r6-wide-1024.webp"},"time":{"1024":"assets/journey/day/landing-r6-wide-time-1024.webp","512":"assets/journey/day/landing-r6-wide-time-512.webp"},"calm":[0,0,0.42,1]},"tall":{"crop":[638.0,21.0,1604.0,2852.0],"image":{"720":"assets/journey/day/landing-r6-tall-720.webp","540":"assets/journey/day/landing-r6-tall-540.webp"},"time":{"360":"assets/journey/day/landing-r6-tall-time-360.webp","270":"assets/journey/day/landing-r6-tall-time-270.webp"},"calm":[0,0.45,1,0.55],"tablet":{"1440":"assets/journey/day/landing-r6-tablet-1440.webp"}},"stages":[{"name":"sky"},{"name":"rings"},{"name":"ranges"},{"name":"sand"},{"name":"ship"},{"name":"light"}],"palette":["#f3cba0","#a0d4d3","#bf9474","#d3e5d7","#f8e0bf","#c3bfa7"],"notes":"painted from Sam's own game, plate for plate, with two front legs added (paint/ship6/landing.js). words: wide, the left 42%; tall, the lower 54%"},{"id":"peaks","chapter":9,"title":"First tracks: Snowbowl, above Flagstaff, on a clear morning","sheet":[2560,1600],"focus":[0.6641,0.2875],"enter":[8.4,8.74],"flight":{"enter":"settle"},"wide":{"crop":[0,40,2560,1440],"image":{"2048":"assets/journey/day/peaks-wide-2048.webp","1024":"assets/journey/day/peaks-wide-1024.webp"},"time":{"1024":"assets/journey/day/peaks-wide-time-1024.webp","512":"assets/journey/day/peaks-wide-time-512.webp"},"calm":[0,0,0.42,1]},"tall":{"crop":[1185,325,1012.5,1800],"image":{"720":"assets/journey/day/peaks-tall-720.webp","540":"assets/journey/day/peaks-tall-540.webp"},"time":{"360":"assets/journey/day/peaks-tall-time-360.webp","270":"assets/journey/day/peaks-tall-time-270.webp"},"calm":[0,0.55,1,0.45]},"stages":[{"name":"sky","weight":0.5},{"name":"halo","weight":1.4},{"name":"peaks"},{"name":"wind"},{"name":"flank forest"},{"name":"lift"},{"name":"fog"},{"name":"near forest"},{"name":"slope"},{"name":"shadows"},{"name":"sparkle"},{"name":"pines"},{"name":"carve","weight":6.0}],"carve":[[1842,793.2],[1838.2,796.1],[1833.6,800],[1827.9,804.7],[1820.6,809.8],[1811.4,815],[1800,820],[1785.3,824.7],[1767.5,829.4],[1747.8,834.2],[1727.4,839.1],[1707.7,844.4],[1690,850],[1673,856.1],[1655.5,862.6],[1638.6,869.4],[1623.6,876.3],[1611.7,883.2],[1604,890],[1600.4,896.7],[1600,903.6],[1602.6,910.4],[1608.2,917.1],[1616.7,923.7],[1628,930],[1643.9,936],[1664.8,941.8],[1688.6,947.4],[1713.2,952.9],[1736.4,958.4],[1756,964],[1773.2,969.6],[1790,975.2],[1805.4,980.8],[1818.4,986.4],[1828.3,992.1],[1834,998],[1835.1,1004.2],[1832.2,1010.6],[1826.1,1017.1],[1817.6,1023.6],[1807.3,1030],[1796,1036],[1782.8,1041.7],[1766.9,1047.3],[1749.3,1052.6],[1730.9,1057.9],[1712.8,1063],[1696,1068],[1680.1,1072.9],[1664.4,1077.6],[1648.9,1082.1],[1633.9,1086.7],[1619.5,1091.3],[1606,1096],[1592.8,1101.2],[1579.8,1107],[1567.4,1112.8],[1556.2,1118.1],[1546.9,1122.7],[1540,1126]],"palette":["#72a6b9","#c3e0e2","#dcedec","#ebf2ed","#f5f5eb","#f9f9f1"],"paper":"#f4faf6","features":{"carve":{"sheet":[[1842,793.2],[1838.2,796.1],[1833.6,800],[1827.9,804.7],[1820.6,809.8],[1811.4,815],[1800,820],[1785.3,824.7],[1767.5,829.4],[1747.8,834.2],[1727.4,839.1],[1707.7,844.4],[1690,850],[1673,856.1],[1655.5,862.6],[1638.6,869.4],[1623.6,876.3],[1611.7,883.2],[1604,890],[1600.4,896.7],[1600,903.6],[1602.6,910.4],[1608.2,917.1],[1616.7,923.7],[1628,930],[1643.9,936],[1664.8,941.8],[1688.6,947.4],[1713.2,952.9],[1736.4,958.4],[1756,964],[1773.2,969.6],[1790,975.2],[1805.4,980.8],[1818.4,986.4],[1828.3,992.1],[1834,998],[1835.1,1004.2],[1832.2,1010.6],[1826.1,1017.1],[1817.6,1023.6],[1807.3,1030],[1796,1036],[1782.8,1041.7],[1766.9,1047.3],[1749.3,1052.6],[1730.9,1057.9],[1712.8,1063],[1696,1068],[1680.1,1072.9],[1664.4,1077.6],[1648.9,1082.1],[1633.9,1086.7],[1619.5,1091.3],[1606,1096],[1592.8,1101.2],[1579.8,1107],[1567.4,1112.8],[1556.2,1118.1],[1546.9,1122.7],[1540,1126]],"wide":[[0.7195,0.5231],[0.718,0.5251],[0.7162,0.5278],[0.714,0.531],[0.7112,0.5346],[0.7076,0.5382],[0.7031,0.5417],[0.6974,0.5449],[0.6904,0.5482],[0.6827,0.5515],[0.6748,0.5549],[0.6671,0.5586],[0.6602,0.5625],[0.6535,0.5667],[0.6467,0.5713],[0.6401,0.576],[0.6342,0.5808],[0.6296,0.5856],[0.6266,0.5903],[0.6252,0.5949],[0.625,0.5997],[0.626,0.6044],[0.6282,0.6091],[0.6315,0.6137],[0.6359,0.6181],[0.6421,0.6222],[0.6503,0.6262],[0.6596,0.6301],[0.6692,0.634],[0.6783,0.6378],[0.6859,0.6417],[0.6927,0.6456],[0.6992,0.6494],[0.7052,0.6533],[0.7103,0.6572],[0.7142,0.6612],[0.7164,0.6653],[0.7168,0.6696],[0.7157,0.674],[0.7133,0.6785],[0.71,0.6831],[0.706,0.6875],[0.7016,0.6917],[0.6964,0.6956],[0.6902,0.6995],[0.6833,0.7032],[0.6761,0.7069],[0.6691,0.7104],[0.6625,0.7139],[0.6563,0.7173],[0.6502,0.7206],[0.6441,0.7237],[0.6382,0.7269],[0.6326,0.7301],[0.6273,0.7333],[0.6222,0.7369],[0.6171,0.741],[0.6123,0.745],[0.6079,0.7487],[0.6043,0.7519],[0.6016,0.7542]],"tall":[[0.6489,0.2601],[0.6451,0.2617],[0.6406,0.2639],[0.635,0.2665],[0.6278,0.2693],[0.6187,0.2722],[0.6074,0.275],[0.5929,0.2776],[0.5753,0.2802],[0.5559,0.2829],[0.5357,0.2856],[0.5162,0.2886],[0.4988,0.2917],[0.482,0.2951],[0.4647,0.2987],[0.448,0.3024],[0.4332,0.3063],[0.4214,0.3101],[0.4138,0.3139],[0.4103,0.3176],[0.4099,0.3214],[0.4124,0.3252],[0.418,0.3289],[0.4264,0.3326],[0.4375,0.3361],[0.4532,0.3394],[0.4739,0.3427],[0.4974,0.3458],[0.5217,0.3488],[0.5446,0.3519],[0.564,0.355],[0.5809,0.3581],[0.5975,0.3612],[0.6127,0.3643],[0.6256,0.3674],[0.6354,0.3706],[0.641,0.3739],[0.6421,0.3773],[0.6392,0.3809],[0.6332,0.3845],[0.6248,0.3881],[0.6146,0.3917],[0.6035,0.395],[0.5904,0.3982],[0.5747,0.4013],[0.5573,0.4042],[0.5392,0.4072],[0.5213,0.41],[0.5047,0.4128],[0.489,0.4155],[0.4735,0.4181],[0.4582,0.4206],[0.4434,0.4232],[0.4291,0.4257],[0.4158,0.4283],[0.4028,0.4312],[0.3899,0.4344],[0.3777,0.4377],[0.3666,0.4406],[0.3574,0.4432],[0.3506,0.445]],"note":"the snowboard line, top to bottom"},"bare":{"sheet":[2560,1600],"wide":{"image":{"2048":"assets/journey/day/peaks-bare-wide-2048.webp","1024":"assets/journey/day/peaks-bare-wide-1024.webp"},"time":{"1024":"assets/journey/day/peaks-bare-wide-time-1024.webp","512":"assets/journey/day/peaks-bare-wide-time-512.webp"}},"tall":{"image":{"720":"assets/journey/day/peaks-bare-tall-720.webp","540":"assets/journey/day/peaks-bare-tall-540.webp"},"time":{"360":"assets/journey/day/peaks-bare-tall-time-360.webp","270":"assets/journey/day/peaks-bare-tall-time-270.webp"}},"note":"files, not a shape: the painting without the carve, same crops and sizes as image and time above"},"carvePatch":{"sheet":[1520.0,760.0,420.0,400.0],"wide":{"crop":[1520.0,760.0,420.0,400.0],"box":[0.59375,0.5,0.164062,0.277778],"image":{"2048":"assets/journey/day/peaks-carve-wide-2048.webp","1024":"assets/journey/day/peaks-carve-wide-1024.webp"},"time":{"1024":"assets/journey/day/peaks-carve-wide-time-1024.webp","512":"assets/journey/day/peaks-carve-wide-time-512.webp"}},"tall":{"crop":[1500.0,752.5,450.0,405.0],"box":[0.311111,0.2375,0.444444,0.225],"image":{"720":"assets/journey/day/peaks-carve-tall-720.webp","540":"assets/journey/day/peaks-carve-tall-540.webp"},"time":{"360":"assets/journey/day/peaks-carve-tall-time-360.webp","270":"assets/journey/day/peaks-carve-tall-time-270.webp"}},"note":"files, not a shape: the carve alone, RGBA, to lay over features.bare. crop is its x, y, w, h in sheet units, box the same in fractions of the crop; image and time are keyed by the width of the painting (or map) they belong to, not their own. time: R = when the line reaches each place (10 to 255, top to bottom), G = a moment earlier, no calibration ramp"},"sun":{"sheet":{"x":2606,"y":14,"r":24},"wide":{"x":1.018,"y":-0.0181,"r":0.0094},"tall":{"x":0.9985,"y":-0.005,"r":0.0237},"note":"the sun's center and size. The phone's sheet has its own, so use tall there, not sheet"},"halo":{"sheet":{"x":2606,"y":14,"r":446},"wide":{"x":1.018,"y":-0.0181,"r":0.1742},"tall":{"x":0.9985,"y":-0.005,"r":0.3081},"note":"the painted ring: its center is the sun, r its radius at the white of the band (rose and gold inside it, mint and turquoise outside). The phone's sheet has its own, so use tall there, not sheet; r is a fraction of the crop's width"}},"notes":"words: wide: the left 42% (pale sky, the west ridge in haze, the fog, white snow; dark ink); tall: the lower 45% (untracked snow), on the tall sheet painted for phones","line":[8.72,8.97]}]};
  const list=(SCENES&&SCENES.scenes||[]).map(s=>Object.assign({},s));
  const byId=new Map(list.map(s=>[s.id,s]));
  const L=window.Lumen,canRead=location.protocol!=='file:';   // a page from disk may not read its images back
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),S=(a,b,x)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f)};
  // A narrow view is what the stylesheet calls one, asked of the browser, so pictures and layout cannot disagree.
  const PHONE=matchMedia('(max-width:760px) and (orientation:portrait)'),narrow=()=>PHONE.matches;
  // An upright tablet has room for words beside a picture, but sees only two fifths of a wide sheet. A scene that would lose its subject
  // there brings its phone's sheet at a tablet's size (tall.tablet in scenes.json), and its words stand below it (pigment-polish.css).
  const UPRIGHT=matchMedia('(min-width:761px) and (max-aspect-ratio:4/5)'),tablet=s=>UPRIGHT.matches&&!!(s&&s.tall&&s.tall.tablet),upright=id=>tablet(byId.get(id));

  /* ---------- where a scene sits on the screen ---------- */
  // Cover the screen with the crop, halfway between its centre and the painter's focal point.
  function fit(id,W,H,tall){
    const s=typeof id==='string'?byId.get(id):id;if(!s)return null;
    if(tall==null)tall=narrow();if(tablet(s))tall=true;
    const c=s[tall?'tall':'wide'].crop,k=Math.max(W/c[2],H/c[3]),vw=W/(c[2]*k),vh=H/(c[3]*k);
    const o=!tall&&s.id==='landing'?[.43+.17*clamp((W/H-1.05)/.2),s.focus[1]]:s.focus,fx=(o[0]*s.sheet[0]-c[0])/c[2],fy=(o[1]*s.sheet[1]-c[1])/c[3];      // on a squarer window the ship steps aside for the words
    return {u0:clamp((.5+fx)/2-vw/2,0,1-vw),v0:clamp((.5+fy)/2-vh/2,0,1-vh),vw,vh,tall:!!tall};
  }
  function toScreen(id,x,y,W,H,tall){
    const s=byId.get(id),f=fit(id,W,H,tall);if(!f)return null;
    const c=s[f.tall?'tall':'wide'].crop;
    return {x:((x-c[0])/c[2]-f.u0)/f.vw*W,y:((y-c[1])/c[3]-f.v0)/f.vh*H};
  }
  // How far to the right a chapter's words run, in CSS pixels, measured from the text itself. Measured once for each
  // size of window, and again when the fonts are in.
  const ends=new Map();let endsFor='';
  if(document.fonts){const anew=()=>{endsFor='';kick()};document.fonts.ready.then(anew);if(document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',anew)}
  function reach(n){
    const key=innerWidth+'x'+Pane.small();if(key!==endsFor){endsFor=key;ends.clear()}
    if(!ends.has(n)){
      let to=0;const box=document.querySelectorAll('#passages .beat')[n-1],q=document.createRange();
      if(box)box.querySelectorAll('h2,p:not(.counted),a,small,.words>span').forEach(e=>{      // not chapter 6's caption: it stands where this says the number may
        q.selectNodeContents(e);for(const r of q.getClientRects())if(r.width>2&&r.height>4&&r.right>to)to=r.right});
      ends.set(n,to);
    }
    return ends.get(n);
  }
  function planet(W,H,small){
    const s=byId.get('night'),pool=s&&s.features&&s.features.pool;
    if(!pool||small)return null;
    const at=toScreen('night',pool.sheet.x,pool.sheet.y,W,H,false);
    // Beside the desktop's words on a small window (half a laptop's screen), the planet moves right until its ring
    // clears the list. Its body is .8 of sphere()'s radius in the thread, and the ring reaches 1.94 bodies to each side.
    if(W<=1100){const r=.8*Math.min(W*.172,H*.305);at.x=Math.max(at.x,Math.min(reach(7)+8+r*1.94,W-r*1.12))}
    // A tablet held upright shows so little of the wide sky that the planet's ring would cross the lab's list: it
    // hangs farther right there, still inside the dark pool, and the dive opens the sky from the same point.
    return H>W?{x:Math.max(at.x,W*.8),y:at.y}:at;
  }
  const from=s=>s.door?s.door[0]:s.enter[0];
  // Two paintings that follow each other straight on hand over through their washes: the one leaving stays, as nothing
  // but its wash, until the next one's wash has covered it.
  const COVER=.3,after=s=>{const n=list[list.indexOf(s)+1];return n&&s.leave&&!n.door&&n.enter[0]-s.leave[1]<.15?n:null};
  const before=s=>{const b=list[list.indexOf(s)-1];return b&&after(b)===s?b:null};
  const to=s=>{const n=after(s);return n?Math.max(s.leave[1],n.enter[0]+COVER*(n.enter[1]-n.enter[0])):s.leave?s.leave[1]:9.001};
  // A scene at story position p: how far it has drawn in, lifted off, opened through the door, carved its line; how
  // much of its wash is down; and how softly its forms come and go (out of weather) or land as strokes.
  function moment(s,p){
    if(p<from(s)||p>=to(s))return null;
    const go=(p-s.enter[0])/(s.enter[1]-s.enter[0]),warp=s.flight&&s.flight.leave==='warp';
    const out=s.leave?clamp((p-s.leave[0])/(s.leave[1]-s.leave[0])):0;
    return {kIn:s.carve&&!s.line?1.2:clamp(before(s)?(go-.24)/.76:go)*1.08,       // strokes wait for the wash
      line:s.carve?S(0,1,s.line?(p-s.line[0])/(s.line[1]-s.line[0]):go)*1.05:0,kOut:out,
      wash:s.carve&&!s.line||warp&&out>0?0:go>=1?1:before(s)?S(0,s.id==='night'?.15:COVER,go):0,soft:before(s)||out>0&&!warp?1:0,
      dusk:s.id==='night'&&before(s)?S(6.52,6.64,p):1,      // the Rim's afternoon goes down before the night is painted
      door:s.door?Math.pow(clamp((p-s.door[0])/(s.door[1]-s.door[0])),1.5):1};
  }

  /* ---------- the shader ---------- */
  const VQ=`#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const FP=`#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uImg,uMap,uCarve,uOver,uWash;
uniform vec4 uFit,uDoor,uHole,uBox;
uniform vec2 uLine,uGround;
uniform vec2 uRes;
uniform float uIn,uOut,uFade,uDusk,uLow;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// A cubic B-spline through a few texels (four bilinear taps): no grid shows however far it is stretched.
vec3 soft(sampler2D t,vec2 q){
  vec2 n=vec2(textureSize(t,0)),x=q*n-.5,f=fract(x);x-=f;
  vec2 a=(1.-f)*(1.-f)*(1.-f)/6.,b=(4.-6.*f*f+3.*f*f*f)/6.,d=f*f*f/6.,c=1.-a-b-d;
  vec2 g0=a+b,g1=c+d,h0=(x-.5+b/g0)/n,h1=(x+1.5+d/g1)/n;
  return (texture(t,vec2(h0.x,h0.y)).rgb*g0.x+texture(t,vec2(h1.x,h0.y)).rgb*g1.x)*g0.y
        +(texture(t,vec2(h0.x,h1.y)).rgb*g0.x+texture(t,vec2(h1.x,h1.y)).rgb*g1.x)*g1.y;
}
// A desert sunset, top to bottom: deep teal, pale turquoise, cream, gold, coral on the horizon (uLow), warm dark land.
vec3 sunset(float y,float land){
  float h=y/uLow;
  vec3 c=mix(vec3(.173,.435,.502),vec3(.561,.796,.827),smoothstep(0.,.5,h));
  c=mix(c,vec3(.984,.91,.737),smoothstep(.42,.7,h));c=mix(c,vec3(.965,.776,.357),smoothstep(.66,.86,h));
  c=mix(c,vec3(.933,.561,.4),smoothstep(.84,1.,h));
  return mix(c,mix(vec3(.36,.2,.14),vec3(.17,.11,.08),smoothstep(1.,1.6,h)),smoothstep(.992,1.012,land/uLow));
}
void main(){
  vec2 s=vec2(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y);
  vec2 q=uFit.xy+s*uFit.zw;
  vec3 m=texture(uMap,q).rgb;
  // Each pixel's moment is nudged by the grain, at three scales: long soft streaks the way a pastel stick
  // drags across the sheet, its tooth, and single grains. So an edge arrives as strokes, never as a cut-out.
  vec2 fc=gl_FragCoord.xy*1.5/max(uRes.x/1440.,.5);
  mat2 lean=mat2(.966,-.259,.259,.966),turn=mat2(.8,.6,-.6,.8);
  float j=(vnoise(lean*fc*vec2(.022,.15))*.4+vnoise(turn*fc*.09)*.2+vnoise(turn*fc*.43)*.25+hash(gl_FragCoord.xy)*.15-.5)*.12;
  float bare=step(m.r,.004);
  float a0=m.g+j-.03,a1=max(m.r,m.g+.03)+j+.012;
  float first=max(bare,smoothstep(a0,a0+.035,uIn));
  float done=max(bare,smoothstep(a1-.045,a1,uIn));
  // Out of weather, each place starts early and takes its time, so a late trunk is a shape in the fog, not a hole.
  if(uGround.y>0.)done=max(bare,smoothstep(m.r*.34+j*.8,m.r*.94+.12+j*.8,uIn)),first=done;
  float gone=uOut>0.?smoothstep(m.r*.42+j*1.3,m.r*.42+.46+j*1.3,uOut*1.06):0.;
  vec3 paint=texture(uImg,q).rgb;
  // The carve is laid over the untracked snow only where the line has already been.
  if(uLine.y>0.){
    vec2 at=(q-uBox.xy)/uBox.zw;
    if(all(lessThan(abs(at-.5),vec2(.5)))){
      float when=(texture(uCarve,at).r-.039)/.961;
      vec4 c=texture(uOver,at)*(1.-smoothstep(uLine.x-.03,uLine.x,when+j*.12));   // premultiplied
      paint=paint*(1.-c.a)+c.rgb;
    }
  }
  paint*=1.+.10*done*(1.-done)*4.;                   // a wet sheen where a stroke is landing now
  float a=mix(first*.45,1.,done)*(1.-gone),keep=1.;
  if(uDoor.w>0.)keep*=1.-smoothstep(uDoor.z-24.,uDoor.z,length((s-uDoor.xy)*uRes));
  if(uHole.w>0.)keep*=smoothstep(uHole.z*.8,uHole.z*1.15+2.,length((s-uHole.xy)*uRes));
  keep*=uFade;
  vec3 wash=soft(uWash,q+vec2(0.,(vnoise(lean*fc*vec2(.004,.03))-.5)*.05))*(.95+.1*vnoise(turn*fc*.43));
  // Night sinks through it from the top: the color goes dark and warm before the night's own blue is there.
  if(uDusk<1.){
    float y=s.y+(vnoise(lean*fc*vec2(.004,.03))-.5)*.05,k=smoothstep(0.,1.,uDusk*1.9-y*.9);
    float ridge=s.y+(vnoise(vec2(s.x*uRes.x/uRes.y*2.6+3.,.5))*.7+vnoise(vec2(s.x*uRes.x/uRes.y*9.,7.5))*.3-.5)*.035;
    wash=mix(sunset(y,ridge)*(.95+.1*vnoise(turn*fc*.43))*(1.-.55*k),wash,k);
  }
  float g=uGround.x*(1.-a);
  o=vec4((paint*a+wash*g)*keep,(a+g)*keep);
}`;

  /* ---------- state ---------- */
  let P=0,W=0,H=0,small=false,gl=null,prog=null,failed=!canRead,warming=0,calibrated=null,bytes=0,pending=0,blank=null,raf=0;
  const queue=[],host=document.getElementById('sequence');
  const live=()=>!!(L&&L.define&&L.live&&!L.dead&&!failed);
  const kick=()=>{if(typeof Passage!=='undefined'&&Passage.repaint)Passage.repaint()};   // a script constant, not on window
  const log=e=>console.warn('Paintings: '+(e&&e.message||e));

  /* ---------- residency: fetch early, decode and upload a chapter ahead, one strip a frame ---------- */
  const blobs=new Map();
  function blob(url,priority='low'){
    if(!blobs.has(url)){
      const job=fetch(url,{priority,signal:AbortSignal.timeout&&AbortSignal.timeout(20000)}).then(r=>{if(!r.ok)throw Error(url+' '+r.status);return r.blob()});
      job.catch(()=>blobs.delete(url));blobs.set(url,job);
    }
    return blobs.get(url);
  }
  function pick(s){
    const large=tablet(s),tall=narrow()||large,k=tall?'tall':'wide',px=W*L.quality().scale,by=o=>Object.keys(o).map(Number).sort((a,b)=>b-a);
    const files=large?s.tall.tablet:s[k].image,want=large?1440:tall?(px>=480?720:540):(px>1100?2048:1024),sizes=by(files),w=sizes.find(x=>x<=want)||sizes[sizes.length-1];
    const maps=by(s[k].time),t=maps.find(x=>x<=w/2)||maps[maps.length-1],out={k,w,img:files[w],map:s[k].time[t],over:null,box:null};
    const more=s.features||{},bare=more.bare&&more.bare[k],patch=more.carvePatch&&more.carvePatch[k];
    if(s.carve&&bare&&patch){
      // The snow with no line on it, and the line alone to lay over it. Both are keyed by the painting's width.
      out.img=bare.image[w];out.map=bare.time[t];out.over=patch.image[w];out.when=patch.time[t];out.box=patch.box;
    }
    return out;
  }
  const OPT={colorSpaceConversion:'none',premultiplyAlpha:'none'};
  const STRIPS=4;
  // A texture's storage now, its picture a strip at a time through the queue.
  function texture(w,h){
    const t=gl.createTexture();gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,t);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);gl.activeTexture(gl.TEXTURE0);
    return t;
  }
  function put(t,y,src){
    gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,y,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.activeTexture(gl.TEXTURE0);
  }
  // The painting at 6 by 14, or 4 by 18 when tall: bands of weather, with no trunk or saguaro left standing in it.
  async function tiny(b){
    const w=b.width>b.height?6:4,h=b.width>b.height?14:18;
    try{const t=await createImageBitmap(b,{resizeWidth:w,resizeHeight:h,resizeQuality:'medium',colorSpaceConversion:'none',premultiplyAlpha:'none'});if(t.width===w)return t}catch(e){}
    const el=document.createElement('canvas');el.width=w;el.height=h;el.getContext('2d',{willReadFrequently:true}).drawImage(b,0,0,w,h);return el;
  }
  async function picture(s,res,url,strips,name,alpha){
    const b=await blob(url),whole=await createImageBitmap(b,alpha?{colorSpaceConversion:'none',premultiplyAlpha:alpha}:OPT),w=whole.width,h=whole.height;
    const parts=[];
    if(name==='tImg')res.tiny=await tiny(whole);
    if(strips<2)parts.push([0,whole]);
    else{
      for(let i=0;i<strips;i++){const y=Math.round(h*i/strips),y1=Math.round(h*(i+1)/strips);parts.push([y,await createImageBitmap(whole,0,y,w,y1-y,OPT)])}
      whole.close();
    }
    if(res.dropped){parts.forEach(([,p])=>p.close());return}
    res.bytes+=w*h*4;bytes+=w*h*4;
    for(const [y,part] of parts)queue.push({s,run:()=>{if(!res.dropped&&gl){if(!res[name])res[name]=texture(w,h);put(res[name],y,part)}part.close()}});
    pump();
  }
  // The ramp in a map's first row must come back exactly: a browser that color-manages it would bend time.
  function calibrate(t){
    const fb=gl.createFramebuffer(),px=new Uint8Array(1024);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
    gl.readPixels(0,0,256,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);
    for(let i=0;i<256;i++)if(px[i*4+2]!==i)return false;
    return true;
  }
  function drop(s){release(s.res);release(s.next);s.res=s.next=null}
  function release(r){
    if(!r||r.dropped)return;r.dropped=true;bytes-=r.bytes;
    if(gl&&!gl.isContextLost())for(const k of ['tImg','tMap','tLine','tOver','tWash'])if(r[k])gl.deleteTexture(r[k]);
  }
  function load(s){
    const want=pick(s);
    // A phone turned on its side wants the other crop. The one on screen stays until that one is on the card.
    if(s.next&&s.next.url!==want.img){release(s.next);s.next=null}
    if(s.next||s.res&&s.res.url===want.img)return;
    if(s.res&&!moment(s,P))drop(s);          // only the one on screen is worth holding twice
    // A painting that could not be fetched is asked for again: after a few seconds, when the visitor next comes near,
    // or the moment the connection is back.
    if(s.broken){if(s.tries>5||performance.now()-s.broken<4000)return;s.broken=0}
    const res=s.next={url:want.img,tall:want.k==='tall',bytes:0,ready:false,dropped:false,since:0};
    pending++;
    const jobs=[picture(s,res,want.img,STRIPS,'tImg'),picture(s,res,want.map,1,'tMap')];
    if(want.over){res.box=want.box;jobs.push(picture(s,res,want.over,1,'tOver','premultiply'),picture(s,res,want.when,1,'tLine'))}
    Promise.all(jobs).then(()=>{
      queue.push({s,run:()=>{
        if(res.dropped||!gl)return;
        const had=s.res&&s.res.ready;
        if(calibrated===null){calibrated=calibrate(res.tMap);if(!calibrated){failed=true;log('this browser changes the time maps; the paintings stand as images');kick();return}}
        res.tWash=texture(res.tiny.width,res.tiny.height);put(res.tWash,0,res.tiny);
        res.ready=res.fresh=true;
        res.since=moment(s,P)&&!had?performance.now():0;     // late to its own scene: it fades up instead of popping in
        release(s.res);s.res=res;s.next=null;s.tries=0;
        kick();
      }});
      pump();
    }).catch(e=>{if(res.dropped)return;log(e);s.broken=performance.now();s.tries=(s.tries||0)+1;release(res);if(s.next===res)s.next=null;kick()}).finally(()=>{pending--});
  }
  // Runs only while there is something to put on the card. Without a card what was waiting is let go.
  function pump(){
    if(!live()){for(const j of queue.splice(0)){release(j.s.next);j.s.next=null;try{j.run()}catch(e){}}return}
    if(raf||!queue.length)return;
    raf=requestAnimationFrame(()=>{
      raf=0;
      if(live()&&!gl)gl=L.inside().gl;
      // One strip a frame. A painting that should already be on screen goes first, two at a time.
      for(let left=1;left>0&&queue.length&&live();left--){
        const now=queue.findIndex(j=>moment(j.s,P)),[job]=queue.splice(Math.max(0,now),1);
        if(now>=0&&left===1&&!job.s.hurried){job.s.hurried=true;left=2}else job.s.hurried=false;
        try{job.run()}catch(e){failed=true;log(e);kick()}
      }
      pump();
    });
  }
  // Never more than three on the card. Forward that happens by itself; going back up, or after a jump, the one farthest
  // from here makes room first.
  const away=s=>Math.max(from(s)-P,P-to(s),0),held=()=>list.filter(s=>s.res||s.next);
  function attend(){
    for(const s of list)if((s.res||s.next)&&(P<from(s)-1.5||P>to(s)+(s.id==='night'?1.1:.8)))drop(s);
    for(const s of list.filter(s=>P>from(s)-1&&P<to(s)+(s.id==='night'?1:.5)).sort((a,b)=>away(a)-away(b))){
      if(!s.res&&!s.next){
        const others=held();
        if(others.length>2){const far=others.sort((a,b)=>away(b)-away(a))[0];if(away(far)<=away(s))continue;drop(far)}
      }
      load(s);
    }
  }
  // Once the page is open and still: the files, in story order, so a chapter ahead is enough time for the rest.
  async function ahead(){for(const s of list){try{const w=pick(s);await blob(w.img);await blob(w.map);if(w.over){await blob(w.over);await blob(w.when)}}catch(e){log(e)}}}

  /* ---------- the pass, before the light ---------- */
  function uniforms(u,I){
    gl.uniform1i(u.uImg,4);gl.uniform1i(u.uMap,5);gl.uniform1i(u.uCarve,6);gl.uniform1i(u.uOver,7);gl.uniform1i(u.uWash,8);
    gl.uniform2f(u.uRes,I.cw,I.ch);
  }
  const tex=(unit,t)=>{gl.activeTexture(gl.TEXTURE4+unit);gl.bindTexture(gl.TEXTURE_2D,t)};
  function paintScene(s,m,fade,I){
    const r=s.res,u=prog.u,f=fit(s,W,H,r.tall),least=Math.min(W,H);
    tex(0,r.tImg);tex(1,r.tMap);tex(2,r.tLine||r.tMap);tex(3,r.tOver||r.tMap);tex(4,r.tWash||r.tMap);
    let box=[f.u0,f.v0,f.vw,f.vh],hole=null,out=m.kOut;
    if(s.flight&&s.flight.leave==='warp'&&m.kOut>0){
      // The dive: the camera goes for the planet, so the sky grows around it and opens from behind it.
      const at=planet(W,H,small)||{x:W*.5,y:H*.228},x=at.x/W,y=at.y/H,z=1+.5*m.kOut*m.kOut;
      box=[f.u0+x*f.vw*(1-1/z),f.v0+y*f.vh*(1-1/z),f.vw/z,f.vh/z];
      const k=I.cw/W;hole=[x,y,(least*.12+Math.hypot(W,H)*Math.pow(m.kOut,1.6)*1.05)*k*S(0,.18,m.kOut),1];out=0;
    }
    gl.uniform4fv(u.uFit,box);gl.uniform1f(u.uIn,m.kIn);gl.uniform1f(u.uOut,out);gl.uniform1f(u.uFade,fade);gl.uniform2f(u.uGround,m.wash||0,m.soft||0);
    gl.uniform1f(u.uDusk,m.dusk==null?1:m.dusk);gl.uniform1f(u.uLow,r.tall?.43:.62);
    gl.uniform2f(u.uLine,m.line,r.tOver&&r.tLine?1:0);gl.uniform4fv(u.uBox,r.box||[0,0,1,1]);
    gl.uniform4fv(u.uHole,hole||[0,0,0,0]);
    if(m.door<1){
      const d=small?[.5,.549-.33*Math.sin(Math.PI*m.door)]:[.497,.549],far=Math.hypot(Math.max(d[0],1-d[0])*I.cw,Math.max(d[1],1-d[1])*I.ch)+30;
      gl.uniform4f(u.uDoor,d[0],d[1],far*m.door,1);
    }else gl.uniform4f(u.uDoor,0,0,0,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function under(st,t,I){
    L.painted=false;
    if(failed||!W)return false;
    if(!prog){gl=I.gl;prog=L.made&&L.made[0];if(!prog){failed=true;return false}}
    let drew=false;
    const begin=()=>{
      if(drew)return;drew=true;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,I.cw,I.ch);gl.bindVertexArray(I.quad);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(prog.p);uniforms(prog.u,I);
    };
    for(const s of list){
      if(!s.res||!s.res.ready)continue;
      const m=moment(s,P);
      if(m){
        const since=s.res.since,fade=since?S(0,420,performance.now()-since):1;
        if(since&&fade>=1){s.res.since=0;setTimeout(kick,0)}      // the stand-in under it can go now
        begin();paintScene(s,m,fade,I);s.res.fresh=false;L.painted=true;
      }else if(s.res.fresh){
        // A finished upload reaches the card for good the first time it is drawn: draw it now, at next to nothing.
        begin();paintScene(s,{kIn:1.2,kOut:0,line:1.05,door:1},.002,I);s.res.fresh=false;
      }
    }
    if(warming&&!drew){
      // The warm-up: this pass, and the light laid over it, drawn once each before anyone is watching for them.
      if(!blank){blank=texture(4,4);put(blank,0,new ImageData(4,4))}
      begin();paintScene({res:{tImg:blank,tMap:blank},focus:[.5,.5],sheet:[4,4],wide:{crop:[0,0,4,4]},tall:{crop:[0,0,4,4]}},{kIn:1.2,kOut:0,line:0,door:1},.002,I);
      warming--;
    }
    if(drew)gl.activeTexture(gl.TEXTURE0);
    return drew;
  }
  function warm(){
    if(failed||!L||!L.define||L.dead)return null;
    if(!L.live)return false;
    warming=2;kick();ahead();
    return ()=>{};
  }

  /* ---------- without the engine: the same paintings, standing behind the light as images ---------- */
  const stands=new Map();
  function stand(s,on,m,soon){
    let el=stands.get(s.id);
    if(!on&&el&&el.style.visibility!=='hidden'){el.style.visibility='hidden';el.style.opacity=0}
    if(!host||!on&&!soon)return false;
    if(!el){
      el=document.createElement('div');el.className='backdrop painted';el.dataset.scene=s.id;
      el.style.cssText='position:absolute;inset:0;overflow:hidden;visibility:hidden;opacity:0';
      for(let i=0;i<2;i++){const img=document.createElement('img');img.alt='';img.style.cssText='position:absolute;max-width:none';el.appendChild(img)}
      // In story order, whichever chapter was opened first: what arrives is always in front of what leaves. From the
      // corridor's door on, in front of the corridor.
      const n=list.indexOf(s),door=list.findIndex(x=>x.door),past=door>=0&&n>=door;
      const next=list.find((x,i)=>i>n&&stands.has(x.id)&&(door>=0&&i>=door)===past);
      host.insertBefore(el,next?stands.get(next.id):document.getElementById(past?'current':'transit'));stands.set(s.id,el);
    }
    const large=tablet(s),tall=narrow()||large,k=tall?'tall':'wide',files=large?s.tall.tablet:s[k].image,px=W*Math.min(devicePixelRatio||1,2),sizes=Object.keys(files).map(Number).sort((a,b)=>a-b);
    // With an engine coming, the very files it is about to want (Snowbowl: the bare snow and the line over it), kept
    // for it. Without one, the whole painting, as large as the screen can use.
    const engine=canRead&&L&&L.define&&!L.dead&&!failed,want=engine?pick(s):null,src=want?want.img:files[sizes.find(x=>x>=px*.8)||sizes[sizes.length-1]];
    const [img,top]=el.children,f=fit(s,W,H,tall),key=src+W+'x'+H,over=want&&want.over;
    const show=(i,url)=>{
      if(i.dataset.src===url)return;i.dataset.src=url;i.decoding='async';
      const lost=()=>{if(i.dataset.src===url){i.dataset.src='';el.dataset.key='';setTimeout(kick,4000)}};          // asked for again shortly
      const put=u=>{if(i.dataset.src!==url)return;i.onerror=lost;i.src=u;i.decode().catch(()=>{})};
      if(engine)blob(url,'high').then(b=>put(URL.createObjectURL(b))).catch(lost);else put(url);
    };
    if(el.dataset.key!==key&&!(el.asked&&performance.now()-el.asked<3500&&el.dataset.key==='')){
      el.asked=performance.now();
      el.dataset.key=key;show(img,src);
      top.style.display=over?'':'none';
      if(over){const [x,y,w,h]=want.box;show(top,over);top.style.width=w*W/f.vw+'px';top.style.height=h*H/f.vh+'px';top.style.left=(x-f.u0)/f.vw*W+'px';top.style.top=(y-f.v0)/f.vh*H+'px'}
      img.style.width=W/f.vw+'px';img.style.height=H/f.vh+'px';img.style.left=-f.u0/f.vw*W+'px';img.style.top=-f.v0/f.vh*H+'px';
    }
    if(!on)return false;          // a chapter early: fetched and decoded, not shown
    let a=m.kIn>1.08?1:S(0,1,m.kIn/1.08);if(!after(s))a*=1-S(0,1,m.kOut);
    el.style.visibility=a>.001?'visible':'hidden';el.style.opacity=a.toFixed(3);
    if(m.door<1){const d=small?[50,54.9-33*Math.sin(Math.PI*m.door)]:[49.7,54.9];el.style.clipPath='circle('+(m.door*Math.hypot(W,H)*.62).toFixed(1)+'px at '+d[0]+'% '+d[1]+'%)'}else el.style.clipPath='';
    return true;
  }

  function frame(p,w,h,sm){
    P=p;W=w;H=h;small=sm;
    const on=live();
    if(on)attend();
    let standin=false;
    for(const s of list){
      const m=moment(s,p);
      const images=!on&&(failed||!L||!L.define||L.dead)||!!s.broken;     // not merely an engine still coming up
      // On a deep link or a reload the stand-in is on screen before the engine is. It stays there, under the painting,
      // until the painting has finished fading up over it.
      const arriving=on&&!s.broken&&stands.has(s.id)&&!(s.res&&s.res.ready&&!s.res.since);
      if(stand(s,!!m&&(!on||!!s.broken||arriving),m,images&&p>from(s)-1&&p<to(s)))standin=true;
    }
    api.standin=standin;
  }
  const api={scenes:list,has:id=>byId.has(id),fit,toScreen,upright,planet,reach,frame,warm,standin:false,covers:id=>{const s=byId.get(id);return !!s&&(live()?!!(s.res&&s.res.ready):stands.has(id))},
    waiting:()=>list.some(s=>{if(!moment(s,P)||s.broken)return false;if(live())return !(s.res&&s.res.ready);const el=stands.get(s.id);return !!el&&!el.firstChild.complete}),
    get live(){return live()},
    peek:()=>({live:live(),resident:list.filter(s=>s.res&&s.res.ready).map(s=>s.id),fading:list.filter(s=>s.res&&s.res.since).map(s=>s.id),bytes,held:held().length,pending:pending+queue.length,calibrated,standin:api.standin})};
  if(L&&L.define&&canRead&&list.length){
    L.extra=[[VQ,FP]];L.under=under;
    const el=document.getElementById('lumen');
    if(el)el.addEventListener('webglcontextlost',()=>{setTimeout(()=>{list.forEach(drop);pump();bytes=0;kick()},0)});
    addEventListener('online',()=>{for(const s of list){s.broken=0;s.tries=0}for(const el of stands.values()){el.dataset.key='';el.asked=0}if(live())attend();kick();ahead()});
  }
  return api;
})();
