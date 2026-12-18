import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import '@fontsource/atkinson-hyperlegible-mono/latin-400.css';
import '@fontsource/atkinson-hyperlegible-mono/latin-700.css';
import { LazyMotion, MotionConfig } from 'motion/react';
import { domAnimation } from './styles/movimento';
import './styles/movimento.css';
import './styles/base.css';
import { App } from './App';
import { ProvedorEstado } from './state/estado';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict>
        <ProvedorEstado>
          <App />
        </ProvedorEstado>
      </LazyMotion>
    </MotionConfig>
  </StrictMode>,
);
