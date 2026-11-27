import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { Snackbar, Alert } from '@mui/material';

const SnackbarContext = createContext(null);

const VALID_SEVERITIES = ['success', 'error', 'warning', 'info'];

export function SnackbarProvider({ children }) {
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'info',
    key: 0
  });

  const showSnackbar = useCallback((message, severity = 'info') => {
    if (!message) return;
    const safeSeverity = VALID_SEVERITIES.includes(severity) ? severity : 'info';
    setSnackbar({
      open: true,
      message: String(message),
      severity: safeSeverity,
      key: Date.now() + Math.random()
    });
  }, []);

  const handleClose = useCallback((_, reason) => {
    if (reason === 'clickaway') return;
    setSnackbar((prev) => ({ ...prev, open: false }));
  }, []);

  const value = useMemo(
    () => ({
      showSnackbar,
      success: (msg) => showSnackbar(msg, 'success'),
      error: (msg) => showSnackbar(msg, 'error'),
      warning: (msg) => showSnackbar(msg, 'warning'),
      info: (msg) => showSnackbar(msg, 'info')
    }),
    [showSnackbar]
  );

  return (
    <SnackbarContext.Provider value={value}>
      {children}
      <Snackbar
        key={snackbar.key}
        open={snackbar.open}
        autoHideDuration={1000}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={{ zIndex: (theme) => theme.zIndex.modal + 100 }}
      >
        <Alert
          onClose={handleClose}
          severity={snackbar.severity}
          variant="outlined"
          elevation={6}
          sx={{
            width: '100%',
            minWidth: { sm: 300 },
            maxWidth: 460,
            bgcolor: 'background.paper',
            fontWeight: 600,
            borderRadius: 2.5,
            boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.22)'
          }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </SnackbarContext.Provider>
  );
}

export function useSnackbar() {
  const context = useContext(SnackbarContext);
  if (!context) {
    throw new Error('useSnackbar must be used within a SnackbarProvider');
  }
  return context;
}
