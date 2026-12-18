const express = require('express');
const conversationController = require('../controllers/conversationController');
const { authenticateJWT } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateJWT);

router.get('/', conversationController.listConversations);
router.get('/:id', conversationController.getConversation);
router.get('/:id/messages', conversationController.getMessagesHistory);
router.get('/:id/messages/sync', conversationController.syncMessages);

module.exports = router;
