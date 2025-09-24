// Simple, reusable Safari-detection helper
// Usage: import { isSafari } from './isSafari';
// Note: checks for Safari (desktop & iOS) and excludes Chrome/Android.
export const isSafari: boolean = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);