const express = require('express');
const {
  getAdminOverview,
  listUsers,
  listPredictions,
  listChatModeration,
} = require('../controllers/adminController');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireRole('admin'));

router.get('/overview', getAdminOverview);
router.get('/users', listUsers);
router.get('/predictions', listPredictions);
router.get('/chat', listChatModeration);

module.exports = router;
