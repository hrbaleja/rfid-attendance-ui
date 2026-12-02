import React, { useState, useEffect, useCallback } from 'react';
import api from '../api';
import { socket } from '../socket';
import { useSnackbar } from '../context/SnackbarContext';
import {
  Box,
  Paper,
  Typography,
  Stack,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  InputAdornment,
  CircularProgress
} from '@mui/material';
import {
  ReceiptLong as ReceiptLongIcon,
  Refresh as RefreshIcon,
  DeleteSweep as DeleteSweepIcon,
  Search as SearchIcon,
  FilterList as FilterIcon
} from '@mui/icons-material';

const LEVEL_COLOR_MAP = {
  ERROR: 'error',
  WARN: 'warning',
  SUCCESS: 'success',
  INFO: 'info'
};

const CATEGORY_COLOR_MAP = {
  EMAIL: 'primary',
  SMS: 'secondary',
  WHATSAPP: 'success',
  RFID: 'info',
  SYSTEM: 'default'
};

function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

export default function SystemLogs() {
  const { showSnackbar } = useSnackbar();
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({ total: 0, errors: 0, warnings: 0, success: 0 });
  const [category, setCategory] = useState('ALL');
  const [level, setLevel] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/logs', {
        params: {
          category,
          level,
          search: search.trim() || undefined,
          limit: 150
        }
      });
      setLogs(res.data?.logs || []);
      setStats(res.data?.stats || { total: 0, errors: 0, warnings: 0, success: 0 });
    } catch (err) {
      showSnackbar(err.response?.data?.error || 'Failed to load system logs', 'error');
    } finally {
      setLoading(false);
    }
  }, [category, level, search, showSnackbar]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLogs();
    }, search ? 250 : 0);

    return () => clearTimeout(timer);
  }, [fetchLogs, search]);

  useEffect(() => {
    const handleNewLog = (newLog) => {
      if (!newLog) return;

      setStats((prev) => ({
        total: (prev.total || 0) + 1,
        errors: (prev.errors || 0) + (newLog.level === 'ERROR' ? 1 : 0),
        warnings: (prev.warnings || 0) + (newLog.level === 'WARN' ? 1 : 0),
        success: (prev.success || 0) + (newLog.level === 'SUCCESS' ? 1 : 0)
      }));

      const matchesCategory = category === 'ALL' || newLog.category === category;
      const matchesLevel = level === 'ALL' || newLog.level === level;
      const needle = search.trim().toLowerCase();
      const matchesSearch =
        !needle ||
        [newLog.message, newLog.errorDetail, newLog.recipient, newLog.provider, newLog.source]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(needle));

      if (matchesCategory && matchesLevel && matchesSearch) {
        setLogs((prev) => {
          if (prev.some((item) => item._id === newLog._id)) return prev;
          return [newLog, ...prev].slice(0, 150);
        });
      }
    };

    socket.on('NEW_SYSTEM_LOG', handleNewLog);
    return () => {
      socket.off('NEW_SYSTEM_LOG', handleNewLog);
    };
  }, [category, level, search]);

  const handleClearLogs = async () => {
    const scopeLabel = category === 'ALL' ? 'ALL system logs' : `all ${category} logs`;
    if (!window.confirm(`Clear ${scopeLabel}? This cannot be undone.`)) {
      return;
    }

    try {
      setClearing(true);
      const res = await api.delete('/api/logs', {
        params: { category }
      });
      showSnackbar(res.data?.message || 'Logs cleared', 'success');
      fetchLogs();
    } catch (err) {
      showSnackbar(err.response?.data?.error || 'Failed to clear logs', 'error');
    } finally {
      setClearing(false);
    }
  };

  const statCards = [
    { label: 'Total Logs', value: stats.total || 0, color: '#1e293b', bg: '#f8fafc', border: '#e2e8f0' },
    { label: 'Errors', value: stats.errors || 0, color: '#b91c1c', bg: '#fef2f2', border: '#fecaca' },
    { label: 'Warnings', value: stats.warnings || 0, color: '#b45309', bg: '#fffbeb', border: '#fde68a' },
    { label: 'Delivered / Success', value: stats.success || 0, color: '#15803d', bg: '#f0fdf4', border: '#bbf7d0' }
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* Header & Controls */}
      <Paper sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2.5 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
          spacing={2}
          sx={{ mb: 2.5 }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              sx={{
                p: 1,
                borderRadius: 2,
                bgcolor: 'primary.50',
                color: 'primary.main',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <ReceiptLongIcon />
            </Box>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                System &amp; Delivery Logs
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Inspect live Email, SMS, WhatsApp, and RFID errors returned by providers.
              </Typography>
            </Box>
          </Box>

          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshIcon />}
              onClick={fetchLogs}
              disabled={loading}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Refresh
            </Button>
            <Button
              variant="outlined"
              color="error"
              size="small"
              startIcon={<DeleteSweepIcon />}
              onClick={handleClearLogs}
              disabled={clearing || loading}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              {clearing ? 'Clearing...' : category === 'ALL' ? 'Clear All' : `Clear ${category}`}
            </Button>
          </Stack>
        </Stack>

        {/* Stat Summary Cards */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
            gap: 1.5,
            mb: 2.5
          }}
        >
          {statCards.map((card) => (
            <Box
              key={card.label}
              sx={{
                p: 1.75,
                borderRadius: 2,
                bgcolor: card.bg,
                border: '1px solid',
                borderColor: card.border
              }}
            >
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                {card.label}
              </Typography>
              <Typography variant="h5" sx={{ color: card.color, fontWeight: 800, mt: 0.25 }}>
                {card.value}
              </Typography>
            </Box>
          ))}
        </Box>

        {/* Filters */}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
          <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 160 } }}>
            <InputLabel>Category</InputLabel>
            <Select
              value={category}
              label="Category"
              onChange={(e) => setCategory(e.target.value)}
              startAdornment={
                <InputAdornment position="start">
                  <FilterIcon fontSize="small" color="action" />
                </InputAdornment>
              }
            >
              <MenuItem value="ALL">All Categories</MenuItem>
              <MenuItem value="EMAIL">Email</MenuItem>
              <MenuItem value="SMS">SMS</MenuItem>
              <MenuItem value="WHATSAPP">WhatsApp</MenuItem>
              <MenuItem value="RFID">RFID</MenuItem>
              <MenuItem value="SYSTEM">System</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 150 } }}>
            <InputLabel>Severity</InputLabel>
            <Select
              value={level}
              label="Severity"
              onChange={(e) => setLevel(e.target.value)}
            >
              <MenuItem value="ALL">All Levels</MenuItem>
              <MenuItem value="ERROR">Errors Only</MenuItem>
              <MenuItem value="WARN">Warnings Only</MenuItem>
              <MenuItem value="SUCCESS">Success Only</MenuItem>
              <MenuItem value="INFO">Info Only</MenuItem>
            </Select>
          </FormControl>

          <TextField
            size="small"
            fullWidth
            placeholder="Search error message, email, phone, provider..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              )
            }}
          />
        </Stack>
      </Paper>

      {/* Logs Table */}
      <Paper sx={{ borderRadius: 2.5, overflow: 'hidden' }}>
        <TableContainer sx={{ maxHeight: 620 }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>Time</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Category</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Level</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Provider / Source</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Recipient</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Message &amp; Error Details</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading && logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={28} />
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      Loading logs...
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <Typography variant="body2" color="text.secondary">
                      No logs match the current filters.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log._id} hover sx={{ verticalAlign: 'top' }}>
                    <TableCell sx={{ whiteSpace: 'nowrap', fontSize: '0.78rem', color: 'text.secondary' }}>
                      {formatTimestamp(log.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={log.category || 'SYSTEM'}
                        size="small"
                        color={CATEGORY_COLOR_MAP[log.category] || 'default'}
                        variant="outlined"
                        sx={{ fontWeight: 600, fontSize: '0.7rem', height: 22 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={log.level || 'INFO'}
                        size="small"
                        color={LEVEL_COLOR_MAP[log.level] || 'default'}
                        sx={{ fontWeight: 700, fontSize: '0.7rem', height: 22 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.8rem' }}>
                        {log.provider || '—'}
                      </Typography>
                      {log.source && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          {log.source}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.8rem', wordBreak: 'break-word', maxWidth: 190 }}>
                      {log.recipient || '—'}
                    </TableCell>
                    <TableCell sx={{ minWidth: 280, maxWidth: 480 }}>
                      <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>
                        {log.message}
                      </Typography>
                      {log.errorDetail && (
                        <Box
                          sx={{
                            mt: 0.75,
                            p: 1,
                            borderRadius: 1.5,
                            bgcolor: log.level === 'ERROR' ? '#fef2f2' : '#fffbeb',
                            border: '1px solid',
                            borderColor: log.level === 'ERROR' ? '#fecaca' : '#fde68a',
                            color: log.level === 'ERROR' ? '#991b1b' : '#92400e',
                            fontFamily: 'monospace',
                            fontSize: '0.74rem',
                            lineHeight: 1.45,
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word'
                          }}
                        >
                          {log.errorDetail}
                        </Box>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
