import { createRoute } from '@tanstack/react-router'
import { rootRoute } from './root'
import UserDashboard from '@/pages/UserDashboard'
import ProtectedRoute from '@/components/ProtectedRoute'

function DashboardWrapper() {
  return (
    <ProtectedRoute>
      <UserDashboard />
    </ProtectedRoute>
  )
}

export const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  component: DashboardWrapper,
})