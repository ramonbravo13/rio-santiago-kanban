export type AppUserRole = 'ADMIN' | 'COORDINADOR' | 'COLABORADOR';

export const VALID_ROLES: AppUserRole[] = ['ADMIN', 'COORDINADOR', 'COLABORADOR'];

export function isAdminRole(role?: string | null): boolean {
  return role === 'ADMIN';
}

export function isCoordinatorRole(role?: string | null): boolean {
  return role === 'COORDINADOR';
}

export function canManageTasks(role?: string | null): boolean {
  return role === 'ADMIN' || role === 'COORDINADOR';
}

export function canManagePrograms(role?: string | null): boolean {
  return role === 'ADMIN' || role === 'COORDINADOR';
}

export function getRoleLabel(role?: string | null): string {
  switch (role) {
    case 'ADMIN':
      return 'Administrador';
    case 'COORDINADOR':
      return 'Coordinador';
    case 'COLABORADOR':
      return 'Colaborador';
    default:
      return role || 'Usuario';
  }
}

export function getRoleBadgeVariant(role?: string | null): 'default' | 'secondary' | 'outline' {
  switch (role) {
    case 'ADMIN':
      return 'default';
    case 'COORDINADOR':
      return 'outline';
    default:
      return 'secondary';
  }
}
