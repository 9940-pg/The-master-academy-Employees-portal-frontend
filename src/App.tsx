import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastContainer } from './components/ToastContainer';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PageSkeleton } from './components/StateViews';

const lazyPage = <T extends React.ComponentType<any>>(
  loader: () => Promise<Record<string, T>>,
  exportName: string,
) => lazy(() => loader().then((m) => ({ default: m[exportName] })));

const LoginPage = lazyPage(() => import('./pages/LoginPage'), 'LoginPage');
const ForgotPasswordPage = lazyPage(() => import('./pages/ForgotPasswordPage'), 'ForgotPasswordPage');
const SetPasswordPage = lazyPage(() => import('./pages/SetPasswordPage'), 'SetPasswordPage');
const AdminDashboardPage = lazyPage(() => import('./pages/AdminDashboardPage'), 'AdminDashboardPage');
const TrainerDashboardPage = lazyPage(() => import('./pages/TrainerDashboardPage'), 'TrainerDashboardPage');
const StudentDashboardPage = lazyPage(() => import('./pages/StudentDashboardPage'), 'StudentDashboardPage');
const AddEmployeePage = lazyPage(() => import('./pages/AddEmployeePage'), 'AddEmployeePage');
const EmployeesPage = lazyPage(() => import('./pages/EmployeesPage'), 'EmployeesPage');
const DeletedUsersPage = lazyPage(() => import('./pages/DeletedUsersPage'), 'DeletedUsersPage');
const TrainersPage = lazyPage(() => import('./pages/TrainersPage'), 'TrainersPage');
const TrainerDirectoryPage = lazyPage(() => import('./pages/TrainerDirectoryPage'), 'TrainerDirectoryPage');
const StudentsPage = lazyPage(() => import('./pages/StudentsPage'), 'StudentsPage');
const BatchesPage = lazyPage(() => import('./pages/BatchesPage'), 'BatchesPage');
const BatchDetailPage = lazyPage(() => import('./pages/BatchDetailPage'), 'BatchDetailPage');
const SchedulePage = lazyPage(() => import('./pages/SchedulePage'), 'SchedulePage');
const MyClassesPage = lazyPage(() => import('./pages/MyClassesPage'), 'MyClassesPage');
const AddSessionPage = lazyPage(() => import('./pages/AddSessionPage'), 'AddSessionPage');
const CurriculumPage = lazyPage(() => import('./pages/CurriculumPage'), 'CurriculumPage');
const SessionsPage = lazyPage(() => import('./pages/SessionsPage'), 'SessionsPage');
const NoticesPage = lazyPage(() => import('./pages/NoticesPage'), 'NoticesPage');
const MaterialsPage = lazyPage(() => import('./pages/MaterialsPage'), 'MaterialsPage');
const ProfilePage = lazyPage(() => import('./pages/ProfilePage'), 'ProfilePage');
const SettingsPage = lazyPage(() => import('./pages/SettingsPage'), 'SettingsPage');
const NotificationsPage = lazyPage(() => import('./pages/NotificationsPage'), 'NotificationsPage');
const ActivityLogPage = lazyPage(() => import('./pages/ActivityLogPage'), 'ActivityLogPage');
const NotFoundPage = lazyPage(() => import('./pages/NotFoundPage'), 'NotFoundPage');

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
    },
  },
});

function DashboardRouter() {
  const { user } = useAuth();
  if (user?.role === 'ADMIN' || user?.role === 'EMPLOYEE') return <AdminDashboardPage />;
  if (user?.role === 'STUDENT') return <StudentDashboardPage />;
  return <TrainerDashboardPage />;
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Suspense
                fallback={
                  <div className="p-6 max-w-6xl mx-auto">
                    <PageSkeleton cards={3} />
                  </div>
                }
              >
                <Routes>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/set-password" element={<SetPasswordPage />} />

                  <Route
                    element={
                      <ProtectedRoute>
                        <AppShell />
                      </ProtectedRoute>
                    }
                  >
                    <Route path="/dashboard" element={<DashboardRouter />} />

                    {/* Admin + Employee (read-only) */}
                    <Route
                      path="/employees"
                      element={
                        <ProtectedRoute roles={['ADMIN', 'EMPLOYEE']}>
                          <EmployeesPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/employees/:id"
                      element={
                        <ProtectedRoute roles={['ADMIN', 'EMPLOYEE']}>
                          <EmployeesPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/employees/new"
                      element={
                        <ProtectedRoute roles={['ADMIN']}>
                          <AddEmployeePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/add-employee"
                      element={<Navigate to="/employees/new" replace />}
                    />
                    <Route
                      path="/deleted-users"
                      element={
                        <ProtectedRoute roles={['ADMIN']}>
                          <DeletedUsersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/trainers"
                      element={
                        <ProtectedRoute roles={['ADMIN', 'EMPLOYEE']}>
                          <TrainersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/trainers/:id"
                      element={
                        <ProtectedRoute roles={['ADMIN', 'EMPLOYEE']}>
                          <TrainersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/batches"
                      element={
                        <ProtectedRoute roles={['ADMIN', 'EMPLOYEE']}>
                          <BatchesPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/activity"
                      element={
                        <ProtectedRoute roles={['ADMIN', 'EMPLOYEE']}>
                          <ActivityLogPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Staff + Trainers */}
                    <Route
                      path="/students"
                      element={
                        <ProtectedRoute roles={['ADMIN', 'EMPLOYEE', 'MAIN_TRAINER', 'TRAINER']}>
                          <StudentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/students/:id"
                      element={
                        <ProtectedRoute roles={['ADMIN', 'EMPLOYEE', 'MAIN_TRAINER', 'TRAINER']}>
                          <StudentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/sessions"
                      element={
                        <ProtectedRoute roles={['ADMIN', 'EMPLOYEE', 'MAIN_TRAINER', 'TRAINER']}>
                          <SessionsPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Trainers + Main Trainers + Students */}
                    <Route
                      path="/my-classes"
                      element={
                        <ProtectedRoute roles={['MAIN_TRAINER', 'TRAINER', 'STUDENT']}>
                          <MyClassesPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/add-session"
                      element={
                        <ProtectedRoute roles={['MAIN_TRAINER', 'TRAINER', 'ADMIN']}>
                          <AddSessionPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* All authenticated roles (server enforces track/batch scope) */}
                    <Route path="/schedule" element={<SchedulePage />} />
                    <Route path="/notices" element={<NoticesPage />} />
                    <Route path="/materials" element={<MaterialsPage />} />
                    <Route path="/trainer-directory" element={<TrainerDirectoryPage />} />
                    <Route path="/batches/:id" element={<BatchDetailPage />} />
                    <Route path="/curriculum" element={<CurriculumPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/notifications" element={<NotificationsPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                  </Route>

                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
              <ToastContainer />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
