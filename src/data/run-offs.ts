import { monaco } from "@/data/pit-lanes";
import type { RunOffWall } from "@/lib/track/track-barriers";

/** Run-offs whose wall stands clear of the road, by circuit. The rest are in the track overrides. */
export const RUN_OFFS: Record<string, RunOffWall[]> = {
  "mc-1929": [
    // Outside Sainte Dévote: a shallow wedge of the paved square before the chapel, the rail straight on across its end.
    // Off commons.wikimedia.org/wiki/File:2013_Monaco_Grand_Prix_-_Sunday_(15272209777).jpg laid over satellite imagery.
    {
      points: [
        [monaco(211.3), -5.2], [monaco(213.9), -7.6], [monaco(215.8), -9.9], [monaco(217.1), -11.3], [monaco(218.1), -11.3],
        [monaco(219.5), -9], [monaco(221.1), -7.4], [monaco(223.5), -6.2], [monaco(227.3), -5.6], [monaco(230.6), -5.4],
      ],
    },
    // Mirabeau: the street the lap turns away from is left open. Kerbs and white blocks are off satellite imagery;
    // the barrier's end on the corner: formula1.com/en/video/2023-monaco-gp-fp3-final-practice-red-flagged-after-hamilton-hits-the-wall-at-mirabeau.1767048836554779171
    {
      points: [
        [monaco(1090.8), -5.4], [monaco(1109), -5.7], [monaco(1115.8), -5.8], [monaco(1120.2), -8],
        [monaco(1123.7), -12.7], [monaco(1125.7), -19.4, -0.6], [monaco(1126.9), -27.4, -1.4], [monaco(1127.6), -35.5, -2.2],
      ],
      street: {
        fromM: monaco(1138.8),
        points: [
          [monaco(1134.9), -7.2], [monaco(1132.1), -10.2], [monaco(1130.9), -13.8, -0.1], [monaco(1130.5), -18.7, -0.6], [monaco(1130.9), -25.6, -1.4],
        ],
      },
      paint: [
        [[monaco(1121.5), -8.4], [monaco(1123.1), -9.3], [monaco(1124.7), -5.3], [monaco(1121.7), -5.8]],
        [[monaco(1124.9), -9.3], [monaco(1127.4), -9.3], [monaco(1128.8), -5.2], [monaco(1126), -5.3]],
        [[monaco(1128.3), -8.9], [monaco(1130.7), -9.3], [monaco(1133.1), -5.3], [monaco(1131.2), -4.6]],
      ],
    },
    // Straight on at the chicane, down the avenue along the houses' fronts; trees part it from the lap.
    // The fronts and trees are off satellite imagery, the striped nose off pictures from 2022 to 2026,
    // such as motor.es/formula-1/monaco-f1-moderna-obras-2027-2026117279.html. How far its walls go is a guess.
    {
      points: [
        [monaco(-1234.4), 5], [monaco(-1228.1), 6], [monaco(-1223.1), 9.3], [monaco(-1219.1), 17.6],
        [monaco(-1173.2), 20.5], [monaco(-1166.9), 15.6], [monaco(-1153.0), 14.5], [monaco(-1129.3), 14.4],
        [monaco(-1100.1), 14.4, -0.4], [monaco(-1070.7), 13.7, -1],
      ],
      street: {
        fromM: monaco(-1137.3),
        points: [
          [monaco(-1137.0), 7.7], [monaco(-1136.0), 9.2], [monaco(-1133.7), 9.8], [monaco(-1127.7), 10.1],
          [monaco(-1099.5), 10.1, -0.4], [monaco(-1070.1), 9.6, -1],
        ],
        stripedM: 7,
      },
    },
    // The swimming pool's exit: walls and the far apex are off the FIA's 2024 plan, laid over satellite imagery by the
    // pool's corner. On the right the rail swings back from the first apex to the terrace and along it.
    {
      points: [
        [monaco(-614.9), 6.4], [monaco(-607.9), 7.2], [monaco(-603.7), 7.5], [monaco(-601.3), 8.6],
        [monaco(-599.9), 10], [monaco(-599.2), 10.8], [monaco(-598.7), 11.1], [monaco(-598.1), 10.9],
        [monaco(-597.3), 10.3], [monaco(-596), 9.4], [monaco(-593.9), 8.3], [monaco(-591.6), 7.4],
        [monaco(-588.6), 6.5], [monaco(-585.3), 5.9], [monaco(-581.6), 5.6], [monaco(-577.7), 5.7],
        [monaco(-573.9), 5.9], [monaco(-569.8), 6], [monaco(-565.2), 6.3],
      ],
    },
    // On the left there is open asphalt behind the second apex, up to the stand; its wall north of the plan is by eye.
    // A yellow hump follows the kerb round the apex:
    // commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Vibreur_du_virage_de_la_piscine_(54782875642).jpg
    {
      points: [
        [monaco(-627.5), -6], [monaco(-622.5), -7.1], [monaco(-618.4), -10.3], [monaco(-614.3), -13.9],
        [monaco(-611.5), -17.1], [monaco(-609.3), -19.7], [monaco(-580.4), -18], [monaco(-578.3), -15.1],
        [monaco(-576.6), -12.2], [monaco(-575.1), -9.7], [monaco(-573.5), -8], [monaco(-571.6), -6.9],
        [monaco(-568.9), -6.5],
      ],
      hump: [
        [monaco(-602.5), -6.2], [monaco(-600), -6.1], [monaco(-597.5), -6.1], [monaco(-595.3), -6.2],
        [monaco(-593.5), -6.3],
      ],
    },
  ],
};
