import pkg from '../../package.json';

/**
 * Single source of truth for GIA's displayed version.
 *
 * User-facing strings used to hard-code "2.4.0.19" in a dozen places, so a
 * version bump left the About page, feedback email and settings footer
 * reporting a stale number. Everything that shows a version to the user
 * should read from here; package.json is the one place to bump.
 */
export const APP_VERSION: string = pkg.version;
