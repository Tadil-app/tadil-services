import {
  User,
  LoginRequestStatusType,
  Address,
  WorkerCoverage,
  WorkerCoverageInput,
} from './user.model';

export interface UsersRepository {
  getUserById(id: string): Promise<User | undefined>;
  getUserByPhone(phone: string): Promise<User | undefined>;
  getUsersByLoginRequestStatus(
    status: LoginRequestStatusType
  ): Promise<User[]>;
  createUser(user: User): Promise<void>;
  updateUser(user: User): Promise<void>;
  deleteUser(id: string): Promise<void>;
  /**
   * Removes personal data and disables login without deleting orders.
   * Order rows stay so tailor/courier assignments and accounting records survive.
   */
  anonymizeAccount(id: string): Promise<void>;
  /** Refuses the user's tokens issued before `before` (logout). */
  revokeSessions(id: string, before: Date): Promise<void>;

  // Address management
  getAddressesByUserId(userId: string): Promise<Address[]>;
  getAddressById(id: string): Promise<Address | undefined>;
  addAddress(address: Address): Promise<void>;
  updateAddress(address: Address): Promise<void>;
  deleteAddress(id: string): Promise<void>;
  /** True when any non-done order still points at this address. */
  hasOpenOrdersForAddress(addressId: string): Promise<boolean>;
  /** Soft-launch coverage check for customer addresses/orders. */
  isCityServiceable(
    cityId: number,
    districtId?: string | null
  ): Promise<boolean>;

  getCoveragesByUserId(userId: string): Promise<WorkerCoverage[]>;
  replaceCoverages(
    userId: string,
    coverages: WorkerCoverageInput[]
  ): Promise<void>;
}
