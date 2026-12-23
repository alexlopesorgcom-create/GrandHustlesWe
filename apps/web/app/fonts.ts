import { Archivo, IBM_Plex_Mono, Instrument_Serif } from 'next/font/google';

/** Archivo with its width axis: the display face stretches from condensed to extended. */
export const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' });
/** Instrument Serif sets every headline (the hero's included), so it is preloaded like Archivo. */
export const instrument = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-instrument', display: 'swap' });
export const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-plex-mono', display: 'swap', preload: false });

export const fontClasses = `${archivo.variable} ${instrument.variable} ${plexMono.variable}`;
