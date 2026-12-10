import { Router } from 'express';
import { handleAudioUpload, validateSttRequest } from '../middleware/validateStt.js';
import { getSttConfigStatus, transcribeAudioBuffer } from '../services/sttService.js';

const router = Router();

router.get('/status', (req, res) => {
  const status = getSttConfigStatus();
  res.status(status.configured ? 200 : 503).json({
    success: status.configured,
    data: status,
  });
});

router.post('/transcribe', handleAudioUpload, validateSttRequest, async (req, res, next) => {
  try {
    const language = typeof req.body?.language === 'string' ? req.body.language.trim() : '';
    const result = await transcribeAudioBuffer({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      fileName: req.file.originalname,
      language,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
