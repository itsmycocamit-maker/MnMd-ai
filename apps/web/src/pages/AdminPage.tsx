import { ModulePlaceholder } from '../components/ModulePlaceholder';

export function AdminPage() {
  return (
    <ModulePlaceholder
      moduleCode="Module E"
      title="Admin Platform"
      phase="RBAC Guarded"
      description="Centralised governance for user roles, brand/creator oversight, content moderation, subscription plans, and audit logging."
      dataBoundary="Protected by server-side requirePermission('admin:read_overview'). Standard brands, creators, and unauthenticated visitors receive 401/403 responses."
      provenanceDefaults={['verified', 'live']}
      capabilities={[
        {
          title: 'Admin overview RBAC endpoint',
          detail:
            'GET /api/v1/admin/overview blocks all non-admin roles and unauthenticated requests.',
          status: 'RBAC Guarded',
        },
        {
          title: 'Audit logs & subscription schema',
          detail: 'PostgreSQL audit_logs and subscriptions tables are defined and migrated.',
          status: 'Schema Ready',
        },
        {
          title: 'Moderation queues & platform analytics',
          detail: 'UI workflows planned after authentication and onboarding are live.',
          status: 'Planned',
        },
      ]}
    />
  );
}
