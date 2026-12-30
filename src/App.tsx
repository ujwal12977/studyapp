import React from 'react';
import { AppProvider } from './context/AppContext';
import { ToastProvider } from './context/ToastContext';
import { RewardProvider } from './context/RewardContext';
import { AppLayout } from './components/layout/AppLayout';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import './index.css';
import './styles/components.css';

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <RewardProvider>
          <AppProvider>
            <AppLayout />
          </AppProvider>
        </RewardProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
};

export default App;
