/**
 * Creates a demo user with sample applications.
 *   npm run seed   ->  login: demo@jobtrack.dev / demo1234
 */
import mongoose from 'mongoose';
import { loadConfig } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { Application } from '../src/models/Application.js';

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (n) => new Date(Date.now() + n * DAY);

const config = loadConfig();
await mongoose.connect(config.mongoUri);

await User.deleteOne({ email: 'demo@jobtrack.dev' });
const user = await User.create({ name: 'Demo User', email: 'demo@jobtrack.dev', password: 'demo1234' });
await Application.deleteMany({ user: user._id });

await Application.insertMany(
  [
    { company: 'Frigga Cloud Labs', role: 'MERN Stack Developer', status: 'interview', location: 'Remote', appliedDate: daysFromNow(-6), followUpDate: daysFromNow(2), notes: 'Technical assessment in progress.' },
    { company: 'Infosys', role: 'Systems Engineer', status: 'applied', location: 'Pune', appliedDate: daysFromNow(-10), followUpDate: daysFromNow(4) },
    { company: 'Zoho', role: 'Member Technical Staff', status: 'applied', location: 'Chennai', appliedDate: daysFromNow(-3) },
    { company: 'Razorpay', role: 'Frontend Engineer', status: 'wishlist', location: 'Bengaluru', jobUrl: 'https://razorpay.com/jobs/' },
    { company: 'Freshworks', role: 'Software Engineer I', status: 'rejected', location: 'Chennai', appliedDate: daysFromNow(-30) },
    { company: 'Persistent Systems', role: 'Associate Engineer', status: 'offer', location: 'Pune', salary: '6.5 LPA', appliedDate: daysFromNow(-25) },
    { company: 'TCS', role: 'Developer', status: 'applied', location: 'Mumbai', appliedDate: daysFromNow(-1), followUpDate: daysFromNow(6) },
  ].map((a) => ({ ...a, user: user._id }))
);

console.log('Seeded demo user: demo@jobtrack.dev / demo1234');
await mongoose.disconnect();
