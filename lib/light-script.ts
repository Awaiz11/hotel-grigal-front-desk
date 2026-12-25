export const LIGHT_KEY = "grigal-light";

/** Runs before the first paint, so a night visitor never sees a white flash. */
export const LIGHT_SCRIPT = `try{var l=localStorage.getItem("${LIGHT_KEY}");document.documentElement.dataset.desk=l||(matchMedia("(prefers-color-scheme: dark)").matches?"night":"day")}catch(e){document.documentElement.dataset.desk="day"}`;
