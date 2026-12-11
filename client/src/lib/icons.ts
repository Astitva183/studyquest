import type { IconType } from "react-icons";
import {
  GiBeastEye, GiCastle, GiChainLightning, GiCrossedSwords, GiCyclops, GiDragonHead, GiDrop, GiEvilBook, GiGolemHead,
  GiGriffinSymbol, GiHydra, GiMagicSwirl, GiMedusaHead, GiMinotaur, GiMonsterGrasp, GiOpenBook, GiSandSnake, GiSeaSerpent,
  GiSpikedDragonHead, GiSun, GiTentacleHeart, GiWolfHead, GiWyvern,
} from "react-icons/gi";
import { hash } from "./util";

export const TROPHY_ICONS: Record<string, IconType> = {
  first_blood: GiDrop, combo_10: GiChainLightning, first_boss: GiCrossedSwords, redeemer: GiMagicSwirl,
  streak_7: GiSun, scholar: GiOpenBook, exam_ready: GiCastle,
};

const BOSSES: IconType[] = [
  GiDragonHead, GiSpikedDragonHead, GiGolemHead, GiEvilBook, GiWyvern, GiBeastEye, GiSeaSerpent, GiMonsterGrasp,
  GiTentacleHeart, GiGriffinSymbol, GiMinotaur, GiCyclops, GiMedusaHead, GiHydra, GiSandSnake, GiWolfHead,
];

/** Each topic always gets the same boss creature. */
export function bossIcon(name: string): IconType {
  return BOSSES[hash(name) % BOSSES.length];
}
