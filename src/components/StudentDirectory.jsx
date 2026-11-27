import React, { useState, useEffect, useMemo } from 'react';
import api from '../api';
import { socket } from '../socket';
import {
  Box,
  Paper,
  Typography,
  Stack,
  TextField,
  Button,
  IconButton,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  FormControlLabel,
  InputLabel,
  Select,
  MenuItem,
  InputAdornment,
  Alert,
  Switch,
  Autocomplete
} from '@mui/material';
import {
  PersonAdd as PersonAddIcon,
  Edit as EditIcon,
  DeleteForever as DeleteIcon,
  Search as SearchIcon,
  School as SchoolIcon,
  Close as CloseIcon,
  FilterList as FilterIcon
} from '@mui/icons-material';

const INITIAL_STUDENT_FORM = {
  grNo: '',
  rollNo: '',
  rfidUid: '',
  fullName: '',
  className: '9A',
  gender: 'Boy',
  dob: '',
  parentName: '',
  parentPhone: '',
  parentEmail: '',
  isActive: true
};

export default function StudentDirectory({ onStudentChanged }) {
  const [students, setStudents] = useState([]);
  const [teacherClasses, setTeacherClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [studentForm, setStudentForm] = useState(INITIAL_STUDENT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [detectedUid, setDetectedUid] = useState('');

  useEffect(() => {
    fetchDirectoryData();
  }, []);

  useEffect(() => {
    const handleUnregisteredCard = (data) => {
      if (data?.uid) {
        setDetectedUid(String(data.uid).toUpperCase());
      }
    };

    socket.on('UNREGISTERED_CARD_DETECTED', handleUnregisteredCard);
    return () => {
      socket.off('UNREGISTERED_CARD_DETECTED', handleUnregisteredCard);
    };
  }, []);

  const fetchDirectoryData = async () => {
    try {
      setLoading(true);
      const [studentsRes, teachersRes] = await Promise.allSettled([
        api.get('/api/students?activeOnly=false&limit=1000'),
        api.get('/api/teachers')
      ]);

      if (studentsRes.status === 'fulfilled' && studentsRes.value.data.success) {
        setStudents(studentsRes.value.data.students || []);
      } else if (studentsRes.status === 'rejected') {
        console.error(studentsRes.reason);
        setFeedback({
          type: 'error',
          text: studentsRes.reason?.message || 'Failed to load student directory.'
        });
      }

      if (teachersRes.status === 'fulfilled' && teachersRes.value.data.success) {
        setTeacherClasses(
          (teachersRes.value.data.teachers || [])
            .map((t) => t.className)
            .filter(Boolean)
        );
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const availableClasses = useMemo(() => {
    return Array.from(
      new Set([
        '9A',
        '10A',
        ...teacherClasses,
        ...students.map((s) => s.className).filter(Boolean)
      ])
    ).sort();
  }, [students, teacherClasses]);

  const handleOpenAddModal = () => {
    setEditingStudent(null);
    setStudentForm(INITIAL_STUDENT_FORM);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (student) => {
    setEditingStudent(student);
    setStudentForm({
      grNo: student.grNo || '',
      rollNo: student.rollNo || '',
      rfidUid: student.rfidUid || '',
      fullName: student.fullName || '',
      className: student.className || '9A',
      gender: student.gender || 'Boy',
      dob: student.dob || '',
      parentName: student.parentName || '',
      parentPhone: student.parentPhone || '',
      parentEmail: student.parentEmail || '',
      isActive: student.isActive !== false
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    if (submitting) return;
    setIsModalOpen(false);
    setEditingStudent(null);
    setStudentForm(INITIAL_STUDENT_FORM);
    setFormError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    const payload = {
      grNo: studentForm.grNo.trim().toUpperCase(),
      rollNo: studentForm.rollNo.trim(),
      rfidUid: studentForm.rfidUid.trim().toUpperCase(),
      fullName: studentForm.fullName.trim(),
      className: studentForm.className.trim().toUpperCase(),
      gender: studentForm.gender || 'Boy',
      dob: studentForm.dob.trim(),
      parentName: studentForm.parentName.trim(),
      parentPhone: studentForm.parentPhone.trim(),
      parentEmail: studentForm.parentEmail.trim().toLowerCase(),
      ...(editingStudent ? { isActive: Boolean(studentForm.isActive) } : {})
    };

    if (
      !payload.grNo ||
      !payload.rfidUid ||
      !payload.fullName ||
      !payload.className ||
      !payload.parentName ||
      !payload.parentPhone
    ) {
      setFormError('GR Number, RFID UID, Full Name, Class, Parent Name, and Parent Mobile are required.');
      return;
    }

    try {
      setSubmitting(true);
      if (editingStudent) {
        const res = await api.put(`/api/students/${editingStudent._id}`, payload);
        if (res.data.success) {
          setFeedback({
            type: 'success',
            text: res.data.message || `Student ${payload.fullName} updated successfully.`
          });
          setIsModalOpen(false);
          setEditingStudent(null);
          setStudentForm(INITIAL_STUDENT_FORM);
          await fetchDirectoryData();
          if (onStudentChanged) onStudentChanged();
        }
      } else {
        const res = await api.post('/api/students', payload);
        if (res.data.success) {
          setFeedback({
            type: 'success',
            text: res.data.message || `Student ${payload.fullName} registered successfully.`
          });
          setIsModalOpen(false);
          setStudentForm(INITIAL_STUDENT_FORM);
          await fetchDirectoryData();
          if (onStudentChanged) onStudentChanged();
        }
      }
    } catch (err) {
      setFormError(err.message || 'Failed to save student details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to remove student "${name}"?`)) return;
    try {
      const res = await api.delete(`/api/students/${id}`);
      setFeedback({
        type: 'success',
        text: res.data?.message || `Student ${name} removed successfully.`
      });
      await fetchDirectoryData();
      if (onStudentChanged) onStudentChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const filtered = students.filter((s) => {
    if (classFilter && s.className !== classFilter) return false;

    const isStudentActive = s.isActive !== false;
    if (statusFilter === 'active' && !isStudentActive) return false;
    if (statusFilter === 'inactive' && isStudentActive) return false;

    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      s.fullName?.toLowerCase().includes(term) ||
      s.grNo?.toLowerCase().includes(term) ||
      s.rollNo?.toLowerCase().includes(term) ||
      s.className?.toLowerCase().includes(term) ||
      s.rfidUid?.toLowerCase().includes(term) ||
      s.parentName?.toLowerCase().includes(term) ||
      s.parentPhone?.toLowerCase().includes(term) ||
      s.parentEmail?.toLowerCase().includes(term)
    );
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, width: '100%' }}>
      {/* Header & Right-Aligned Action Bar */}
      <Paper elevation={0} sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3, width: '100%' }}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', lg: 'row' },
            alignItems: { xs: 'stretch', lg: 'center' },
            justifyContent: 'space-between',
            gap: 2,
            width: '100%'
          }}
        >
          {/* Left: Title & Subtitle */}
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1 }}>
              <SchoolIcon sx={{ color: 'primary.main' }} /> Student Directory ({filtered.length})
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
              Add, edit, search, and manage student profiles, RFID card UIDs, and parent contacts.
            </Typography>
          </Box>

          {/* Right Side: Filters, Search & Add Student Button */}
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            alignItems={{ xs: 'stretch', sm: 'center' }}
            flexWrap="wrap"
            sx={{
              ml: { lg: 'auto' },
              width: { xs: '100%', lg: 'auto' },
              justifyContent: { xs: 'stretch', lg: 'flex-end' },
              gap: 1.5
            }}
          >
            <FormControl size="small" sx={{ width: { xs: '100%', sm: 150 }, minWidth: 140 }}>
              <InputLabel id="student-class-filter">Class</InputLabel>
              <Select
                labelId="student-class-filter"
                value={classFilter}
                label="Class"
                displayEmpty
                onChange={(e) => setClassFilter(e.target.value)}
                renderValue={(val) => (val ? `Class ${val}` : 'All Classes')}
                startAdornment={
                  <InputAdornment position="start">
                    <FilterIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                  </InputAdornment>
                }
                sx={{ height: 40 }}
              >
                <MenuItem value="">
                  <em>All Classes</em>
                </MenuItem>
                {availableClasses.map((cls) => (
                  <MenuItem key={cls} value={cls}>
                    Class {cls}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ width: { xs: '100%', sm: 135 }, minWidth: 125 }}>
              <InputLabel id="student-status-filter">Status</InputLabel>
              <Select
                labelId="student-status-filter"
                value={statusFilter}
                label="Status"
                onChange={(e) => setStatusFilter(e.target.value)}
                sx={{ height: 40 }}
              >
                <MenuItem value="all">All Status</MenuItem>
                <MenuItem value="active">Active Only</MenuItem>
                <MenuItem value="inactive">Inactive</MenuItem>
              </Select>
            </FormControl>

            <TextField
              size="small"
              placeholder="Search student, GR, UID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                  </InputAdornment>
                )
              }}
              sx={{ width: { xs: '100%', sm: 220 }, '& .MuiInputBase-root': { height: 40 } }}
            />

            <Button
              variant="contained"
              color="primary"
              startIcon={<PersonAddIcon />}
              onClick={handleOpenAddModal}
              sx={{
                height: 40,
                px: 2.5,
                whiteSpace: 'nowrap',
                fontWeight: 700,
                flexShrink: 0
              }}
            >
              Add Student
            </Button>
          </Stack>
        </Box>
      </Paper>

      {feedback && (
        <Alert
          severity={feedback.type}
          onClose={() => setFeedback(null)}
          sx={{ borderRadius: 2.5 }}
        >
          {feedback.text}
        </Alert>
      )}

      {/* Students Data Table */}
      <Paper elevation={0} sx={{ borderRadius: 3, overflow: 'hidden', width: '100%' }}>
        <TableContainer sx={{ maxHeight: 650, width: '100%' }}>
          <Table stickyHeader size="small" sx={{ width: '100%', minWidth: 1020 }}>
            <TableHead>
              <TableRow>
                <TableCell>GR No</TableCell>
                <TableCell>Roll</TableCell>
                <TableCell>Class</TableCell>
                <TableCell>RFID UID</TableCell>
                <TableCell>Student Full Name</TableCell>
                <TableCell>Gender</TableCell>
                <TableCell>Parent Name</TableCell>
                <TableCell>Parent Mobile</TableCell>
                <TableCell>Parent Email</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right" sx={{ pr: 3 }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={11} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                    Loading student database...
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                    No students found matching your criteria.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((st) => {
                  const isActive = st.isActive !== false;
                  return (
                    <TableRow key={st._id} hover sx={{ opacity: isActive ? 1 : 0.7 }}>
                      <TableCell sx={{ fontWeight: 700 }}>{st.grNo}</TableCell>
                      <TableCell>{st.rollNo || '-'}</TableCell>
                      <TableCell>
                        <Chip label={st.className} size="small" variant="outlined" sx={{ fontWeight: 700 }} />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={st.rfidUid}
                          size="small"
                          sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main', bgcolor: '#eff6ff' }}
                        />
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>
                        <Box>{st.fullName}</Box>
                        {st.dob && (
                          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                            DOB: {st.dob}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{st.gender}</TableCell>
                      <TableCell>{st.parentName || '-'}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace' }}>{st.parentPhone || '-'}</TableCell>
                      <TableCell>{st.parentEmail || '-'}</TableCell>
                      <TableCell>
                        <Chip
                          label={isActive ? 'Active' : 'Inactive'}
                          size="small"
                          color={isActive ? 'success' : 'default'}
                          variant={isActive ? 'outlined' : 'filled'}
                          sx={{ fontWeight: 700, fontSize: '0.72rem' }}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ pr: 3 }}>
                        <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center">
                          <IconButton
                            size="small"
                            color="primary"
                            onClick={() => handleOpenEditModal(st)}
                            title="Edit Student"
                            aria-label={`Edit ${st.fullName}`}
                            sx={{ bgcolor: '#eff6ff', '&:hover': { bgcolor: '#dbeafe' } }}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDelete(st._id, st.fullName)}
                            title="Delete Student"
                            aria-label={`Delete ${st.fullName}`}
                            sx={{ bgcolor: '#fff1f2', '&:hover': { bgcolor: '#ffe4e6' } }}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Add / Edit Student Dialog */}
      <Dialog
        open={isModalOpen}
        onClose={handleCloseModal}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography variant="h6" component="div" sx={{ fontWeight: 800 }}>
              {editingStudent ? 'Edit Student Details' : 'Register New Student'}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {editingStudent
                ? `Updating ${editingStudent.fullName} (${editingStudent.grNo})`
                : 'Enter student details and assign an RFID card UID.'}
            </Typography>
          </Box>
          <IconButton onClick={handleCloseModal} size="small" disabled={submitting}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <Box component="form" onSubmit={handleSubmit}>
          <DialogContent dividers>
            {formError && (
              <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }}>
                {formError}
              </Alert>
            )}

            <Stack spacing={2}>
              {/* Row 1: GR No, Roll No, Class */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' },
                  gap: 2
                }}
              >
                <TextField
                  fullWidth
                  size="small"
                  required
                  label="GR Number"
                  placeholder="e.g. GR1001"
                  value={studentForm.grNo}
                  onChange={(e) => setStudentForm({ ...studentForm, grNo: e.target.value.toUpperCase() })}
                />
                <TextField
                  fullWidth
                  size="small"
                  label="Roll Number"
                  placeholder="e.g. 1"
                  value={studentForm.rollNo}
                  onChange={(e) => setStudentForm({ ...studentForm, rollNo: e.target.value })}
                />
                <Autocomplete
                  freeSolo
                  options={availableClasses}
                  value={studentForm.className}
                  inputValue={studentForm.className}
                  onChange={(_, newValue) =>
                    setStudentForm((prev) => ({
                      ...prev,
                      className: String(newValue || '').toUpperCase()
                    }))
                  }
                  onInputChange={(_, newInputValue) =>
                    setStudentForm((prev) => ({
                      ...prev,
                      className: String(newInputValue || '').toUpperCase()
                    }))
                  }
                  renderInput={(params) => (
                    <TextField {...params} required size="small" label="Class" placeholder="e.g. 9A" />
                  )}
                />
              </Box>

              {/* Row 2: Full Student Name & RFID Card UID */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1.35fr 1fr' },
                  gap: 2
                }}
              >
                <TextField
                  fullWidth
                  size="small"
                  required
                  label="Full Student Name"
                  value={studentForm.fullName}
                  onChange={(e) => setStudentForm({ ...studentForm, fullName: e.target.value })}
                />
                <Box>
                  <TextField
                    fullWidth
                    size="small"
                    required
                    label="RFID Card UID (Hex)"
                    placeholder="e.g. E1F2A3B4"
                    value={studentForm.rfidUid}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, rfidUid: e.target.value.toUpperCase() })
                    }
                    InputProps={{
                      sx: { fontFamily: 'monospace', fontWeight: 700, color: 'primary.main' }
                    }}
                  />
                  {detectedUid && detectedUid !== studentForm.rfidUid && (
                    <Button
                      size="small"
                      variant="text"
                      color="success"
                      onClick={() => setStudentForm({ ...studentForm, rfidUid: detectedUid })}
                      sx={{ mt: 0.5, p: 0, fontSize: '0.75rem', fontWeight: 700 }}
                    >
                      Use tapped card: {detectedUid}
                    </Button>
                  )}
                </Box>
              </Box>

              {/* Row 3: Gender, Date of Birth, Parent Name */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '0.9fr 1fr 1.4fr' },
                  gap: 2
                }}
              >
                <FormControl fullWidth size="small">
                  <InputLabel>Gender</InputLabel>
                  <Select
                    label="Gender"
                    value={studentForm.gender}
                    onChange={(e) => setStudentForm({ ...studentForm, gender: e.target.value })}
                  >
                    <MenuItem value="Boy">Boy</MenuItem>
                    <MenuItem value="Girl">Girl</MenuItem>
                    <MenuItem value="Other">Other</MenuItem>
                  </Select>
                </FormControl>

                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  label="Date of Birth"
                  value={studentForm.dob}
                  onChange={(e) => setStudentForm({ ...studentForm, dob: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                />

                <TextField
                  fullWidth
                  size="small"
                  required
                  label="Parent / Guardian Name"
                  value={studentForm.parentName}
                  onChange={(e) => setStudentForm({ ...studentForm, parentName: e.target.value })}
                />
              </Box>

              {/* Row 4: Parent Mobile & Email */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 2
                }}
              >
                <TextField
                  fullWidth
                  size="small"
                  required
                  label="Parent Mobile"
                  placeholder="9876543210"
                  value={studentForm.parentPhone}
                  onChange={(e) => setStudentForm({ ...studentForm, parentPhone: e.target.value })}
                />
                <TextField
                  fullWidth
                  size="small"
                  label="Parent Email"
                  type="email"
                  placeholder="parent@example.com"
                  value={studentForm.parentEmail}
                  onChange={(e) => setStudentForm({ ...studentForm, parentEmail: e.target.value })}
                />
              </Box>

              {/* Active Status Switch (Edit Mode) */}
              {editingStudent && (
                <Paper
                  elevation={0}
                  sx={{
                    px: 2,
                    py: 1,
                    bgcolor: '#f8fafc',
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: 'divider'
                  }}
                >
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(studentForm.isActive)}
                        onChange={(e) => setStudentForm({ ...studentForm, isActive: e.target.checked })}
                        color="success"
                      />
                    }
                    label={
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {studentForm.isActive ? 'Active Student' : 'Inactive Student'}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {studentForm.isActive
                            ? 'RFID gate scans and attendance reports are enabled.'
                            : 'Deactivated students are ignored by RFID gate scans and daily cutoffs.'}
                        </Typography>
                      </Box>
                    }
                  />
                </Paper>
              )}
            </Stack>
          </DialogContent>

          <DialogActions sx={{ p: 2 }}>
            <Button onClick={handleCloseModal} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting
                ? editingStudent
                  ? 'Updating...'
                  : 'Saving...'
                : editingStudent
                ? 'Update Student'
                : 'Save Student'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}
