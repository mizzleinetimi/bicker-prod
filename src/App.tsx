import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing';
import Upload from './pages/Upload';
import BickPage from './pages/BickPage';
import Explore from './pages/Explore';
import TagPage from './pages/TagPage';
import Legal from './pages/Legal';
import Saved from './pages/Saved';
import Rebix from './pages/Rebix';
import Header from './components/Header';

function App() {
  return (
    <div className="min-h-screen bg-bickqr-dark">
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/upload" element={<Upload />} />
        <Route path="/b/:slug" element={<BickPage />} />
        <Route path="/rebix/:slug" element={<Rebix />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/tag/:tag" element={<TagPage />} />
        <Route path="/saved" element={<Saved />} />
        <Route path="/legal" element={<Legal />} />
      </Routes>
    </div>
  );
}

export default App;