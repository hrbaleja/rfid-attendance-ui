import React, { useState, useEffect } from 'react';
import api from './api';
import { socket } from './socket';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SnackbarProvider } from './context/SnackbarContext';
import { Container, Box, Typography, CircularProgress } from '@mui/material';

import LoginView from './components/LoginView';
import Navbar from './components/Navbar';
import LiveGateMonitor from './components/LiveGateMonitor';
import DailyAttendance from './components/DailyAttendance';
import MonthlyMatrix from './components/MonthlyMatrix';
import StudentDirectory from './components/StudentDirectory';
import TeacherDirectory from './components/TeacherDirectory';
import SettingsPanel from './components/SettingsPanel';
import ManualAttendanceModal from './components/ManualAttendanceModal';
import CardEnrollment from './components/CardEnrollment';
import SystemLogs from './components/SystemLogs';
import SetupGuide from './components/SetupGuide';

function Dashboard() {
  const { isAuthenticated, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('live');
  const [liveScans, setLiveScans] = useState([]);
  const [dailyData, setDailyData] = useState(null);
  const [monthlyData, setMonthlyData] = useState(null);
  const [config, setConfig] = useState(null);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [isConnected, setIsConnected] = useState(socket.connected);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;

    fetchConfig();
    fetchDailyAttendance();

    // Socket listeners
    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);

    const onScan = (scan) => {
      setLiveScans((prev) => [scan, ...prev.slice(0, 19)]);
      fetchDailyAttendance();
    };

    const onAttendanceCleared = (payload) => {
      fetchDailyAttendance();
      const todayStr = new Date().toISOString().slice(0, 10);
      if (payload?.date === todayStr) {
        setLiveScans([]);
      }
    };

    const onAttendanceRecordCleared = (payload) => {
      fetchDailyAttendance();
      const todayStr = new Date().toISOString().slice(0, 10);
      if (payload?.date === todayStr) {
        setLiveScans((prev) =>
          prev.filter(
            (scan) => scan.id !== payload?.id && scan.student?.id !== payload?.studentId
          )
        );
      }
    };

    const onDailyCutoffComplete = () => {
      fetchDailyAttendance();
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('NEW_ATTENDANCE_SCAN', onScan);
    socket.on('ATTENDANCE_CLEARED', onAttendanceCleared);
    socket.on('ATTENDANCE_RECORD_CLEARED', onAttendanceRecordCleared);
    socket.on('DAILY_CUTOFF_COMPLETE', onDailyCutoffComplete);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('NEW_ATTENDANCE_SCAN', onScan);
      socket.off('ATTENDANCE_CLEARED', onAttendanceCleared);
      socket.off('ATTENDANCE_RECORD_CLEARED', onAttendanceRecordCleared);
      socket.off('DAILY_CUTOFF_COMPLETE', onDailyCutoffComplete);
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (activeTab === 'daily') fetchDailyAttendance();
    if (activeTab === 'monthly') fetchMonthlyMatrix();
  }, [activeTab, selectedDate, selectedMonth, selectedClass, isAuthenticated]);

  const fetchConfig = async () => {
    try {
      const res = await api.get('/api/config');
      if (res.data.success) setConfig(res.data.config);
    } catch (err) {
      console.error('Failed to load school config:', err);
    }
  };

  const fetchDailyAttendance = async () => {
    try {
      const url = `/api/attendance/daily?date=${selectedDate}${selectedClass ? `&class=${selectedClass}` : ''}`;
      const res = await api.get(url);
      if (res.data.success) setDailyData(res.data);
    } catch (err) {
      console.error('Failed to load daily attendance:', err);
    }
  };

  const fetchMonthlyMatrix = async () => {
    try {
      const url = `/api/attendance/monthly-matrix?month=${selectedMonth}${selectedClass ? `&class=${selectedClass}` : ''}`;
      const res = await api.get(url);
      if (res.data.success) setMonthlyData(res.data);
    } catch (err) {
      console.error('Failed to load monthly matrix:', err);
    }
  };

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default'
        }}
      >
        <Box sx={{ textAlign: 'center' }}>
          <CircularProgress size={32} sx={{ mb: 2 }} />
          <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
            Authenticating Session...
          </Typography>
        </Box>
      </Box>
    );
  }

  if (!isAuthenticated) {
    return <LoginView />;
  }

  return (
    <Container maxWidth={false} sx={{ maxWidth: '1440px', py: { xs: 2, sm: 3 }, px: { xs: 1.5, sm: 3 }, width: '100%' }}>
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isConnected={isConnected}
        schoolName={config?.schoolName}
        onOpenManualModal={() => setIsManualModalOpen(true)}
      />

      {/* Main Tab Content */}
      <Box component="main" sx={{ width: '100%' }}>
        {activeTab === 'live' && (
          <LiveGateMonitor
            liveScans={liveScans}
            config={config}
          />
        )}

        {activeTab === 'enroll' && (
          <CardEnrollment config={config} onStudentAdded={fetchDailyAttendance} />
        )}

        {activeTab === 'daily' && (
          <DailyAttendance
            dailyData={dailyData}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            selectedClass={selectedClass}
            setSelectedClass={setSelectedClass}
            onRefresh={fetchDailyAttendance}
          />
        )}

        {activeTab === 'monthly' && (
          <MonthlyMatrix
            monthlyData={monthlyData}
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
            selectedClass={selectedClass}
            setSelectedClass={setSelectedClass}
          />
        )}

        {activeTab === 'students' && (
          <StudentDirectory onStudentChanged={fetchDailyAttendance} />
        )}

        {activeTab === 'teachers' && <TeacherDirectory />}

        {activeTab === 'logs' && <SystemLogs />}

        {activeTab === 'settings' && (
          <SettingsPanel config={config} setConfig={setConfig} onRefresh={fetchConfig} />
        )}

        {activeTab === 'guide' && (
          <SetupGuide config={config} />
        )}
      </Box>

      {/* Manual Entry Popup Modal */}
      <ManualAttendanceModal
        isOpen={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
        onRefresh={fetchDailyAttendance}
      />
    </Container>
  );
}

export default function App() {
  return (
    <SnackbarProvider>
      <AuthProvider>
        <Dashboard />
      </AuthProvider>
    </SnackbarProvider>
  );
}
