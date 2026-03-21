import { Schema, model, Document, Types } from 'mongoose';

// ── Enums — single source of truth, reused in validation too ─────────────────
export const IDENTITY_OPTIONS   = ['Femme', 'Soft Butch', 'Butch', 'Stem', 'Chapstick', 'Andro', 'Questioning', 'Other'] as const;
export const PRONOUNS_OPTIONS   = ['She/Her', 'They/Them', 'She/They', 'Ze/Zir', 'Any'] as const;
export const POSITION_OPTIONS   = ['Top', 'Bottom', 'Vers', 'Stone', 'Soft Stone'] as const;
export const LOOKING_FOR_OPTIONS = ['Relationship', 'Casual', 'Friends', 'Open to anything'] as const;

export type Identity   = typeof IDENTITY_OPTIONS[number];
export type Pronouns   = typeof PRONOUNS_OPTIONS[number];
export type Position   = typeof POSITION_OPTIONS[number];
export type LookingFor = typeof LOOKING_FOR_OPTIONS[number];

// ── Sub-document types ────────────────────────────────────────────────────────
export interface IPhoto {
  url: string;
  cloudinaryId: string;
  isPrimary: boolean;
}

// ── Main interface — grows with each step ─────────────────────────────────────
export interface IUser extends Document {
  _id: Types.ObjectId;

  // Auth (Step 1.2)
  phone: string;
  phoneVerified: boolean;
  isDeleted: boolean;
  setupStep: number;      // 0=registered | 1=photos | 2=basic | 3=identity | 4=bio | 5=lookingFor | 6=location+done
  setupComplete: boolean;

  // Photos (Step 1.3)
  photos: IPhoto[];

  // Basic Info (Step 1.4)
  name?: string;
  dateOfBirth?: Date;
  age?: number;
  height?: string;
  ethnicity?: string;

  // Identity (Step 1.4)
  identity?: Identity;
  pronouns?: Pronouns;
  position?: Position;

  // Bio (Step 1.4)
  bio?: string;
  interests?: string[];

  // Looking For (Step 1.4)
  lookingFor?: LookingFor[];

  // Location (Step 1.5)
  location?: {
    type: 'Point';
    coordinates: [number, number]; // [lng, lat]
  };
  city?: string;
  country?: string;

  // Settings (Step 2.1)
  showDistance: boolean;
  isInvisible: boolean;
  hasPlace: boolean;

  // Stats (Step 2.1)
  profileViews: number;

  // Safety (Step 3.4)
  blockedUsers: Types.ObjectId[];

  // Presence (populated by Socket.io in Part 4)
  isOnline: boolean;
  lastSeen?: Date;

  createdAt: Date;
  updatedAt: Date;
}

// ── Sub-schemas ───────────────────────────────────────────────────────────────
const PhotoSchema = new Schema<IPhoto>(
  {
    url:          { type: String, required: true },
    cloudinaryId: { type: String, required: true },
    isPrimary:    { type: Boolean, default: false },
  },
  { _id: false },
);

// ── Main schema ───────────────────────────────────────────────────────────────
const UserSchema = new Schema<IUser>(
  {
    // Auth
    phone:         { type: String, required: true, unique: true, trim: true, match: [/^\+\d{10,15}$/, 'Phone must include country code (e.g. +919855047862).'] },
    phoneVerified: { type: Boolean, default: false },
    isDeleted:     { type: Boolean, default: false },
    setupStep:     { type: Number, default: 0 },
    setupComplete: { type: Boolean, default: false },

    // Photos (Step 1.3)
    photos: { type: [PhotoSchema], default: [] },

    // Basic Info (Step 1.4)
    name:        { type: String, trim: true },
    dateOfBirth: { type: Date },
    age:         { type: Number },
    height:      { type: String, trim: true },
    ethnicity:   { type: String, trim: true },

    // Identity (Step 1.4)
    identity: { type: String, enum: IDENTITY_OPTIONS },
    pronouns: { type: String, enum: PRONOUNS_OPTIONS },
    position: { type: String, enum: POSITION_OPTIONS },

    // Bio (Step 1.4)
    bio:       { type: String, trim: true, default: '' },
    interests: { type: [String], default: [] },

    // Looking For (Step 1.4)
    lookingFor: { type: [String], enum: LOOKING_FOR_OPTIONS, default: [] },

    // Location (Step 1.5) — Mixed prevents Mongoose from auto-initialising coordinates: []
    location: { type: Schema.Types.Mixed },
    city:    { type: String, trim: true },
    country: { type: String, trim: true },

    // Settings (Step 2.1)
    showDistance: { type: Boolean, default: true },
    isInvisible:  { type: Boolean, default: false },
    hasPlace:     { type: Boolean, default: false },

    // Stats (Step 2.1)
    profileViews: { type: Number, default: 0 },

    // Safety (Step 3.4)
    blockedUsers: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },

    // Presence (Step 4)
    isOnline: { type: Boolean, default: false },
    lastSeen: { type: Date },
  },
  { timestamps: true },
);

UserSchema.index({ location: '2dsphere' }, { sparse: true });

export default model<IUser>('User', UserSchema);
