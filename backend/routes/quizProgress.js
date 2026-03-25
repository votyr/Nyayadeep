const express = require('express');
const router = express.Router();
const UserQuizAttempt = require('../models/UserQuizAttempt');

// GET /api/quizProgress/user/:userId - Fetch quiz progress from UserQuizAttempt
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId) return res.status(400).json({ success: false, message: 'Missing userId' });

    const attempts = await UserQuizAttempt.find({ user_id: userId });

    // Map attempts to frontend-friendly structure
    const mapped = attempts.map((attempt) => ({
      lesson_id: attempt.lesson_id,
      completed: true, // If there's an attempt, consider it completed
      xp_earned: Math.floor(attempt.score / 10), // Same XP calculation as in progress.js
      createdAt: attempt.createdAt,
      updatedAt: attempt.updatedAt,
    }));

    res.status(200).json(mapped);
  } catch (error) {
    console.error('❌ Error fetching user quiz progress:', error);
    res.status(500).json({ success: false, message: 'Error fetching progress' });
  }
});

module.exports = router;
