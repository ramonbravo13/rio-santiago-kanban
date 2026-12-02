
import 'next-auth';
import { AppUserRole } from '@/lib/roles';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      role: AppUserRole;
    }
  }

  interface User {
    id: string;
    email: string;
    name?: string | null;
    role: AppUserRole;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    role: AppUserRole;
  }
}
