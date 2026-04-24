/**
 * Database seed script for BazikPay
 * Creates sample services for the platform
 * 
 * Usage: node src/seed.js
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const Service = require('./models/Service');
const User = require('./models/User');
const config = require('./config');

const services = [
  {
    name: 'Digicel Top-Up',
    description: 'Prepaid phone credit recharge for Digicel Haiti',
    category: 'telecom',
    feePercentage: 0,
    isActive: true,
    requiredFields: [
      { name: 'phoneNumber', label: 'Phone Number', type: 'phone', required: true },
    ],
    minAmount: 10,
    maxAmount: 5000,
    bazikEndpoint: '/digicel/topup',
    bazikMethod: 'POST',
  },
  {
    name: 'Natcom Top-Up',
    description: 'Prepaid phone credit recharge for Natcom Haiti',
    category: 'telecom',
    feePercentage: 0,
    isActive: true,
    requiredFields: [
      { name: 'phoneNumber', label: 'Phone Number', type: 'phone', required: true },
    ],
    minAmount: 10,
    maxAmount: 5000,
    bazikEndpoint: '/natcom/topup',
    bazikMethod: 'POST',
  },
  {
    name: 'Internet Access',
    description: 'Purchase internet data plans',
    category: 'internet',
    feePercentage: 2,
    isActive: true,
    requiredFields: [
      { name: 'phoneNumber', label: 'Phone Number', type: 'phone', required: true },
      { name: 'planId', label: 'Data Plan', type: 'string', required: true },
    ],
    minAmount: 25,
    maxAmount: 5000,
    bazikEndpoint: '/internet/access',
    bazikMethod: 'POST',
  },
  {
    name: 'Electricity Bill',
    description: 'Pay electricity bills (EDH)',
    category: 'utility',
    feePercentage: 1.5,
    isActive: true,
    requiredFields: [
      { name: 'meterNumber', label: 'Meter Number', type: 'string', required: true },
    ],
    minAmount: 100,
    maxAmount: 50000,
  },
  {
    name: 'Cable TV Subscription',
    description: 'Pay for cable television subscriptions',
    category: 'television',
    feePercentage: 1,
    isActive: true,
    requiredFields: [
      { name: 'accountNumber', label: 'Account Number', type: 'string', required: true },
      { name: 'packageId', label: 'Package', type: 'string', required: true },
    ],
    minAmount: 500,
    maxAmount: 10000,
  },
  {
    name: 'School Tuition',
    description: 'Pay school tuition and fees',
    category: 'other',
    feePercentage: 2,
    isActive: true,
    requiredFields: [
      { name: 'studentId', label: 'Student ID', type: 'string', required: true },
      { name: 'schoolName', label: 'School Name', type: 'string', required: true },
    ],
    minAmount: 500,
    maxAmount: 75000,
  },
];

async function seed() {
  try {
    await mongoose.connect(config.mongoUri);
    console.log('✅ Connected to MongoDB');

    // Clear existing services
    await Service.deleteMany({});
    console.log('🗑️  Cleared existing services');

    // Insert services
    const createdServices = await Service.insertMany(services);
    console.log(`✅ Created ${createdServices.length} services`);

    // Create a test user if in development
    if (config.nodeEnv === 'development') {
      const existingTestUser = await User.findOne({ email: 'test@bazikpay.com' });
      if (!existingTestUser) {
        const testUser = await User.create({
          firstName: 'Test',
          lastName: 'User',
          email: 'test@bazikpay.com',
          phone: '+50937000000',
          password: 'password123',
          balance: 5000,
        });
        console.log(`✅ Created test user: ${testUser.email} (password: password123)`);
      } else {
        console.log('ℹ️  Test user already exists');
      }
    }

    console.log('\n🎉 Seeding complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  }
}

seed();
