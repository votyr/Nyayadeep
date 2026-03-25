const mongoose = require('mongoose');
const { Schema } = mongoose;

const UserProgressSchema = new Schema({
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    lesson_id: { type: String, required: true }, // <-- “lesson1”
    lastPosition: { type: String, default: "" },
    isCompleted: { type: Boolean, default: false },
    xp_earned: { type: Number, default: 0 }
});

module.exports = mongoose.model('UserProgress', UserProgressSchema);
