const app = require('./app');
const { PORT } = require('./config/env');
const { connectDatabase } = require('./config/database');

connectDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`SAPL VISION Backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err);
    process.exit(1);
  });
