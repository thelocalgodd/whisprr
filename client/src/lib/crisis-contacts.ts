/**
 * Ghana helplines. Keep the same numbers as the server file
 * server/src/config/crisisResources.js, which lists the sources.
 */
export const MENTAL_HEALTH_LINE = "0800 678 678";
export const EMERGENCY_LINE = "112";

export const telLink = (number: string) => `tel:${number.replace(/\s/g, "")}`;
