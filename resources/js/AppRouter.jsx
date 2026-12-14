import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import useAuthStore from './store/authStore';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import NewProject from './pages/NewProject';
import EditProject from './pages/EditProject';
import ProjectReview from './pages/ProjectReview';
import Upcoming from './pages/Upcoming';
import Achievements from './pages/Achievements';
import ProjectDetail from './pages/ProjectDetail';
import GoalDetail from './pages/GoalDetail';
import Settings from './pages/Settings';
import AcceptInvite from './pages/AcceptInvite';
import ProtectedRoute from './components/ProtectedRoute';
import ToastContainer from './components/ToastContainer';
import ConfirmDialog from './components/ConfirmDialog';

function Protected({ children }) {
    return <ProtectedRoute>{children}</ProtectedRoute>;
}

function AppRoutes() {
    const init = useAuthStore((s) => s.init);

    useEffect(() => {
        init();
    }, []);

    return (
        <Routes>
            <Route path="/login"        element={<Login />} />
            <Route path="/register"     element={<Register />} />
            <Route path="/"             element={<Protected><Dashboard /></Protected>} />
            <Route path="/projects"     element={<Protected><Projects /></Protected>} />
            <Route path="/upcoming"     element={<Protected><Upcoming /></Protected>} />
            <Route path="/achievements" element={<Protected><Achievements /></Protected>} />
            <Route path="/projects/new" element={<Protected><NewProject /></Protected>} />
            <Route path="/projects/:id/edit" element={<Protected><EditProject /></Protected>} />
            <Route path="/projects/:id/review" element={<Protected><ProjectReview /></Protected>} />
            <Route path="/projects/:id" element={<Protected><ProjectDetail /></Protected>} />
            <Route path="/goals/:id"    element={<Protected><GoalDetail /></Protected>} />
            <Route path="/settings/:tab?" element={<Protected><Settings /></Protected>} />
            <Route path="/invite/:token" element={<AcceptInvite />} />
            <Route path="*"             element={<Navigate to="/" replace />} />
        </Routes>
    );
}

export default function App() {
    return (
        <BrowserRouter>
            <AppRoutes />
            <ToastContainer />
            <ConfirmDialog />
        </BrowserRouter>
    );
}
