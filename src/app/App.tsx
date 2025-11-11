// React import removed (automatic JSX runtime)
import { Routes, Route } from 'react-router-dom';
import { HomePage } from './routes/HomePage';
import { GalleryPage } from './routes/GalleryPage';
import { PeopleManagementPage } from './routes/PeopleManagementPage';
import { perfLogger } from '@/shared/utils/perf';

export default function App() {
  perfLogger.mark('app-render');
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/gallery" element={<GalleryPage />} />
      <Route path="/people" element={<PeopleManagementPage />} />
      <Route path="*" element={<div style={{ padding: '20px', textAlign: 'center' }}>找不到頁面</div>} />
    </Routes>
  );
}
