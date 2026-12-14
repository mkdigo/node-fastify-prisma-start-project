// API pública do módulo users: outros módulos importam só daqui.
export type { IUsersApi } from './UsersApi.js';
export type { UserIdentityDTO } from './application/dtos/UserIdentityDTO.js';
export { UsersApi } from './UsersApi.js';
export { UsersModule } from './UsersModule.js';
