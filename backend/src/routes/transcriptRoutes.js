import { Router } from 'express';
import {
  createTranscript,
  deleteTranscript,
  getTranscriptById,
  getTranscripts,
  updateTranscript,
} from '../controllers/transcriptController.js';
import { requireDatabase } from '../middleware/errorHandler.js';
import {
  validateCreateTranscript,
  validateTranscriptId,
  validateUpdateTranscript,
} from '../middleware/validateTranscript.js';

const router = Router();

router.use(requireDatabase);

router.get('/', getTranscripts);
router.post('/', validateCreateTranscript, createTranscript);
router.get('/:id', validateTranscriptId, getTranscriptById);
router.put('/:id', validateTranscriptId, validateUpdateTranscript, updateTranscript);
router.patch('/:id', validateTranscriptId, validateUpdateTranscript, updateTranscript);
router.delete('/:id', validateTranscriptId, deleteTranscript);

export default router;
