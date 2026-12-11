// Hazır macera (oyun kitabı) kataloğu — AI gerektirmeyen, CHRONICLES için yazılmış özgün maceralar.
import type { AdventureModule } from "@/engine/gamebook";
import { KARACAM_DEGIRMENI } from "./karacam-degirmeni";
import { KUL_TACI } from "./kul-taci";

export const ADVENTURE_MODULES: AdventureModule[] = [KARACAM_DEGIRMENI, KUL_TACI];

export const MODULE_BY_KEY: Record<string, AdventureModule> = Object.fromEntries(ADVENTURE_MODULES.map((m) => [m.key, m]));
