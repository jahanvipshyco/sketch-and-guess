import mongoose from 'mongoose';
const GameHistorySchema = new mongoose.Schema({
  roomCode: { type: String, required: true, index: true },
  winner: String,
  players: [{ name: String, score: Number }],
  rounds: Number,
  category: String,
  completedAt: { type: Date, default: Date.now }
});
export default mongoose.model('GameHistory', GameHistorySchema);