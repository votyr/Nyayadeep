import React, { useEffect, useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import ProgressTracker from "../components/ProgressTracker";
import Leaderboard from "../components/Leaderboard";
import ContinueLearning from "../components/ContinueLearning";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
function Dashboard() {
    const userId = localStorage.getItem('userId'); // Assuming userId is stored in localStorage
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [quizProgress, setQuizProgress] = useState({});
    const [quizLoading, setQuizLoading] = useState(true);
    const navigate = useNavigate();
    const location = useLocation();
    const host = import.meta.env.VITE_API_URL || import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

    useEffect(() => {
        if (userId) {
            fetchStats();
            fetchQuizProgress();
        }
    }, [userId]);

    // Refresh data when navigating back to dashboard
    useEffect(() => {
        if (userId && location.pathname === '/dashboard') {
            fetchStats();
            fetchQuizProgress();
        }
    }, [location.pathname, userId]);

    const fetchQuizProgress = async () => {
        setQuizLoading(true);
        try {
            // Try common endpoint patterns. Backend currently exposes POST /api/quizProgress/update; try GET variants.
            let res;
            try {
                res = await axios.get(`${host}/api/quizProgress/user/${userId}`);
            } catch (e1) {
                try {
                    res = await axios.get(`${host}/api/quizProgress`, { params: { userId } });
                } catch (e2) {
                    console.error('Quiz progress endpoints failed:', e1, e2);
                    setQuizProgress({});
                    setQuizLoading(false);
                    return;
                }
            }

            const data = res?.data;
            // Normalize to array of progress entries
            let entries = [];
            if (Array.isArray(data)) entries = data;
            else if (Array.isArray(data.progress)) entries = data.progress;
            else if (Array.isArray(data.data)) entries = data.data;
            else if (Array.isArray(data.entries)) entries = data.entries;
            else if (data && typeof data === 'object') {
                // maybe single record
                entries = data.progress ? data.progress : [];
            }

            const map = {};
            // entries expected to contain objects with lesson_id (e.g., 'lesson1')
            entries.forEach((p) => {
                if (p?.lesson_id) map[p.lesson_id] = true;
            });
            setQuizProgress(map);
        } catch (error) {
            console.error('Error fetching quiz progress:', error);
            setQuizProgress({});
        } finally {
            setQuizLoading(false);
        }
    };

    const fetchStats = async () => {
        try {
            // Update streak on dashboard view
            await axios.post(`${host}/api/progress/streak-check`, { userId });

            const progressRes = await axios.get(`${host}/api/progress/${userId}`);
            const progress = progressRes.data;

            // Fetch weekly activity data
            const weeklyActivityRes = await axios.get(`${host}/api/progress/weekly-activity/${userId}`);
            const weeklyActivity = weeklyActivityRes.data;

            const statsData = {
                xpOverTime: [
                    { date: '2024-01-01', xp: 0 },
                    { date: '2024-01-02', xp: 50 },
                    { date: '2024-01-03', xp: 120 },
                    { date: '2024-01-04', xp: 200 },
                    { date: '2024-01-05', xp: progress.xp || 280 },
                ],
                lessonCompletion: [
                    { name: 'Completed', value: progress.completedLessons?.length || 0, color: '#10B981' },
                    { name: 'In Progress', value: 5, color: '#F59E0B' },
                    { name: 'Not Started', value: 10, color: '#EF4444' },
                ],
                weeklyActivity: weeklyActivity,
                streaks: progress.streaks || 0
            };
            setStats(statsData);
            setLoading(false);
        } catch (error) {
            console.error('Error fetching stats:', error);
            setLoading(false);
        }
    };

    if (!userId) {
        return (
            <div className="container mx-auto p-6">
                <p>Please log in to view your dashboard.</p>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="container mx-auto p-6">
                <div className="flex justify-center items-center h-64">
                    <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="container mx-auto p-6">
            <h2 className="text-3xl font-bold mb-6 text-primary">Welcome to your Dashboard</h2>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                <div onClick={() => navigate("/lessons")} className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-4 rounded-lg shadow-md hover:shadow-lg transition-shadow cursor-pointer">
                    <h3 className="font-semibold mb-2">📚 Continue Lesson</h3>
                    <p className="text-sm">Pick up where you left off</p>
                </div>
                <div onClick={() => navigate("/lessons")} className="bg-gradient-to-r from-green-500 to-green-600 text-white p-4 rounded-lg shadow-md hover:shadow-lg transition-shadow cursor-pointer">
                    <h3 className="font-semibold mb-2">🧠 Take Quiz</h3>
                    <p className="text-sm">Test your knowledge</p>
                </div>
                <div
                    onClick={() => navigate("/games")}
                    className="bg-gradient-to-r from-purple-500 to-purple-600 text-white p-4 rounded-lg shadow-md hover:shadow-lg transition-shadow cursor-pointer"
                >
                    <h3 className="font-semibold mb-2">🎮 Play Game</h3>
                    <p className="text-sm">Have fun while learning</p>
                </div>
                <div onClick={() => navigate("/ebooks")} className="bg-gradient-to-r from-yellow-500 to-yellow-600 text-white p-4 rounded-lg shadow-md hover:shadow-lg transition-shadow cursor-pointer">
                    <h3 className="font-semibold mb-2">📖 Read E-Book</h3>
                    <p className="text-sm">Explore detailed content</p>
                </div>
            </div>

            {/* Pending Quizzes */}
            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md mb-8">
                <h3 className="text-xl font-bold mb-4 text-primary">📝 Pending Quizzes</h3>
                <p className="text-sm mb-4">Shows five lesson quizzes (from Citizens) — 100% if submitted, 0% if not.</p>

                {quizLoading ? (
                    <div className="flex items-center">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mr-2"></div>
                        <span>Loading quiz progress...</span>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {[
                            { key: 'lesson1', title: 'Rights' },
                            { key: 'lesson2', title: 'Schedules' },
                            { key: 'lesson3', title: 'Duties' },
                            { key: 'lesson4', title: 'DPSP' },
                            { key: 'lesson5', title: 'Amendments' },
                        ].map((unit) => (
                            <div
                                key={unit.key}
                                onClick={() => navigate(`/lessons/${unit.key}`)}
                                className="flex items-center justify-between p-3 border rounded cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                            >
                                <div>
                                    <div className="font-semibold">{unit.title}</div>
                                    <div className="text-xs text-gray-500">Unit: {unit.key}</div>
                                </div>
                                <div className="text-lg font-bold text-primary">
                                    {quizProgress[unit.key] ? '100%' : '0%'}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* XP Progress Chart */}
                <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                    <h3 className="text-xl font-bold mb-4 text-primary">📈 XP Progress Over Time</h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={stats?.xpOverTime}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            <Line type="monotone" dataKey="xp" stroke="#3B82F6" strokeWidth={2} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>

                {/* Lesson Completion Pie Chart */}
                <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                    <h3 className="text-xl font-bold mb-4 text-primary">📊 Lesson Completion Status</h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                            <Pie
                                data={stats?.lessonCompletion}
                                cx="50%"
                                cy="50%"
                                labelLine={false}
                                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                outerRadius={80}
                                fill="#8884d8"
                                dataKey="value"
                            >
                                {stats?.lessonCompletion.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                            </Pie>
                            <Tooltip />
                        </PieChart>
                    </ResponsiveContainer>
                </div>

                {/* Weekly Activity Bar Chart */}
                <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md lg:col-span-2">
                    <h3 className="text-xl font-bold mb-4 text-primary">📅 Weekly Activity</h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={stats?.weeklyActivity}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="day" />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            <Bar dataKey="lessons" fill="#10B981" name="Lessons" />
                            <Bar dataKey="quizzes" fill="#F59E0B" name="Quizzes" />
                            <Bar dataKey="games" fill="#8B5CF6" name="Games" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* User Stats Overview */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md text-center">
                    <h4 className="text-lg font-semibold text-primary mb-2">Total XP</h4>
                    <p className="text-2xl font-bold">{stats?.xpOverTime?.[stats.xpOverTime.length - 1]?.xp || 0}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md text-center">
                    <h4 className="text-lg font-semibold text-primary mb-2">Lessons Completed</h4>
                    <p className="text-2xl font-bold">{stats?.lessonCompletion?.[0]?.value || 0}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md text-center">
                    <h4 className="text-lg font-semibold text-primary mb-2">Quizzes Passed</h4>
                    <p className="text-2xl font-bold">{Object.values(quizProgress).filter(Boolean).length}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md text-center">
                    <h4 className="text-lg font-semibold text-primary mb-2">Current Streak</h4>
                    <p className="text-2xl font-bold">{stats?.streaks || 0} days</p>
                </div>
            </div>

            {/* Recent Achievements */}
            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md mb-8">
                <h3 className="text-xl font-bold mb-4 text-primary">🏆 Recent Achievements</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center p-4 border rounded-lg">
                        <div className="text-3xl mb-2">🎯</div>
                        <h4 className="font-semibold">First Quiz</h4>
                        <p className="text-sm text-gray-600">Completed your first quiz</p>
                    </div>
                    <div className="text-center p-4 border rounded-lg">
                        <div className="text-3xl mb-2">📚</div>
                        <h4 className="font-semibold">Lesson Master</h4>
                        <p className="text-sm text-gray-600">Completed 5 lessons</p>
                    </div>
                    <div className="text-center p-4 border rounded-lg">
                        <div className="text-3xl mb-2">🔥</div>
                        <h4 className="font-semibold">Streak Champion</h4>
                        <p className="text-sm text-gray-600">7 day learning streak</p>
                    </div>
                </div>
            </div>

            {/* Existing Components */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <ProgressTracker userId={userId} />
                <Leaderboard />
                <ContinueLearning userId={userId} />
            </div>
        </div>
    );
};

export default Dashboard;
