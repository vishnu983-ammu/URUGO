import type { AppSettings, FestivalThemeId } from "./types";

export const FESTIVAL_THEME_IDS: FestivalThemeId[] = ["default", "onam", "vishu", "christmas", "eid", "new_year"];

export type FestivalAnimation = "none" | "petals" | "sparkle" | "snow" | "crescent" | "confetti";

export type FestivalTheme = {
  id: FestivalThemeId;
  name: string;
  greeting: string;
  detail: string;
  swatch: [string, string, string];
  hero: string;
  animation: FestivalAnimation;
};

export const FESTIVAL_THEMES: FestivalTheme[] = [
  { id: "default", name: "Default", greeting: "", detail: "The district hero photo, with no falling animation.", swatch: ["#f5f8fc", "#0B63CE", "#102a56"], hero: "", animation: "none" },
  { id: "onam", name: "Onam", greeting: "Happy Onam!", detail: "Pookkalam hero with gentle falling flower petals.", swatch: ["#fff6e4", "#e8b84a", "#8a5a12"], hero: "/festival/onam.svg", animation: "petals" },
  { id: "vishu", name: "Vishu", greeting: "Happy Vishu!", detail: "Kanikkonna hero with a soft golden sparkle.", swatch: ["#fff4b0", "#7fbf4a", "#1f4d24"], hero: "/festival/vishu.svg", animation: "sparkle" },
  { id: "christmas", name: "Christmas", greeting: "Merry Christmas!", detail: "Christmas hero with gentle falling snow.", swatch: ["#fff", "#b4232a", "#1f6b45"], hero: "/festival/christmas.svg", animation: "snow" },
  { id: "eid", name: "Eid / Perunnal", greeting: "Eid Mubarak!", detail: "Crescent hero with a light star shimmer.", swatch: ["#f4fbf7", "#0f6b4c", "#c6a15b"], hero: "/festival/eid.svg", animation: "crescent" },
  { id: "new_year", name: "New Year", greeting: "Happy New Year!", detail: "New Year hero with a little confetti sparkle.", swatch: ["#0c1b4a", "#d4af57", "#f8e7a0"], hero: "/festival/new-year.svg", animation: "confetti" },
];

const ANIMATIONS = new Set<FestivalAnimation>(["none", "petals", "sparkle", "snow", "crescent", "confetti"]);

export function isFestivalThemeId(value: unknown): value is FestivalThemeId {
  return typeof value === "string" && (FESTIVAL_THEME_IDS as string[]).includes(value);
}

export function festivalById(id: FestivalThemeId) {
  return FESTIVAL_THEMES.find((item) => item.id === id) ?? FESTIVAL_THEMES[0];
}

export function storedFestival(settings: AppSettings | undefined): { enabled: boolean; theme: FestivalThemeId } {
  return {
    enabled: settings?.festivalThemeEnabled === true,
    theme: isFestivalThemeId(settings?.activeFestivalTheme) ? settings.activeFestivalTheme : "default",
  };
}

export function festivalSelection(settings: AppSettings | undefined): { enabled: boolean; theme: FestivalThemeId } {
  const stored = storedFestival(settings);
  return { enabled: stored.enabled, theme: stored.enabled ? stored.theme : "default" };
}

export function activeFestival(settings: AppSettings | undefined): FestivalThemeId {
  const { enabled, theme } = festivalSelection(settings);
  return enabled && theme !== "default" ? theme : "default";
}

export function festivalHero(settings: AppSettings | undefined, theme: FestivalThemeId) {
  const custom = settings?.festivalHeroes?.[theme]?.trim() ?? "";
  if (custom) return custom;
  return festivalById(theme).hero;
}

export function publicFestival(settings: AppSettings | undefined) {
  const stored = storedFestival(settings);
  const theme = stored.enabled ? stored.theme : "default";
  const config = festivalById(theme);
  const animation = stored.enabled && ANIMATIONS.has(config.animation) ? config.animation : "none";
  return {
    festivalThemeEnabled: stored.enabled,
    activeFestivalTheme: theme,
    heroImage: stored.enabled ? festivalHero(settings, theme) : "",
    animation,
    greeting: stored.enabled ? config.greeting : "",
  };
}
