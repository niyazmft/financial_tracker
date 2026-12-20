import { definePreset } from '@primevue/themes';
import Aura from '@primevue/themes/aura';

/**
 * FinTrack PrimeVue preset — aligned with the warm stone/sand + terracotta
 * design tokens in styles/main.css so PrimeVue components and Tailwind
 * utilities share one palette in both light and dark modes.
 */
export const FinTrackPreset = definePreset(Aura, {
    semantic: {
        primary: {
            50: '#fdf6ef',
            100: '#f9e9dc',
            200: '#f2d3bd',
            300: '#e8b695',
            400: '#dc956b',
            500: '#c97548',
            600: '#ad5a2d',
            700: '#8f4621',
            800: '#75391f',
            900: '#602f1c',
            950: '#35170d'
        },
        colorScheme: {
            light: {
                primary: {
                    color: '{primary.600}',
                    inverseColor: '#fffaf5',
                    hoverColor: '{primary.700}',
                    activeColor: '{primary.800}'
                },
                surface: {
                    0: '#fffdf9',
                    50: '#f7f1e8',
                    100: '#efe6d9',
                    200: '#e2d6c4',
                    300: '#cdbda7',
                    400: '#a8967f',
                    500: '#887765',
                    600: '#6c5d4d',
                    700: '#514438',
                    800: '#382f26',
                    900: '#281f18',
                    950: '#1b1510'
                },
                text: {
                    color: '{surface.800}',
                    hoverColor: '{surface.900}',
                    mutedColor: '{surface.600}',
                    hoverMutedColor: '{surface.700}'
                },
                formField: {
                    background: '{surface.0}',
                    disabledBackground: '{surface.100}',
                    filledBackground: '{surface.50}',
                    filledHoverBackground: '{surface.50}',
                    filledFocusBackground: '{surface.50}',
                    borderColor: '#9c8b74',
                    hoverBorderColor: '{surface.500}',
                    focusBorderColor: '{primary.color}',
                    invalidBorderColor: '{red.500}',
                    color: '{surface.900}',
                    disabledColor: '{surface.600}',
                    placeholderColor: '{surface.600}'
                },
                mask: {
                    background: 'rgba(43, 36, 28, 0.55)',
                    color: '{surface.200}'
                }
            },
            dark: {
                primary: {
                    color: '{primary.400}',
                    inverseColor: '#2a160d',
                    hoverColor: '{primary.300}',
                    activeColor: '{primary.200}'
                },
                surface: {
                    0: '#fbf8f2',
                    50: '#f4eee5',
                    100: '#e5dacb',
                    200: '#d0c3b3',
                    300: '#b9ab99',
                    400: '#9b8d7b',
                    500: '#7a6c5c',
                    600: '#564b40',
                    700: '#40372f',
                    800: '#302a24',
                    900: '#26211c',
                    950: '#211c18'
                },
                text: {
                    color: '{surface.0}',
                    hoverColor: '#ffffff',
                    mutedColor: '{surface.400}',
                    hoverMutedColor: '{surface.300}'
                },
                formField: {
                    background: '{surface.950}',
                    disabledBackground: '{surface.800}',
                    filledBackground: '{surface.900}',
                    filledHoverBackground: '{surface.800}',
                    filledFocusBackground: '{surface.900}',
                    borderColor: '{surface.600}',
                    hoverBorderColor: '{surface.500}',
                    focusBorderColor: '{primary.color}',
                    invalidBorderColor: '{red.300}',
                    color: '{surface.0}',
                    disabledColor: '{surface.500}',
                    placeholderColor: '{surface.400}'
                },
                mask: {
                    background: 'rgba(10, 8, 6, 0.65)',
                    color: '{surface.200}'
                }
            }
        }
    },
    components: {
        card: {
            root: {
                borderRadius: '1rem',
                shadow: 'var(--shadow-card)'
            }
        }
    }
});
