import React from 'react';
import { BrowserRouter, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import OceanProvider from './ocean/OceanProvider';
import { DiveNavProvider } from './components/DiveNav';
import NavBar from './components/NavBar';
import Home from './pages/Home';
import ProjectPage from './pages/ProjectPage';
import ActivityPage from './pages/ActivityPage';
import NotFound from './pages/NotFound';

/* REACT_APP_PREVIEW=1 builds a version that works from any folder or embed, without real URLs. */
const Router = process.env.REACT_APP_PREVIEW ? MemoryRouter : BrowserRouter;

function Shell() {
  const { pathname, hash } = useLocation();
  return (
    <OceanProvider playIntro={pathname === '/' && !hash}>
      <DiveNavProvider>
        <NavBar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/projects/:slug" element={<ProjectPage />} />
          <Route path="/activities/:slug" element={<ActivityPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </DiveNavProvider>
    </OceanProvider>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Router>
        <Shell />
      </Router>
    </MotionConfig>
  );
}
