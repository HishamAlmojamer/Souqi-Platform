import { AdminDashboard } from '@/components/b2b/admin/AdminDashboard';

/**
 * `RouteGuard` enforces authentication and `platform.admin` for `/admin/*`,
 * so this screen only needs to render the dashboard.
 */
export default function AdminScreen() {
  return <AdminDashboard />;
}
