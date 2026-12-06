import { UpdateAddressUseCase } from '../application/address/updateAddress.usecase';
import { UsersRepository } from '../application/users.repository';
import { InvalidCommandException } from '@tadil-common';
import { ROLE } from '../application/user.model';

describe('UpdateAddressUseCase', () => {
  let usersRepository: UsersRepository;
  let useCase: UpdateAddressUseCase;

  const existingAddress = {
    id: 'addr-1',
    userId: 'customer-1',
    cityId: 14,
    cityNameAr: 'المدينة',
    cityNameEn: 'Madinah',
    cityNameBn: 'Madinah',
    cityNameHi: 'Madinah',
    cityNameUr: 'Madinah',
    latitude: 24.4,
    longitude: 39.5,
  };

  beforeEach(() => {
    usersRepository = {
      createUser: jest.fn(),
      getUserById: jest.fn(),
      updateUser: jest.fn(),
      deleteUser: jest.fn(),
      anonymizeAccount: jest.fn(),
      revokeSessions: jest.fn(),
      getUserByPhone: jest.fn(),
      getUsersByLoginRequestStatus: jest.fn(),
      getAddressesByUserId: jest.fn(),
      getAddressById: jest.fn(),
      addAddress: jest.fn(),
      updateAddress: jest.fn(),
      deleteAddress: jest.fn(),
      hasOpenOrdersForAddress: jest.fn(),
    };
    useCase = new UpdateAddressUseCase(usersRepository);
  });

  it('updates an address with no open orders', async () => {
    (usersRepository.getAddressById as jest.Mock).mockResolvedValue(
      existingAddress
    );
    (usersRepository.hasOpenOrdersForAddress as jest.Mock).mockResolvedValue(
      false
    );

    await useCase.execute({
      id: 'addr-1',
      role: ROLE.CUSTOMER,
      street: 'New street',
    });

    expect(usersRepository.updateAddress).toHaveBeenCalled();
  });

  it('blocks update when an open order still uses the address', async () => {
    (usersRepository.getAddressById as jest.Mock).mockResolvedValue(
      existingAddress
    );
    (usersRepository.hasOpenOrdersForAddress as jest.Mock).mockResolvedValue(
      true
    );

    await expect(
      useCase.execute({
        id: 'addr-1',
        role: ROLE.CUSTOMER,
        street: 'New street',
      })
    ).rejects.toThrow(
      new InvalidCommandException('Address is used by an open order')
    );
    expect(usersRepository.updateAddress).not.toHaveBeenCalled();
  });

  it('rejects non-customers', async () => {
    await expect(
      useCase.execute({
        id: 'addr-1',
        role: ROLE.COURIER,
      })
    ).rejects.toThrow(
      new InvalidCommandException('Only customers can modify addresses')
    );
  });
});
