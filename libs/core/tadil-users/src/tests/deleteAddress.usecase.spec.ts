import { DeleteAddressUseCase } from '../application/address/deleteAddress.usecase';
import { UsersRepository } from '../application/users.repository';
import { InvalidCommandException } from '@tadil-common';
import { ROLE } from '../application/user.model';

describe('DeleteAddressUseCase', () => {
  let usersRepository: UsersRepository;
  let useCase: DeleteAddressUseCase;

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
      isCityServiceable: jest.fn(),
      getCoveragesByUserId: jest.fn(),
      replaceCoverages: jest.fn(),
    };
    useCase = new DeleteAddressUseCase(usersRepository);
  });

  it('deletes an address with no open orders', async () => {
    (usersRepository.getAddressById as jest.Mock).mockResolvedValue({
      id: 'addr-1',
      userId: 'customer-1',
    });
    (usersRepository.hasOpenOrdersForAddress as jest.Mock).mockResolvedValue(
      false
    );

    await useCase.execute({
      id: 'addr-1',
      userId: 'customer-1',
      role: ROLE.CUSTOMER,
    });

    expect(usersRepository.deleteAddress).toHaveBeenCalledWith('addr-1');
  });

  it('blocks delete when an open order still uses the address', async () => {
    (usersRepository.getAddressById as jest.Mock).mockResolvedValue({
      id: 'addr-1',
      userId: 'customer-1',
    });
    (usersRepository.hasOpenOrdersForAddress as jest.Mock).mockResolvedValue(
      true
    );

    await expect(
      useCase.execute({
        id: 'addr-1',
        userId: 'customer-1',
        role: ROLE.CUSTOMER,
      })
    ).rejects.toThrow(
      new InvalidCommandException('Address is used by an open order')
    );
    expect(usersRepository.deleteAddress).not.toHaveBeenCalled();
  });

  it('rejects non-customers', async () => {
    await expect(
      useCase.execute({
        id: 'addr-1',
        userId: 'courier-1',
        role: ROLE.COURIER,
      })
    ).rejects.toThrow(
      new InvalidCommandException('Only customers can delete addresses')
    );
  });

  it('rejects deleting another user address', async () => {
    (usersRepository.getAddressById as jest.Mock).mockResolvedValue({
      id: 'addr-1',
      userId: 'other-customer',
    });

    await expect(
      useCase.execute({
        id: 'addr-1',
        userId: 'customer-1',
        role: ROLE.CUSTOMER,
      })
    ).rejects.toThrow(
      new InvalidCommandException('Address does not belong to the user')
    );
  });
});
