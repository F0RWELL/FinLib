export interface User {
  id: string;
  name: string;
  email: string;
  /** Demo accounts skip password handling. */
  isDemo: boolean;
  createdAt: string;
}
