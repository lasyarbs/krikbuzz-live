import mongoose, { Schema } from 'mongoose';

const TeamSchema = new Schema({ name: { type: String, required: true }, short: { type: String, required: true, uppercase: true }, flag: String }, { _id: false });
const InningsSchema = new Schema({ battingTeam: String, bowlingTeam: String, runs: { type: Number, default: 0 }, wickets: { type: Number, default: 0 }, legalBalls: { type: Number, default: 0 }, extras: { type: Number, default: 0 } }, { _id: false });
const MatchSchema = new Schema({
  matchId: { type: String, required: true, unique: true, index: true },
  teams: { type: [TeamSchema], required: true }, status: { type: String, enum: ['scheduled', 'live', 'innings-break', 'completed'], default: 'scheduled', index: true },
  currentInnings: { type: Number, default: 1, min: 1, max: 2 }, innings: { type: [InningsSchema], default: [] },
  battingTeam: String, bowlingTeam: String, target: Number, lastSequence: { type: Number, default: 0 }, oversLimit: { type: Number, default: 20 },
}, { timestamps: true, optimisticConcurrency: true });
export const MatchModel = mongoose.model('Match', MatchSchema);

const BallEventSchema = new Schema({
  matchId: { type: String, required: true, index: true }, sequence: { type: Number, required: true }, innings: { type: Number, required: true },
  eventType: { type: String, enum: ['ball', 'innings-change'], default: 'ball' },
  over: { type: Number, required: true }, ball: { type: Number, required: true }, runs: { type: Number, required: true, min: 0 },
  extras: { type: Number, default: 0 }, extraType: { type: String, enum: ['none', 'wide', 'no-ball', 'bye', 'leg-bye'], default: 'none' },
  wicket: { type: Boolean, default: false }, wicketType: String, batter: String, bowler: String, commentary: String,
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false });
BallEventSchema.index({ matchId: 1, sequence: 1 }, { unique: true });
export const BallEventModel = mongoose.model('BallEvent', BallEventSchema);

const UserSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 }, email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false }, avatarUrl: String, bio: { type: String, maxlength: 240 }, points: { type: Number, default: 0 }, correctPredictions: { type: Number, default: 0 },
}, { timestamps: true });
export const UserModel = mongoose.model('User', UserSchema);

const PredictionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true }, matchId: { type: String, required: true, index: true },
  type: { type: String, enum: ['winner', 'total-runs', 'player-of-match', 'custom'], required: true }, outcome: { type: Schema.Types.Mixed, required: true }, points: { type: Number, default: 0 }, status: { type: String, enum: ['pending', 'correct', 'incorrect'], default: 'pending' },
}, { timestamps: true });
PredictionSchema.index({ userId: 1, matchId: 1, type: 1 }, { unique: true });
export const PredictionModel = mongoose.model('Prediction', PredictionSchema);

const ChatSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true }, matchId: { type: String, required: true, index: true },
  message: { type: String, required: true, trim: true, maxlength: 500 }, moderationStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
}, { timestamps: true });
export const ChatMessageModel = mongoose.model('ChatMessage', ChatSchema);
