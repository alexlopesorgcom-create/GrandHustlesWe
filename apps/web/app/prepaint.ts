/**
 * Runs before first paint (inline in <head>): applies the visitor's motion preference so
 * there is no flash of animated content for people who asked for reduced motion.
 * Only a UI preference is stored in localStorage — never business data.
 */
export const PREPAINT_SCRIPT = `(function(){try{var d=document.documentElement;var m=localStorage.getItem('shv:motion');if(m==='reduced'||(m!=='full'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)){d.dataset.motion='reduced'}else{d.dataset.motion='full'}}catch(e){}})();`;
