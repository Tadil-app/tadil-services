import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { Client as MinioClient } from 'minio';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CUSTOMER_PHONE = '0599000101';
const TAILOR_PHONE = '0599000102';
const COURIER_PHONE = '0599000103';
const WAITLIST_PHONE = '0599000199';
const MODEL_ID = '44444444-4444-4444-8444-444444444441';
const MODEL_IMAGE_ID = '44444444-4444-4444-8444-444444444442';
const SECTION_ID = '44444444-4444-4444-8444-444444444443';
const ALTERATION_ID = '44444444-4444-4444-8444-444444444444';
const TAILOR_ADDRESS_ID = '22222222-2222-4222-8222-222222222201';
const COURIER_ADDRESS_ID = '33333333-3333-4333-8333-333333333301';

const prisma = new PrismaClient();

function riyadhAddress(id, userId) {
  return {
    id,
    userId,
    cityId: 3,
    cityNameAr: 'الرياض',
    cityNameEn: 'Riyadh',
    cityNameBn: 'রিয়াদ',
    cityNameHi: 'रियाद',
    cityNameUr: 'الریاض',
    street: 'Workshop St',
    streetEn: 'Workshop St',
    latitude: 24.7136,
    longitude: 46.6753,
  };
}

function approvalToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is required to seed tailor and courier login approvals');
  }
  return jwt.sign(
    { sub: user.id, phone: user.phone, role: user.role },
    secret,
    { expiresIn: '30d' }
  );
}

async function upsertUser({ phone, firstName, lastName, role }) {
  return prisma.user.upsert({
    where: { phone },
    update: {
      firstName,
      lastName,
      role,
      loginToken: null,
      loginRequestStatus: null,
      sessionsValidAfter: null,
      walletBalance: 0,
    },
    create: {
      phone,
      firstName,
      lastName,
      role,
    },
  });
}

async function approveWorkerLogin(user) {
  return prisma.user.update({
    where: { id: user.id },
    data: {
      loginToken: approvalToken(user),
      loginRequestStatus: 'APPROVED',
    },
  });
}

async function main() {
  const city = await prisma.city.findUnique({ where: { id: 3 } });
  if (!city) {
    throw new Error('Cities are not seeded. Run npm run db-seed against the functional-test database first.');
  }

  const customer = await upsertUser({
    phone: CUSTOMER_PHONE,
    firstName: 'Fixture',
    lastName: 'Customer',
    role: 'customer',
  });
  const tailor = await approveWorkerLogin(
    await upsertUser({
      phone: TAILOR_PHONE,
      firstName: 'Fixture',
      lastName: 'Tailor',
      role: 'tailor',
    })
  );
  const courier = await approveWorkerLogin(
    await upsertUser({
      phone: COURIER_PHONE,
      firstName: 'Fixture',
      lastName: 'Courier',
      role: 'courier',
    })
  );

  const fixtureUserIds = [customer.id, tailor.id, courier.id];
  const leftoverSignups = await prisma.user.findMany({
    where: {
      phone: { startsWith: '0599' },
      id: { notIn: fixtureUserIds },
    },
    select: { id: true },
  });
  const cleanupIds = [...fixtureUserIds, ...leftoverSignups.map((user) => user.id)];

  await prisma.order.deleteMany({
    where: {
      OR: [
        { customerId: { in: cleanupIds } },
        { assignedTailorId: { in: cleanupIds } },
        { assignedCourierId: { in: cleanupIds } },
        { assignedReturnCourierId: { in: cleanupIds } },
      ],
    },
  });
  await prisma.payoutRequest.deleteMany({ where: { userId: { in: cleanupIds } } });
  await prisma.transaction.deleteMany({ where: { userId: { in: cleanupIds } } });
  await prisma.deviceToken.deleteMany({ where: { userId: { in: cleanupIds } } });
  await prisma.address.deleteMany({ where: { userId: customer.id } });
  await prisma.serviceWaitlistEntry.deleteMany({
    where: { phone: WAITLIST_PHONE },
  });
  if (leftoverSignups.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: leftoverSignups.map((user) => user.id) } },
    });
  }

  await prisma.address.upsert({
    where: { id: TAILOR_ADDRESS_ID },
    update: riyadhAddress(TAILOR_ADDRESS_ID, tailor.id),
    create: riyadhAddress(TAILOR_ADDRESS_ID, tailor.id),
  });
  await prisma.address.upsert({
    where: { id: COURIER_ADDRESS_ID },
    update: riyadhAddress(COURIER_ADDRESS_ID, courier.id),
    create: riyadhAddress(COURIER_ADDRESS_ID, courier.id),
  });

  await prisma.model.upsert({
    where: { id: MODEL_ID },
    update: {
      englishName: 'Functional Test Shirt',
      arabicName: 'قميص اختبار',
      urduName: 'ٹیسٹ قمیض',
      hindiName: 'टेस्ट शर्ट',
      bengaliName: 'টেস্ট শার্ট',
      category: 'men',
    },
    create: {
      id: MODEL_ID,
      englishName: 'Functional Test Shirt',
      arabicName: 'قميص اختبار',
      urduName: 'ٹیسٹ قمیض',
      hindiName: 'टेस्ट शर्ट',
      bengaliName: 'টেস্ট শার্ট',
      category: 'men',
    },
  });
  await prisma.modelImage.upsert({
    where: { id: MODEL_IMAGE_ID },
    update: { fileId: 'functional-test-shirt.png', modelId: MODEL_ID },
    create: {
      id: MODEL_IMAGE_ID,
      fileId: 'functional-test-shirt.png',
      modelId: MODEL_ID,
    },
  });
  await prisma.section.upsert({
    where: { id: SECTION_ID },
    update: {
      englishName: 'Hem',
      arabicName: 'الحاشية',
      urduName: 'ہیم',
      hindiName: 'हेम',
      bengaliName: 'হেম',
      coordinates: [{ x: 10, y: 12 }],
      modelImageId: MODEL_IMAGE_ID,
    },
    create: {
      id: SECTION_ID,
      englishName: 'Hem',
      arabicName: 'الحاشية',
      urduName: 'ہیم',
      hindiName: 'हेम',
      bengaliName: 'হেম',
      coordinates: [{ x: 10, y: 12 }],
      modelImageId: MODEL_IMAGE_ID,
    },
  });
  await prisma.alteration.upsert({
    where: { id: ALTERATION_ID },
    update: {
      englishName: 'Functional Hem',
      arabicName: 'تقصير تجريبي',
      urduName: 'فنکشنل ہیم',
      hindiName: 'फंक्शनल हेम',
      bengaliName: 'ফাংশনাল হেম',
      price: 50,
    },
    create: {
      id: ALTERATION_ID,
      englishName: 'Functional Hem',
      arabicName: 'تقصير تجريبي',
      urduName: 'فنکشنل ہیم',
      hindiName: 'फंक्शनल हेम',
      bengaliName: 'ফাংশনাল হেম',
      price: 50,
    },
  });
  await prisma.alteration.update({
    where: { id: ALTERATION_ID },
    data: { sections: { set: [{ id: SECTION_ID }] } },
  });

  await prisma.platformSettings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });

  const minio = new MinioClient({
    endPoint: process.env.MINIO_ENDPOINT || 'localhost',
    port: Number(process.env.MINIO_PORT || 9002),
    useSSL: process.env.MINIO_USE_SSL === 'true',
    accessKey: process.env.MINIO_ACCESS_KEY || 'tadil',
    secretKey: process.env.MINIO_SECRET_KEY || 'TadilMinio!',
  });
  const bucket = process.env.MINIO_BUCKET || 'tadil';
  if (!(await minio.bucketExists(bucket))) {
    await minio.makeBucket(bucket);
  }
  const catalogImage = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../postman/fixtures/pixel.png')
  );
  await minio.putObject(bucket, 'functional-test-shirt.png', catalogImage, catalogImage.length, {
    'Content-Type': 'image/png',
  });

  console.log('[functional-seed] fixtures ready');
}

main()
  .catch((error) => {
    console.error('[functional-seed] failed', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
