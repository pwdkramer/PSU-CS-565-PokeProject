// Keep unmatched API routes and exceptions out of the HTML page fallback.
export function installApiResponses(app) {
  app.use('/api', (req, res) => {
    res.status(404).json({ payload: 'API endpoint not found.' });
  });
  app.use('/api', (error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ payload: 'Invalid JSON request body.' });
    }
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ payload: 'Request body is too large.' });
    }
    console.error('API request failed:', error);
    return res.status(500).json({ payload: 'A server error occurred. Please try again.' });
  });
}
