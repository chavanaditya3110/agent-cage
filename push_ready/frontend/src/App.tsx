import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { LabPage } from './pages/LabPage';
import { LibraryPage } from './pages/LibraryPage';
import { ResultsPage } from './pages/ResultsPage';
import { ScanPage } from './pages/ScanPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<ScanPage />} />
          <Route path="/lab" element={<LabPage />} />
          <Route path="/results" element={<ResultsPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
