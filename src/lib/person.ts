export type UserRole = 'ADMIN' | 'EMPLOYEE' | 'MAIN_TRAINER' | 'TRAINER' | 'STUDENT';

export function formatRoleLabel(role?: UserRole | string | null): string {
  switch (role) {
    case 'ADMIN':
      return 'Admin';
    case 'EMPLOYEE':
      return 'Staff';
    case 'MAIN_TRAINER':
      return 'Main Trainer';
    case 'TRAINER':
      return 'Trainer';
    case 'STUDENT':
      return 'Student';
    default:
      return 'Staff';
  }
}

export function formatPersonLabel(person?: {
  name?: string | null;
  designation?: string | null;
  role?: UserRole | string | null;
  deletedAt?: string | Date | null;
} | null): string {
  if (!person || !person.name) return 'Unknown User';
  if (person.deletedAt) return `${person.name} (deleted)`;
  const label = person.designation?.trim() || formatRoleLabel(person.role);
  return `${person.name} (${label})`;
}

