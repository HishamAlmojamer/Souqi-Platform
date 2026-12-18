import { RoleDashboard } from '@/components/b2b/RoleDashboard';

/**
 * Authentication and redirect handling is centralized in `RouteGuard` at the
 * root layout. This screen is always rendered for a signed-in account.
 */
export default function DashboardScreen() {
  return <RoleDashboard />;
}
