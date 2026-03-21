/**
 * Seed script — inserts 8 dummy users matching the static profiles
 * used in the frontend Match section.
 *
 * Run:  npx ts-node src/scripts/seed.ts
 *
 * Safe to run multiple times — skips any phone that already exists.
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import User from '../models/User.model';

// ── Helpers ────────────────────────────────────────────────────────────────────
const dob = (year: number, month = 6, day = 15): Date =>
  new Date(year, month - 1, day);

const age = (year: number): number => {
  const now = new Date();
  let a = now.getFullYear() - year;
  if (now.getMonth() < 5) a--; // rough correction
  return a;
};

const hoursAgo = (h: number): Date => new Date(Date.now() - h * 3600_000);
const daysAgo  = (d: number): Date => new Date(Date.now() - d * 86400_000);

// Place all seed users within ~30 km of Chandigarh, India
// so they show up in discovery for the +91 test account.
// Coordinates: [longitude, latitude]
const coords: [number, number][] = [
  [76.7794, 30.7333], // Chandigarh center
  [76.8200, 30.7500],
  [76.7400, 30.7100],
  [76.8500, 30.7700],
  [76.7000, 30.7600],
  [76.8100, 30.6900],
  [76.7600, 30.8000],
  [76.7200, 30.7200],
];

// photo() creates an IPhoto-shaped object using the Unsplash URLs
// from the static dummy data. cloudinaryId uses a seed prefix so
// it's easy to identify and won't collide with real uploads.
const photo = (url: string, cloudinaryId: string, isPrimary = false) =>
  ({ url, cloudinaryId, isPrimary });

// ── Seed data — mirrors DUMMY_PROFILES in the frontend ────────────────────────
const seeds = [
  // 1 — Aria
  {
    phone: '+911111111101',
    name: 'Aria',
    dateOfBirth: dob(1998),
    age: age(1998),
    identity: 'Femme' as const,
    pronouns: 'She/Her' as const,
    position: 'Bottom' as const,
    lookingFor: ['Relationship', 'Friends'] as const,
    bio: 'Coffee addict ☕ | Dog mom 🐾 | Amateur chef | Looking for my person to explore the city with.',
    interests: ['Hiking', 'Coffee', 'Music', 'Art', 'Dogs'],
    height: "5'6\"",
    ethnicity: 'Mixed',
    hasPlace: true,
    isOnline: true,
    profileViews: 142,
    photos: [
      photo('https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=500', 'seed/aria_1', true),
      photo('https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=500', 'seed/aria_2'),
      photo('https://images.unsplash.com/photo-1502720705749-871143f0e671?w=500', 'seed/aria_3'),
    ],
    coordinates: coords[0],
    city: 'Chandigarh',
    country: 'India',
  },

  // 2 — Maya
  {
    phone: '+911111111102',
    name: 'Maya',
    dateOfBirth: dob(2000),
    age: age(2000),
    identity: 'Soft Butch' as const,
    pronouns: 'She/They' as const,
    position: 'Vers' as const,
    lookingFor: ['Casual', 'Open to anything'] as const,
    bio: 'Virgo 🌿 | Bookworm | Tattoo collector | Night owl who loves live music.',
    interests: ['Reading', 'Tattoos', 'Live Music', 'Photography'],
    height: "5'4\"",
    ethnicity: 'Latina',
    hasPlace: false,
    isOnline: true,
    profileViews: 89,
    photos: [
      photo('https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=500', 'seed/maya_1', true),
      photo('https://images.unsplash.com/photo-1554151228-14d9def656e4?w=500', 'seed/maya_2'),
    ],
    coordinates: coords[1],
    city: 'Mohali',
    country: 'India',
  },

  // 3 — Jade
  {
    phone: '+911111111103',
    name: 'Jade',
    dateOfBirth: dob(1995),
    age: age(1995),
    identity: 'Butch' as const,
    pronouns: 'She/Her' as const,
    position: 'Top' as const,
    lookingFor: ['Relationship'] as const,
    bio: "Carpenter by day, DJ by night 🎧 | Adopt don't shop | Looking for something real.",
    interests: ['DJing', 'Woodworking', 'Animals', 'Travel'],
    height: "5'8\"",
    ethnicity: 'Black',
    hasPlace: true,
    isOnline: false,
    lastSeen: hoursAgo(2),
    profileViews: 210,
    photos: [
      photo('https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?w=500', 'seed/jade_1', true),
      photo('https://images.unsplash.com/photo-1521931961826-fe48677230a5?w=500', 'seed/jade_2'),
    ],
    coordinates: coords[2],
    city: 'Panchkula',
    country: 'India',
  },

  // 4 — Zoe
  {
    phone: '+911111111104',
    name: 'Zoe',
    dateOfBirth: dob(2002),
    age: age(2002),
    identity: 'Stem' as const,
    pronouns: 'She/Her' as const,
    position: 'Vers' as const,
    lookingFor: ['Friends', 'Casual'] as const,
    bio: 'Med student surviving on iced coffee & love 🏥 | Salsa dancer on weekends 💃',
    interests: ['Medicine', 'Dancing', 'Cooking', 'Yoga'],
    height: "5'3\"",
    ethnicity: 'Asian',
    hasPlace: false,
    isOnline: true,
    profileViews: 67,
    photos: [
      photo('https://images.unsplash.com/photo-1499952127939-9bbf5af6c51c?w=500', 'seed/zoe_1', true),
      photo('https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500', 'seed/zoe_2'),
    ],
    coordinates: coords[3],
    city: 'Chandigarh',
    country: 'India',
  },

  // 5 — Riley
  {
    phone: '+911111111105',
    name: 'Riley',
    dateOfBirth: dob(1993),
    age: age(1993),
    identity: 'Chapstick' as const,
    pronouns: 'They/Them' as const,
    position: 'Stone' as const,
    lookingFor: ['Relationship', 'Friends'] as const,
    bio: "Architect | Plant parent to 47 plants 🌿 | Hiking enthusiast | Weekend farmer's market regular.",
    interests: ['Architecture', 'Plants', 'Hiking', 'Markets'],
    height: "5'7\"",
    ethnicity: 'White',
    hasPlace: true,
    isOnline: false,
    lastSeen: hoursAgo(5),
    profileViews: 134,
    photos: [
      photo('https://images.unsplash.com/photo-1509967419530-da38b4704bc6?w=500', 'seed/riley_1', true),
    ],
    coordinates: coords[4],
    city: 'Ropar',
    country: 'India',
  },

  // 6 — Nadia
  {
    phone: '+911111111106',
    name: 'Nadia',
    dateOfBirth: dob(1997),
    age: age(1997),
    identity: 'Femme' as const,
    pronouns: 'She/Her' as const,
    position: 'Bottom' as const,
    lookingFor: ['Relationship'] as const,
    bio: 'Chef 👩‍🍳 | Wine lover 🍷 | Traveling foodie | Creating love stories one meal at a time.',
    interests: ['Cooking', 'Wine', 'Travel', 'Food'],
    height: "5'5\"",
    ethnicity: 'Middle Eastern',
    hasPlace: true,
    isOnline: true,
    profileViews: 298,
    photos: [
      photo('https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=500', 'seed/nadia_1', true),
      photo('https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500', 'seed/nadia_2'),
    ],
    coordinates: coords[5],
    city: 'Ludhiana',
    country: 'India',
  },

  // 7 — Sam
  {
    phone: '+911111111107',
    name: 'Sam',
    dateOfBirth: dob(1999),
    age: age(1999),
    identity: 'Andro' as const,
    pronouns: 'She/They' as const,
    position: 'Vers' as const,
    lookingFor: ['Open to anything'] as const,
    bio: 'Software engineer by day, band practice by night 🎸 | Rescue dog mom | She/They.',
    interests: ['Coding', 'Music', 'Dogs', 'Gaming'],
    height: "5'6\"",
    ethnicity: 'White',
    hasPlace: false,
    isOnline: false,
    lastSeen: daysAgo(1),
    profileViews: 44,
    photos: [
      photo('https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=500', 'seed/sam_1', true),
    ],
    coordinates: coords[6],
    city: 'Ambala',
    country: 'India',
  },

  // 8 — Luna
  {
    phone: '+911111111108',
    name: 'Luna',
    dateOfBirth: dob(2001),
    age: age(2001),
    identity: 'Femme' as const,
    pronouns: 'She/Her' as const,
    position: 'Bottom' as const,
    lookingFor: ['Casual', 'Relationship'] as const,
    bio: 'Astrology enthusiast ♓ | Vintage fashion 👗 | Manifestation queen | Leo rising energy only ✨',
    interests: ['Astrology', 'Fashion', 'Crystals', 'Meditation'],
    height: "5'4\"",
    ethnicity: 'Latina',
    hasPlace: true,
    isOnline: true,
    profileViews: 183,
    photos: [
      photo('https://images.unsplash.com/photo-1524638431109-93d95c968f03?w=500', 'seed/luna_1', true),
      photo('https://images.unsplash.com/photo-1479936343636-73cdc5aae0c3?w=500', 'seed/luna_2'),
    ],
    coordinates: coords[7],
    city: 'Chandigarh',
    country: 'India',
  },
];

// ── Main ───────────────────────────────────────────────────────────────────────
async function main() {
  await mongoose.connect(process.env.MONGO_URI!);
  console.log('✅ Connected to MongoDB');

  let inserted = 0;
  let skipped  = 0;

  for (const s of seeds) {
    const exists = await User.exists({ phone: s.phone });
    if (exists) {
      console.log(`⏭  Skipped  ${s.name} (${s.phone}) — already exists`);
      skipped++;
      continue;
    }

    await User.create({
      phone:         s.phone,
      phoneVerified: true,
      isDeleted:     false,
      setupStep:     6,
      setupComplete: true,

      photos:    s.photos,
      name:      s.name,
      dateOfBirth: s.dateOfBirth,
      age:       s.age,
      height:    s.height,
      ethnicity: s.ethnicity,

      identity:   s.identity,
      pronouns:   s.pronouns,
      position:   s.position,

      bio:        s.bio,
      interests:  s.interests,
      lookingFor: s.lookingFor,

      location: {
        type: 'Point',
        coordinates: s.coordinates,
      },
      city:    s.city,
      country: s.country,

      showDistance: true,
      isInvisible:  false,
      hasPlace:     s.hasPlace,
      profileViews: s.profileViews,
      isOnline:     s.isOnline,
      lastSeen:     s.lastSeen ?? undefined,
    });

    console.log(`✅ Inserted ${s.name} (${s.phone})`);
    inserted++;
  }

  console.log(`\nDone — ${inserted} inserted, ${skipped} skipped.`);
  await mongoose.disconnect();
}

main().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
