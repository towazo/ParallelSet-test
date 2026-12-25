import React from 'react';
import {createRoot} from 'react-dom/client';
import {ParallelSetsApp} from './ParallelSetsApp';
import './style.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><ParallelSetsApp/></React.StrictMode>);
