const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const Progress = require("../models/Progress");
const User = require("../models/User");
const UserQuizAttempt = require("../models/UserQuizAttempt");
const GameAttempt = require("../models/GameAttempt");

// Helper function to get start of day in UTC
function startOfDay(date) {
    const d = new Date(date);
    d.setUTCHours(0, 0, 0, 0);
    return d;
}

// -----------------------
// Get user progress
// -----------------------
router.get("/:userId", async (req, res) => {
    try {
        let progress = await Progress.findOne({ userId: mongoose.Types.ObjectId(req.params.userId) });

        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        if (!progress) {
            progress = new Progress({
                userId: req.params.userId,
                streaks: 1,
                lastViewed: today,
                lastStreakUpdate: today,
                completedLessons: [],
                badges: [],
                xp: 0
            });
        } else {
            // Initialize streak if 0
            if (!progress.streaks) {
                progress.streaks = 1;
                progress.lastStreakUpdate = today;
            }

            // Use UTC start of day for reliable calculations
            const lastUpdate = startOfDay(progress.lastStreakUpdate || today);

            if (today.getTime() > lastUpdate.getTime()) {
                const diffDays = Math.floor((today - lastUpdate) / (1000 * 60 * 60 * 24));
                if (diffDays === 1) progress.streaks += 1;
                else if (diffDays > 1) progress.streaks = 1;

                progress.lastViewed = now;
                progress.lastStreakUpdate = today;
            }
        }

        await progress.save();
        res.json(progress);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// -----------------------
// Update XP
// -----------------------
router.post("/xp-update", async (req, res) => {
    try {
        const { userId, xp } = req.body;
        const progress = await Progress.findOneAndUpdate(
            { userId },
            { $inc: { xp } },
            { new: true, upsert: true }
        );
        res.json(progress);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// -----------------------
// Streak calculation
// -----------------------
router.post("/streak-check", async (req, res) => {
    try {
        const { userId } = req.body;
        let progress = await Progress.findOne({ userId });

        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        if (!progress) {
            progress = new Progress({
                userId,
                streaks: 1,
                lastViewed: today,
                lastStreakUpdate: today,
                completedLessons: [],
                badges: [],
                xp: 0
            });
        } else {
            const lastUpdate = new Date(progress.lastStreakUpdate);
            const lastUpdateDate = new Date(lastUpdate.getFullYear(), lastUpdate.getMonth(), lastUpdate.getDate());

            if (today.getTime() > lastUpdateDate.getTime()) {
                const diffDays = Math.floor((today - lastUpdateDate) / (1000 * 60 * 60 * 24));
                if (diffDays === 1) progress.streaks += 1;
                else if (diffDays > 1) progress.streaks = 1;

                progress.lastViewed = now;
                progress.lastStreakUpdate = today;
            }
        }

        await progress.save();
        res.json(progress);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// -----------------------
// Quiz attempt submission
// -----------------------
router.post("/quiz-attempt", async (req, res) => {
    try {
        const { userId, lessonId, score } = req.body;
        if (!userId || !lessonId) return res.status(400).json({ error: 'Missing fields' });

        const attempt = await UserQuizAttempt.create({
            user_id: userId,
            lesson_id: lessonId,
            score,
        });

        // Update progress with quiz completion and XP
        let progress = await Progress.findOne({ userId });
        if (!progress) progress = new Progress({ userId, completedLessons: [], badges: [], xp: 0 });

        // Award XP based on score
        const xpEarned = Math.floor(score / 10); // Example: 10 XP per 100 points
        progress.xp += xpEarned;

        // Update streak on quiz completion
        const now = new Date();
        const today = startOfDay(now);
        const lastUpdate = startOfDay(progress.lastStreakUpdate || today);

        if (today.getTime() > lastUpdate.getTime()) {
            const diffDays = Math.floor((today - lastUpdate) / (1000 * 60 * 60 * 24));
            if (diffDays === 1) progress.streaks += 1;
            else if (diffDays > 1) progress.streaks = 1;
            progress.lastStreakUpdate = today;
        }

        await progress.save();

        res.json({ success: true, attempt, xpEarned, progress });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

// -----------------------
// Update lesson progress
// -----------------------
router.post("/lesson-progress", async (req, res) => {
    try {
        const { userId, lessonId, lastPosition, isCompleted } = req.body;
        let progress = await Progress.findOne({ userId });

        if (!progress) progress = new Progress({ userId, completedLessons: [], badges: [], xp: 0 });

        const lessonIndex = progress.completedLessons.findIndex(l => l.lessonId === lessonId);
        if (lessonIndex >= 0) {
            progress.completedLessons[lessonIndex].lastPosition = lastPosition;
            if (isCompleted && !progress.completedLessons[lessonIndex].isCompleted) {
                progress.completedLessons[lessonIndex].isCompleted = true;
                progress.completedLessons[lessonIndex].updatedAt = new Date();
                progress.xp += 10;
            }
        } else {
            progress.completedLessons.push({ lessonId, lastPosition, isCompleted: !!isCompleted, updatedAt: new Date() });
            if (isCompleted) progress.xp += 10;
        }

        // Update streak on lesson completion
        if (isCompleted) {
            const now = new Date();
            const today = startOfDay(now);
            const lastUpdate = startOfDay(progress.lastStreakUpdate || today);

            if (today.getTime() > lastUpdate.getTime()) {
                const diffDays = Math.floor((today - lastUpdate) / (1000 * 60 * 60 * 24));
                if (diffDays === 1) progress.streaks += 1;
                else if (diffDays > 1) progress.streaks = 1;
                progress.lastStreakUpdate = today;
            }
        }

        // Award badges
        if (progress.xp >= 100 && !progress.badges.includes('First Steps')) progress.badges.push('First Steps');
        if (progress.completedLessons.filter(l => l.isCompleted).length >= 5 && !progress.badges.includes('Learner')) progress.badges.push('Learner');

        await progress.save();
        res.json(progress);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// -----------------------
// Leaderboard
// -----------------------
router.get("/leaderboard/top", async (req, res) => {
    try {
        const leaderboard = await User.find({}, "name email xpTotal currentStreakDays longestStreakDays")
            .sort({ xpTotal: -1 })
            .limit(10);
        res.json(leaderboard);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// -----------------------
// Weekly activity
// -----------------------
router.get("/weekly-activity/:userId", async (req, res) => {
    try {
        const userId = req.params.userId;
        const now = new Date();
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        // Lesson progress from Progress model
        const userProgress = await Progress.findOne({ userId });
        let lessonProgress = [];
        if (userProgress && userProgress.completedLessons) {
            lessonProgress = userProgress.completedLessons.filter(
                l => new Date(l.updatedAt || userProgress.updatedAt) >= weekAgo
            );
        }

        // Quiz attempts for the week
        const quizAttempts = await UserQuizAttempt.find({
            user_id: userId,
            createdAt: { $gte: weekAgo }
        });

        // Game attempts for the week
        const gameAttempts = await GameAttempt.find({
            user_id: userId,
            createdAt: { $gte: weekAgo }
        });

        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const weeklyData = days.map(day => ({ day, lessons: 0, quizzes: 0, games: 0 }));

        lessonProgress.forEach(progress => {
            const dayIndex = new Date(progress.updatedAt || now).getDay();
            weeklyData[dayIndex].lessons += 1;
        });
        quizAttempts.forEach(attempt => {
            const dayIndex = attempt.createdAt.getDay();
            weeklyData[dayIndex].quizzes += 1;
        });
        gameAttempts.forEach(attempt => {
            const dayIndex = attempt.createdAt.getDay();
            weeklyData[dayIndex].games += 1;
        });

        res.json(weeklyData);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
