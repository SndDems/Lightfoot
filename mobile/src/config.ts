/**
 * Where the Django API runs. The iOS simulator and the web build reach your
 * computer at 127.0.0.1; the Android emulator uses 10.0.2.2, and a phone
 * running Expo Go needs your computer's LAN address (http://192.168.x.x:8000).
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

/** The website, where travellers book and manage trips. */
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? "http://localhost:3000";

/** Stays fetched per page as the list scrolls. */
export const PAGE_SIZE = 10;

export const DEFAULT_ORIGIN = "paris";
