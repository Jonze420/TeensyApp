/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#e8e0f0',
    tint: '#ff2d78',

    // Core surfaces
    background: '#0a0a12',
    foreground: '#e8e0f0',

    // Cards / elevated surfaces
    card: '#141422',
    cardForeground: '#e8e0f0',

    // Primary action color (buttons, links, active states)
    primary: '#ff2d78',
    primaryForeground: '#1a0010',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#00ffcc',
    secondaryForeground: '#07130f',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#1e1e30',
    mutedForeground: '#b7afc5',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#302840',
    accentForeground: '#e8e0f0',

    // Destructive actions (delete, error states)
    destructive: '#ff5c6c',
    destructiveForeground: '#1a0000',

    // Borders and input outlines
    border: '#393148',
    input: '#393148',
  },
  dark: {
    text: '#e8e0f0',
    tint: '#ff2d78',
    background: '#0a0a12',
    foreground: '#e8e0f0',
    card: '#141422',
    cardForeground: '#e8e0f0',
    primary: '#ff2d78',
    primaryForeground: '#1a0010',
    secondary: '#00ffcc',
    secondaryForeground: '#07130f',
    muted: '#1e1e30',
    mutedForeground: '#b7afc5',
    accent: '#302840',
    accentForeground: '#e8e0f0',
    destructive: '#ff5c6c',
    destructiveForeground: '#1a0000',
    border: '#393148',
    input: '#393148',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 10,
};

export default colors;
