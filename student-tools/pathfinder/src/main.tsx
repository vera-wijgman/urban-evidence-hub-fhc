// The original route interface runs entirely in the browser; no Lovable server is required.
import { createRoot } from 'react-dom/client';
import Pathfinder from './Pathfinder';
import './styles.css';

createRoot(document.getElementById('root')!).render(<Pathfinder />);
