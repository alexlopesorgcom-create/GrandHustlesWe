'use client';

import { useEffect } from 'react';
import { revealOnView } from '@shinovare/motion-engine';

/** Marks [data-reveal] elements as in-view once (CSS does the motion; content is never hidden without JS). */
export function Reveal() {
  useEffect(() => revealOnView(document.querySelectorAll('[data-reveal]'), { rootMargin: '0px 0px -8% 0px' }), []);
  return null;
}
