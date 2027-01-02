jest.mock('uuid', () => ({ v4: () => 'mocked-uuid' }));
jest.mock('@tadil-models', () => ({}));
jest.mock('@tadil-common', () => ({}));
jest.mock('@tadil-database', () => ({}));

import { ModelsController } from './models.controller';
import { CreateModelDTO } from './dtos';

function multerFile(name: string): Express.Multer.File {
  return {
    path: `/tmp/${name}`,
    mimetype: 'image/jpeg',
    originalname: name,
    size: 12,
  } as Express.Multer.File;
}

const modelDto: CreateModelDTO = {
  englishName: 'Kurta',
  arabicName: 'كورتا',
  hindiName: 'कुर्ता',
  urduName: 'کرتا',
  bengaliName: 'কুর্তা',
  category: 'men' as CreateModelDTO['category'],
};

describe('ModelsController catalog uploads', () => {
  const createModelUseCase = { execute: jest.fn() };
  const addModelImageUseCase = { execute: jest.fn() };
  let controller: ModelsController;

  beforeEach(() => {
    createModelUseCase.execute.mockResolvedValue('model-1');
    addModelImageUseCase.execute.mockResolvedValue(undefined);
    controller = new ModelsController(
      {} as never,
      createModelUseCase as never,
      {} as never,
      {} as never,
      addModelImageUseCase as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never
    );
  });

  it('returns the created model id when no files are uploaded', async () => {
    await expect(controller.createModel(undefined, modelDto)).resolves.toEqual({
      id: 'model-1',
    });
    expect(createModelUseCase.execute).toHaveBeenCalledWith(modelDto);
    expect(addModelImageUseCase.execute).not.toHaveBeenCalled();
  });

  it('still attaches files sent with create, then returns the model id', async () => {
    const files = [multerFile('front.jpg'), multerFile('back.jpg')];

    await expect(controller.createModel(files, modelDto)).resolves.toEqual({
      id: 'model-1',
    });
    expect(addModelImageUseCase.execute).toHaveBeenCalledTimes(2);
    expect(addModelImageUseCase.execute).toHaveBeenCalledWith({
      modelId: 'model-1',
      imageFile: {
        path: '/tmp/front.jpg',
        mimetype: 'image/jpeg',
        originalName: 'front.jpg',
        size: 12,
      },
    });
  });

  it('adds a single catalog image to an existing model', async () => {
    await expect(
      controller.addModelImage('model-1', [multerFile('side.jpg')])
    ).resolves.toBeUndefined();
    expect(addModelImageUseCase.execute).toHaveBeenCalledTimes(1);
    expect(addModelImageUseCase.execute).toHaveBeenCalledWith({
      modelId: 'model-1',
      imageFile: {
        path: '/tmp/side.jpg',
        mimetype: 'image/jpeg',
        originalName: 'side.jpg',
        size: 12,
      },
    });
  });

  it('treats a missing add-image file list as empty', async () => {
    await expect(
      controller.addModelImage('model-1', undefined)
    ).resolves.toBeUndefined();
    expect(addModelImageUseCase.execute).not.toHaveBeenCalled();
  });
});
