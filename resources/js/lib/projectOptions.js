// Shared by the new-project wizard and the edit-project page.
export const CATEGORIES = [
    { value: 'design', label: 'Design' },
    { value: 'development', label: 'Development' },
    { value: 'marketing', label: 'Marketing' },
    { value: 'personal', label: 'Personal' },
    { value: 'other', label: 'Other' },
];

export const COLORS = [
    { value: '#d1a985', label: 'Tan' },
    { value: '#252b37', label: 'Charcoal' },
    { value: '#8a6440', label: 'Walnut' },
    { value: '#c9b8a6', label: 'Oat' },
    { value: '#f1e6dc', label: 'Sand' },
];

export const PRIORITIES = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Med' },
    { value: 'high', label: 'High' },
];

// Colour to paint a project's dot/ring/bar with. Charcoal would vanish on dark
// surfaces, so it follows the theme's text colour instead.
export const swatch = (color) => (!color ? '#d1a985' : color.toLowerCase() === '#252b37' ? 'var(--ink)' : color);
