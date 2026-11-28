import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/ToastProvider';
import { VistaDiaria } from './pages/VistaDiaria';
import { VistaHorario } from './pages/VistaHorario';
import { VistaSemanal } from './pages/VistaSemanal';
import { VistaTareas } from './pages/VistaTareas';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<VistaDiaria />} />
            <Route path="/dia/:fecha" element={<VistaDiaria />} />
            <Route path="/semana" element={<VistaSemanal />} />
            <Route path="/tareas" element={<VistaTareas />} />
            <Route path="/horario" element={<VistaHorario />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </ToastProvider>
    </BrowserRouter>
  );
}
