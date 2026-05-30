import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { router } from './router';
import { queryClient } from '@/lib/queryClient';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ConfirmProvider>
        <RouterProvider router={router} future={{ v7_startTransition: true }} />
      </ConfirmProvider>
    </QueryClientProvider>
  );
}
