import type { TrackOverrides } from "@/lib/track/track-overrides";
import cat_1969 from "./at-1969.json";
import cbe_1925 from "./be-1925.json";
import cbh_2002 from "./bh-2002.json";
import cca_1978 from "./ca-1978.json";
import cgb_1948 from "./gb-1948.json";
import cmc_1929 from "./mc-1929.json";
import cnl_1948 from "./nl-1948.json";
import cqa_2004 from "./qa-2004.json";
import csa_2021 from "./sa-2021.json";
import cus_2012 from "./us-2012.json";

/** Written by the track editor's development endpoint: one import per circuit with corrections. */
export const TRACK_OVERRIDES: Record<string, TrackOverrides> = {
  "at-1969": cat_1969 as TrackOverrides,
  "be-1925": cbe_1925 as TrackOverrides,
  "bh-2002": cbh_2002 as TrackOverrides,
  "ca-1978": cca_1978 as TrackOverrides,
  "gb-1948": cgb_1948 as TrackOverrides,
  "mc-1929": cmc_1929 as TrackOverrides,
  "nl-1948": cnl_1948 as TrackOverrides,
  "qa-2004": cqa_2004 as TrackOverrides,
  "sa-2021": csa_2021 as TrackOverrides,
  "us-2012": cus_2012 as TrackOverrides,
};
